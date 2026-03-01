/**
 * XMTP テキストメッセージとして送受信する Web Push サブスクリプション交換シグナル。
 * チャットの表示からはフィルタリングされる。
 */

export const PUSH_SIGNAL_MARKER = "__push_sub__:";

/** PushSubscription を XMTP テキストとしてシリアライズ */
export function buildPushSignal(subscription: PushSubscription): string {
  return PUSH_SIGNAL_MARKER + JSON.stringify(subscription.toJSON());
}

/** XMTP テキストが Push サブスクリプションシグナルかどうかを判定 */
export function isPushSignal(content: unknown): boolean {
  if (typeof content !== "string") return false;
  return content.startsWith(PUSH_SIGNAL_MARKER);
}

/** XMTP テキストを PushSubscriptionJSON にパース。失敗時は null */
export function parsePushSignal(text: string): PushSubscriptionJSON | null {
  if (!isPushSignal(text)) return null;
  try {
    return JSON.parse(text.slice(PUSH_SIGNAL_MARKER.length)) as PushSubscriptionJSON;
  } catch {
    return null;
  }
}

/** アプリ内 Push 通知 On/Off の localStorage キー（デフォルト: true） */
export const PUSH_ENABLED_KEY = "web3chat:push-enabled";

export function getPushEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const val = localStorage.getItem(PUSH_ENABLED_KEY);
  return val === null ? true : val === "true";
}

export function setPushEnabled(enabled: boolean): void {
  localStorage.setItem(PUSH_ENABLED_KEY, String(enabled));
}

/** localStorage に保存するキー（値: { [inboxId]: PushSubscriptionJSON }） */
export const PUSH_STORE_KEY = "web3chat:push-subs";

/** 相手の Push サブスクリプションを localStorage に保存 */
export function storePeerSubscription(
  peerInboxId: string,
  sub: PushSubscriptionJSON,
): void {
  try {
    const raw = localStorage.getItem(PUSH_STORE_KEY);
    const store: Record<string, PushSubscriptionJSON> = raw ? JSON.parse(raw) : {};
    store[peerInboxId] = sub;
    localStorage.setItem(PUSH_STORE_KEY, JSON.stringify(store));
  } catch {
    // ストレージ書き込み失敗は無視
  }
}

/** 相手の Push サブスクリプションを取得 */
export function getPeerSubscription(
  peerInboxId: string,
): PushSubscriptionJSON | null {
  try {
    const raw = localStorage.getItem(PUSH_STORE_KEY);
    if (!raw) return null;
    const store: Record<string, PushSubscriptionJSON> = JSON.parse(raw);
    return store[peerInboxId] ?? null;
  } catch {
    return null;
  }
}
