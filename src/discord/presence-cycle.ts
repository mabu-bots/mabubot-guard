import { ActivityType, type Client } from "discord.js";
import { nextPresenceSend, presenceCycleText } from "../domain/presence.js";

let startedAtMs: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function currentPresenceText(client: Client): string {
  const name = client.user?.username ?? "";
  return presenceCycleText(name, startedAtMs ?? Date.now(), new Date());
}

function applyPresence(client: Client, at: Date): void {
  if (!client.user || startedAtMs === null) return;
  const text = presenceCycleText(client.user.username, startedAtMs, at);
  try {
    client.user.setActivity(text, { type: ActivityType.Playing });
    console.log(`[presence-cycle] ${text}`);
  } catch (error) {
    console.error("[presence-cycle] presence update failed:", error);
  }
}

export function startPresenceCycle(client: Client): void {
  if (startedAtMs === null) startedAtMs = Date.now();
  applyPresence(client, new Date());
  if (timer !== null) return;
  const tick = (): void => {
    const { sendAt, boundary } = nextPresenceSend(Date.now());
    timer = setTimeout(
      () => {
        applyPresence(client, new Date(boundary));
        tick();
      },
      Math.max(0, sendAt - Date.now()),
    );
    timer.unref?.();
  };
  tick();
}

export function stopPresenceCycle(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}
