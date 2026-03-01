"use client";

import { isCallSignal } from "@/lib/call-signal";
import { isPushSignal } from "@/lib/push-signal";
import { isImageMessage } from "@/lib/xmtp-image";
import { ConsentState, Conversation, IdentifierKind, SortDirection, isText } from "@xmtp/browser-sdk";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useXmtpClient } from "./useXmtpClient";

const PAGE_SIZE = 20;

export function useConversations() {
  const { client, isConnected: isXmtpConnected } = useXmtpClient();

  const [allConversations, setAllConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // 会話ID → 相手アドレス
  const [peerAddressMap, setPeerAddressMap] = useState<Record<string, string>>({});
  // 会話ID → 最新メッセージプレビュー
  const [lastMessageMap, setLastMessageMap] = useState<Record<string, string>>({});
  // 会話ID → 最新メッセージ時刻（ナノ秒 bigint、ソート用）
  const [lastMessageTimeMap, setLastMessageTimeMap] = useState<Record<string, bigint>>({});

  // 解決済み会話IDを追跡して二重解決を防ぐ
  const resolvedIdsRef = useRef<Set<string>>(new Set());

  // ソート済み・スライス済みの表示リスト
  const conversations = useMemo(() => {
    const sorted = [...allConversations].sort((a, b) => {
      const aTime = lastMessageTimeMap[a.id] ?? a.createdAtNs ?? 0n;
      const bTime = lastMessageTimeMap[b.id] ?? b.createdAtNs ?? 0n;
      return Number(bTime - aTime);
    });
    return sorted.slice(0, visibleCount);
  }, [allConversations, lastMessageTimeMap, visibleCount]);

  const hasMore = allConversations.length > visibleCount;

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  }, []);

  // 会話一覧の2フェーズロード（Phase1: キャッシュ、Phase2: sync）
  useEffect(() => {
    if (!client || !isXmtpConnected) return;
    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);

        // Phase 1: ローカルキャッシュから即時表示（ネットワーク不要）
        const localConvs = await client.conversations.list({
          consentStates: [ConsentState.Unknown, ConsentState.Allowed],
        });
        if (!cancelled) {
          setAllConversations(localConvs);
          setIsLoading(false);
        }

        // Phase 2: バックグラウンドでネットワーク同期
        await client.conversations.sync();
        if (cancelled) return;

        const freshConvs = await client.conversations.list({
          consentStates: [ConsentState.Unknown, ConsentState.Allowed],
        });
        if (!cancelled) {
          setAllConversations(freshConvs);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error("[XMTP] Failed to fetch conversations:", err);
          setError(err);
          setIsLoading(false);
        }
      }
    };

    load();
    return () => { cancelled = true; };
  }, [client, isXmtpConnected]);

  // 会話一覧が更新されたら相手アドレス・最新メッセージを解決
  useEffect(() => {
    if (!client || allConversations.length === 0) return;

    const resolve = async () => {
      const addrMap: Record<string, string> = {};
      const msgMap: Record<string, string> = {};
      const timeMap: Record<string, bigint> = {};

      await Promise.all(
        allConversations.map(async (conv) => {
          try {
            // 相手アドレス解決（未解決のみ）
            if (!resolvedIdsRef.current.has(conv.id)) {
              const members = await conv.members();
              const peer = members.find((m) => m.inboxId !== client.inboxId);
              const addr = peer?.accountIdentifiers[0]?.identifier;
              if (addr) addrMap[conv.id] = addr;
              resolvedIdsRef.current.add(conv.id);
            }

            // 最新メッセージは毎回取得（新着を反映するため）
            const msgs = await conv.messages({ limit: 1n, direction: SortDirection.Descending });
            const last = msgs[0];
            if (last) {
              timeMap[conv.id] = last.sentAtNs;
              if (isText(last) && last.content != null) {
                if (isCallSignal(last.content) || isPushSignal(last.content)) {
                  // シグナルはプレビュー非表示
                } else if (isImageMessage(last.content)) {
                  msgMap[conv.id] = "📷 画像";
                } else {
                  msgMap[conv.id] = String(last.content).slice(0, 60);
                }
              }
            }
          } catch {
            // 個別の失敗は無視
          }
        }),
      );

      if (Object.keys(addrMap).length > 0)
        setPeerAddressMap((prev) => ({ ...prev, ...addrMap }));
      setLastMessageMap((prev) => ({ ...prev, ...msgMap }));
      setLastMessageTimeMap((prev) => ({ ...prev, ...timeMap }));
    };

    resolve();
  }, [allConversations, client]);

  // 新規会話をリアルタイムでリストに追加
  useEffect(() => {
    if (!client || !isXmtpConnected) return;
    let cancelled = false;

    const startStream = async () => {
      try {
        const stream = await client.conversations.stream();
        for await (const conv of stream) {
          if (cancelled) break;
          setAllConversations((prev) => {
            if (prev.find((c) => c.id === conv.id)) return prev;
            return [conv, ...prev];
          });
        }
      } catch {
        // ストリームエラーは無視
      }
    };

    startStream();

    // 全会話の新着メッセージをストリームして一覧をリアルタイム更新
    let stopMsgStream: (() => void) | undefined;
    const startMsgStream = async () => {
      try {
        const stream = await client.conversations.streamAllMessages();
        stopMsgStream = () => { stream.return(); };
        for await (const message of stream) {
          if (cancelled) break;
          const convId = message.conversationId;
          // 最新メッセージ時刻を更新（ソート反映）
          setLastMessageTimeMap((prev) => ({ ...prev, [convId]: message.sentAtNs }));
          // プレビューテキストを更新
          if (isText(message) && message.content != null) {
            if (!isCallSignal(message.content) && !isPushSignal(message.content)) {
              const preview = isImageMessage(message.content)
                ? "📷 画像"
                : String(message.content).slice(0, 60);
              setLastMessageMap((prev) => ({ ...prev, [convId]: preview }));
            }
          }
        }
      } catch {
        // ストリームエラーは無視
      }
    };

    startMsgStream();
    return () => {
      cancelled = true;
      stopMsgStream?.();
    };
  }, [client, isXmtpConnected]);

  // 新しい会話を開始する
  const startConversation = useCallback(
    async (peerAddress: string) => {
      if (!client) throw new Error("XMTP client not initialized");

      const inboxId = await client.fetchInboxIdByIdentifier({
        identifier: peerAddress.toLowerCase(),
        identifierKind: IdentifierKind.Ethereum,
      });

      if (!inboxId) {
        throw new Error(`Cannot find inbox ID for address: ${peerAddress}`);
      }

      const conversation = await client.conversations.createDm(inboxId);

      // 新規会話をリストに追加
      setAllConversations((prev) => {
        if (prev.find((c) => c.id === conversation.id)) return prev;
        return [conversation, ...prev];
      });

      return conversation;
    },
    [client],
  );

  return {
    conversations,
    allConversations,
    peerAddressMap,
    lastMessageMap,
    lastMessageTimeMap,
    hasMore,
    loadMore,
    isLoading: isLoading || (!isXmtpConnected && !error),
    error,
    startConversation,
  };
}
