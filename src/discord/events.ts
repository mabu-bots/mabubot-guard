import {
  ChannelType,
  PermissionFlagsBits,
  type Client,
  type Message,
} from "discord.js";
import type { GuardStore } from "../platform/store.js";
import { sendModLog } from "./mod.js";
import {
  autoTimeoutLogDescription,
  spamDetectionOnlyDescription,
} from "../domain/mod-log-text.js";
import { RAID_SPAM_TIMEOUT_MS } from "../domain/raid.js";
import {
  AUTO_TIMEOUT_COOLDOWN_MS,
  AUTO_TIMEOUT_MS,
  SPAM_SAME_WINDOW_MS,
  evaluateSpam,
  type RecentMessage,
} from "../domain/spam.js";
import type { RaidManager } from "./raid.js";

export function registerEvents(
  client: Client,
  store: GuardStore,
  raid?: RaidManager,
  opts: { moderationActionsEnabled?: boolean } = {},
): void {
  const recentByUser = new Map<string, RecentMessage[]>();
  const lastAutoTimeout = new Map<string, number>();

  // 🧹 投稿をやめたユーザーの記録を掃除する（放置すると両マップとも
  // 見かけたユーザーごとに1件ずつ増え続ける）
  const prune = setInterval(() => {
    const now = Date.now();
    for (const [key, recent] of recentByUser) {
      if (
        !recent.length ||
        now - recent[recent.length - 1]!.atMs > SPAM_SAME_WINDOW_MS
      )
        recentByUser.delete(key);
    }
    for (const [key, at] of lastAutoTimeout) {
      if (now - at > AUTO_TIMEOUT_COOLDOWN_MS) lastAutoTimeout.delete(key);
    }
  }, 10 * 60_000);
  prune.unref();

  // ----- 👋 参加・退出（レイド防御） -----
  if (raid) {
    client.on("guildMemberAdd", async (member) => {
      try {
        await raid.onMemberJoin(member);
      } catch (error) {
        console.error("[raid] guildMemberAdd failed:", error);
      }
    });
    client.on("guildMemberRemove", async (member) => {
      try {
        await raid.onMemberRemove(member);
      } catch (error) {
        console.error("[raid] guildMemberRemove failed:", error);
      }
    });
  }

  // ----- 💬 メッセージ（スパム対策） -----
  client.on("messageCreate", async (message: Message) => {
    try {
      await handleMessageCreate(
        client,
        store,
        recentByUser,
        lastAutoTimeout,
        message,
        raid,
        opts.moderationActionsEnabled === true,
      );
    } catch (error) {
      // 📌 1件の不正なメッセージ（取得失敗・削除済みチャンネル等）で
      // 未処理の rejection になってプロセスが落ちないよう、記録して
      // 次のメッセージの監視を続ける
      console.error("[events] messageCreate failed:", error);
    }
  });
}

async function handleMessageCreate(
  client: Client,
  store: GuardStore,
  recentByUser: Map<string, RecentMessage[]>,
  lastAutoTimeout: Map<string, number>,
  message: Message,
  raid: RaidManager | undefined,
  moderationActionsEnabled: boolean,
): Promise<void> {
  if (!message.guildId || !message.guild || message.author.bot) return;
  if (message.channel.type !== ChannelType.GuildText) return;
  const guildId = message.guildId;
  const userId = message.author.id;
  const now = Date.now();

  const key = `${guildId}:${userId}`;
  const recent = (recentByUser.get(key) ?? []).filter(
    (r) => now - r.atMs <= SPAM_SAME_WINDOW_MS,
  );
  recent.push({
    atMs: now,
    content: message.content,
    messageId: message.id,
    channelId: message.channelId,
  });
  recentByUser.set(key, recent);
  const { in5s, sameIn10s, triggered } = evaluateSpam(
    recent,
    now,
    message.content,
  );
  if (
    triggered &&
    now - (lastAutoTimeout.get(key) ?? 0) > AUTO_TIMEOUT_COOLDOWN_MS
  ) {
    const member = await message.guild.members.fetch(userId).catch(() => null);
    // 📌 モデレーターとオーナーは自動タイムアウトしない: 対応中に
    // 素早く投稿するモデレーターは職務中である（オーナーや上位ロールは
    // moderatable でも守られていたが、Bot より下位のモデレーターは
    // 守られていなかった）
    const exempt =
      member !== null &&
      (member.id === message.guild.ownerId ||
        member.permissions.has(PermissionFlagsBits.ModerateMembers) ||
        member.permissions.has(PermissionFlagsBits.Administrator));
    if (exempt) {
      // 窓をリセットする。この Bot では他にすることはない
      recentByUser.set(key, []);
    } else if (!moderationActionsEnabled) {
      // 🛡️ 安全ゲート: 検知のみ。タイムアウト・削除は行わず、
      // 運営ログにも「検知のみ」と正直に記録する
      lastAutoTimeout.set(key, now);
      await sendModLog(
        client,
        store,
        guildId,
        "🚨 荒らし対策：連投を検知（検知のみ）",
        spamDetectionOnlyDescription({ userId, in5s, sameIn10s }),
      );
      recentByUser.set(key, []);
      return;
    } else {
      lastAutoTimeout.set(key, now);
      if (member?.moderatable) {
        // 🚨 レイドモード中は自動タイムアウトを30分へ延長する（§5.8.4）
        const timeoutMs =
          raid?.isRaidActive(guildId) === true
            ? RAID_SPAM_TIMEOUT_MS
            : AUTO_TIMEOUT_MS;
        // 📌 成否を必ず把握する: 失敗を握りつぶしたまま成功と
        // 運営ログへ記録すると、処罰が効いていないことに
        // 運営が気づけない（監査指摘）
        const timeoutError = await member
          .timeout(timeoutMs, "荒らし対策：短時間の連投を検知")
          .then(() => null)
          .catch((error: unknown) => error);
        if (timeoutError) {
          console.error("[events] auto timeout failed:", timeoutError);
        }
        const openEvent = store.getOpenRaidEvent(guildId);
        if (openEvent) {
          store.bumpRaidEvent(openEvent.id, "auto_timeouts");
          store.bumpRaidEvent(openEvent.id, "deleted", recent.length);
        }
        // 🗑️ スパムメッセージを削除する。記録はギルド＋ユーザー単位で
        // 複数チャンネルにまたがりうるため、チャンネルごとにまとめて
        // 一括削除する（現在のチャンネルだけを1件ずつ消す方式では、
        // 他チャンネルのスパムが残ってしまっていた）
        const byChannel = new Map<string, string[]>();
        for (const r of recent) {
          const ids = byChannel.get(r.channelId) ?? [];
          ids.push(r.messageId);
          byChannel.set(r.channelId, ids);
        }
        for (const [channelId, ids] of byChannel) {
          const ch =
            channelId === message.channelId
              ? message.channel
              : await message.guild.channels.fetch(channelId).catch(() => null);
          if (!ch || !("bulkDelete" in ch)) continue;
          for (let i = 0; i < ids.length; i += 100) {
            await ch
              .bulkDelete(ids.slice(i, i + 100), true)
              .catch(() => undefined);
          }
        }
        await sendModLog(
          client,
          store,
          guildId,
          "🚨 荒らし対策：自動タイムアウト",
          autoTimeoutLogDescription({
            userId,
            timeoutMs,
            in5s,
            sameIn10s,
            succeeded: timeoutError === null,
          }),
        );
      }
      recentByUser.set(key, []);
      return;
    }
  }
}
