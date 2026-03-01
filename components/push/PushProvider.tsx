"use client";

/**
 * Web Push 通知プロバイダー。
 *
 * 役割:
 * 1. Service Worker を登録し Web Push サブスクリプションを取得
 * 2. 自分のサブスクリプションを XMTP 会話ごとに __push_sub__: シグナルとして送信
 * 3. 相手から届いた __push_sub__: シグナルを localStorage に保存
 * 4. XMTP メッセージ受信時、タブが非表示なら Notification API で通知表示
 *
 * ブラウザが完全に閉じている場合:
 *   送信者が Server Action (sendWebPushNotification) を呼び出すことで
 *   Web Push が Service Worker に届き、通知が表示される。
 */

import { sendWebPushNotification } from "@/app/actions/push";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import {
  buildPushSignal,
  getPeerSubscriptions,
  getPushEnabled,
  isPushSignal,
  parsePushSignal,
  removePeerSubscription,
  storePeerSubscription,
} from "@/lib/push-signal";
import { SortDirection, isText } from "@xmtp/browser-sdk";
import { createContext, useContext, useEffect, useRef } from "react";

// ─── Context ────────────────────────────────────────────────────────────────

interface PushContextValue {
  /** メッセージ送信後にこれを呼ぶと相手ブラウザに Push を送る */
  notifyPeer(peerInboxId: string, conversationId: string, senderName: string, body?: string): Promise<void>;
}

const PushContext = createContext<PushContextValue>({
  notifyPeer: async () => {},
});

export function usePushContext(): PushContextValue {
  return useContext(PushContext);
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const arr = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    arr[i] = rawData.charCodeAt(i);
  }
  return arr;
}

// ─── Provider ────────────────────────────────────────────────────────────────

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export function PushProvider({ children }: { children: React.ReactNode }) {
  const { client } = useXmtpClient();
  const subscriptionRef = useRef<PushSubscription | null>(null);
  const sentToConvsRef = useRef<Set<string>>(new Set());

  // 1. Service Worker 登録 & Push サブスクリプション取得
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (!VAPID_PUBLIC_KEY) return;

    (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;

        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          subscriptionRef.current = existing;
          return;
        }

        const permission = await Notification.requestPermission();
        if (permission !== "granted") return;

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
        subscriptionRef.current = sub;
      } catch (err) {
        console.warn("[Push] SW registration / subscribe failed:", err);
      }
    })();
  }, []);

  // 2. XMTP クライアントが準備できたら全会話にサブスクリプションを送信
  //    + 受信シグナルをリッスン
  useEffect(() => {
    if (!client) return;
    let stopped = false;

    (async () => {
      // サブスクリプションが取得できるまで少し待つ
      await new Promise((r) => setTimeout(r, 2000));
      if (stopped) return;

      const sub = subscriptionRef.current;

      // 過去メッセージから相手の購読情報を復元（streamAllMessages は新着のみのため）
      const syncPeerSubscriptionsFromHistory = async () => {
        try {
          const convs = await client.conversations.list();
          for (const conv of convs) {
            const msgs = await conv.messages({
              limit: 30n,
              direction: SortDirection.Descending,
            });
            for (const msg of msgs) {
              if (!isText(msg)) continue;
              if (msg.senderInboxId === client.inboxId) continue;
              const text = msg.content as string;
              if (isPushSignal(text)) {
                const parsed = parsePushSignal(text);
                if (parsed) storePeerSubscription(msg.senderInboxId, parsed);
                break; // この会話の最新シグナルだけ取得
              }
            }
          }
        } catch (err) {
          console.warn("[Push] Failed to sync peer subscriptions from history:", err);
        }
      };

      // 全会話にサブスクリプションを通知（未送信の会話のみ）
      const sendSubToConversations = async () => {
        if (!sub) return;
        try {
          await client.conversations.sync();
          const convs = await client.conversations.list();
          for (const conv of convs) {
            if (sentToConvsRef.current.has(conv.id)) continue;
            await conv.sendText(buildPushSignal(sub));
            sentToConvsRef.current.add(conv.id);
          }
        } catch (err) {
          console.warn("[Push] Failed to send push signal:", err);
        }
      };

      // 履歴スキャン → 自分の購読送信 の順で実行
      await syncPeerSubscriptionsFromHistory();
      await sendSubToConversations();

      // 受信シグナルを処理
      while (!stopped) {
        try {
          for await (const msg of await client.conversations.streamAllMessages()) {
            if (stopped) break;
            if (!isText(msg)) continue;
            const text = msg.content;

            // 自分のメッセージは無視
            if (msg.senderInboxId === client.inboxId) continue;

            if (isPushSignal(text)) {
              // 相手のサブスクリプションを保存
              const parsed = parsePushSignal(text as string);
              if (parsed) {
                storePeerSubscription(msg.senderInboxId, parsed);
              }
              continue;
            }

            // 通常メッセージ: タブが非表示かつアプリ通知が有効なら表示
            if (
              document.visibilityState === "hidden" &&
              Notification.permission === "granted" &&
              getPushEnabled()
            ) {
              const senderAddr = msg.senderInboxId.slice(0, 8) + "...";
              new Notification("Web3 Chat", {
                body: `${senderAddr}: 新着メッセージ`,
                icon: "/web3chaticon.png",
                tag: msg.conversationId,
              });
            }
          }
        } catch {
          if (stopped) break;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    })();

    return () => {
      stopped = true;
    };
  }, [client]);

  // 3. 相手に Web Push を送る関数（送信者が呼ぶ）
  const notifyPeer = async (
    peerInboxId: string,
    conversationId: string,
    senderName: string,
    body?: string,
  ): Promise<void> => {
    if (!getPushEnabled()) return;
    const subs = getPeerSubscriptions(peerInboxId);
    if (subs.length === 0) return;

    const payload = {
      title: "Web3 Chat",
      body: body ?? `${senderName}: 新着メッセージ`,
      url: `/chat/${conversationId}`,
      tag: `msg-${conversationId}`,
    };

    // 複数ブラウザ分の subscription に並列送信し、期限切れは削除
    await Promise.all(
      subs.map(async (sub) => {
        try {
          const expired = await sendWebPushNotification(sub, payload);
          if (expired && sub.endpoint) {
            removePeerSubscription(peerInboxId, sub.endpoint);
          }
        } catch {
          // ignore
        }
      }),
    );
  };

  return (
    <PushContext.Provider value={{ notifyPeer }}>
      {children}
    </PushContext.Provider>
  );
}
