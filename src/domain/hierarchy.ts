export type HierarchyBlockReason =
  "self" | "bot" | "owner" | "administrator" | "unknown-executor" | "outranks";

export interface HierarchyCheckInput {
  executorId: string;
  targetId: string;
  guildOwnerId: string | null | undefined;
  botUserId: string | null | undefined;
  // 📌 null は実行者のメンバー情報を取得できず、最上位ロールの位置が
  // 不明なことを表す
  executorHighestPosition: number | null;
  targetHighestPosition: number;
  targetHasAdministrator: boolean;
}

// 🧮 requireHierarchy の純粋な判定部分（Gateway なしでテストできるよう分離）。
// 保護対象は実行者が誰でも一律に拒否する: Bot 自身、サーバーオーナー、
// Administrator 保有者（役職位置だけでは Administrator を捉えられない）。
// 実行者の位置が不明な場合は、通すのではなく安全側に倒す（fail closed）。
export function hierarchyBlockReason(
  input: HierarchyCheckInput,
): HierarchyBlockReason | null {
  if (input.targetId === input.executorId) return "self";
  if (input.botUserId && input.targetId === input.botUserId) return "bot";
  if (input.guildOwnerId && input.targetId === input.guildOwnerId)
    return "owner";
  if (input.targetHasAdministrator) return "administrator";
  if (input.guildOwnerId && input.executorId === input.guildOwnerId)
    return null;
  if (input.executorHighestPosition === null) return "unknown-executor";
  if (input.targetHighestPosition >= input.executorHighestPosition)
    return "outranks";
  return null;
}

export const HIERARCHY_BLOCK_MESSAGES: Record<HierarchyBlockReason, string> = {
  self: "自分自身には実行できません。",
  bot: "Bot 自身には実行できません。",
  owner: "サーバーオーナーには実行できません。",
  administrator: "Administrator 権限を持つメンバーには実行できません。",
  "unknown-executor":
    "実行者の役職情報を取得できなかったため、安全のため実行できません。",
  outranks: "自分と同等以上の役職のメンバーには実行できません。",
};

// 📌 interaction.member が GuildMember なのはキャッシュ経由の場合だけ。
// GuildMembers インテントなしではロールを持たない API オブジェクトに
// なることがあるため、その場合は実行者のメンバーを取得し直し、
// 取得できなければ安全側に倒す（null）。
