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

/** localStorage に保存するキー（値: { [inboxId]: PushSubscriptionJSON[] }） */
export const PUSH_STORE_KEY = "web3chat:push-subs";

const MAX_SUBS_PER_PEER = 5;

/** 相手の Push サブスクリプションを localStorage に保存（複数ブラウザ対応） */
export function storePeerSubscription(
  peerInboxId: string,
  sub: PushSubscriptionJSON,
): void {
  try {
    const raw = localStorage.getItem(PUSH_STORE_KEY);
    const store: Record<string, PushSubscriptionJSON[]> = raw ? JSON.parse(raw) : {};
    const existing = store[peerInboxId] ?? [];
    // 同じ endpoint は重複しない
    const deduped = existing.filter((s) => s.endpoint !== sub.endpoint);
    store[peerInboxId] = [...deduped, sub].slice(-MAX_SUBS_PER_PEER);
    localStorage.setItem(PUSH_STORE_KEY, JSON.stringify(store));
  } catch {
    // ストレージ書き込み失敗は無視
  }
}

/** 期限切れ（410）になった subscription を削除 */
export function removePeerSubscription(
  peerInboxId: string,
  endpoint: string,
): void {
  try {
    const raw = localStorage.getItem(PUSH_STORE_KEY);
    if (!raw) return;
    const store: Record<string, PushSubscriptionJSON[]> = JSON.parse(raw);
    store[peerInboxId] = (store[peerInboxId] ?? []).filter(
      (s) => s.endpoint !== endpoint,
    );
    localStorage.setItem(PUSH_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

/** 相手の Push サブスクリプション一覧を取得（複数ブラウザ分） */
export function getPeerSubscriptions(
  peerInboxId: string,
): PushSubscriptionJSON[] {
  try {
    const raw = localStorage.getItem(PUSH_STORE_KEY);
    if (!raw) return [];
    const store: Record<string, PushSubscriptionJSON[]> = JSON.parse(raw);
    const val = store[peerInboxId];
    if (!val) return [];
    // 旧形式（単一オブジェクト）との互換性
    return Array.isArray(val) ? val : [val];
  } catch {
    return [];
  }
}
