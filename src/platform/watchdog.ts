// READY watchdog decision logic (no Discord imports).
export const NOT_READY_LIMIT_MS = 120_000;
// ⏱️ ウォッチドッグの確認間隔
export const WATCHDOG_INTERVAL_MS = 30_000;

// ------------------------------------------
// 🔍 READY 受信状況の追跡（判定ロジック）
// ------------------------------------------
export class ReadyWatchdog {
  private notReadySince: number | null;

  constructor(now: number) {
    this.notReadySince = now;
  }

  // 👀 現在の READY 状態を観測させる。READY でなくなった瞬間から数える
  observe(isReady: boolean, now: number): void {
    if (isReady) {
      this.notReadySince = null;
    } else if (this.notReadySince === null) {
      this.notReadySince = now;
    }
  }

  // 🔄 発動（プロセス終了）の起点をリセットする
  onFire(now: number): void {
    this.notReadySince = now;
  }

  isExpired(now: number, limitMs: number): boolean {
    return this.notReadySince !== null && now - this.notReadySince >= limitMs;
  }
}
