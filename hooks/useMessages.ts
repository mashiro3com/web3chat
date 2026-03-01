"use client";

import { uploadChatImage } from "@/app/actions/upload";
import { encryptBuffer } from "@/lib/crypto";
import {
  compressToWebP,
  bufferToBase64,
  DIRECT_SEND_THRESHOLD,
} from "@/lib/image-compress";
import {
  buildDirectImageMessage,
  buildRemoteImageMessage,
} from "@/lib/xmtp-image";
import { Conversation, DecodedMessage, SortDirection } from "@xmtp/browser-sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { useXmtpClient } from "./useXmtpClient";

const PAGE_SIZE = 50n;

export function useMessages(conversation: Conversation | null) {
  const { isConnected } = useXmtpClient();
  const [messages, setMessages] = useState<DecodedMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Ref to avoid stale closure in loadMore
  const messagesRef = useRef<DecodedMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Initial load: Phase 1 = local OPFS cache (instant), Phase 2 = background network sync
  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      setHasMore(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    const load = async () => {
      try {
        // Phase 1: read from XMTP local DB (OPFS – no network, instant)
        // Descending = newest first (index 0 = latest, last = oldest)
        const localPage = await conversation.messages({
          limit: PAGE_SIZE,
          direction: SortDirection.Descending,
        });
        if (!cancelled) {
          setMessages(localPage);
          setHasMore(localPage.length === Number(PAGE_SIZE));
          setIsLoading(false);
        }

        // Phase 2: background network sync to fetch new messages
        await conversation.sync();
        if (cancelled) return;

        const freshPage = await conversation.messages({
          limit: PAGE_SIZE,
          direction: SortDirection.Descending,
        });
        if (!cancelled) {
          setMessages(freshPage);
          setHasMore(freshPage.length === Number(PAGE_SIZE));
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error("[XMTP] Failed to fetch messages:", err);
          setError(err);
          setIsLoading(false);
        }
      }
    };

    load();

    // Real-time stream: prepend new messages to the front (top = newest)
    let stopStream: (() => void) | undefined;
    const startStreaming = async () => {
      const stream = await conversation.stream();
      stopStream = () => { stream.return(); };
      for await (const message of stream) {
        if (cancelled) break;
        setMessages((prev) => {
          if (prev.find((m) => m.id === message.id)) return prev;
          return [message, ...prev]; // newest first
        });
      }
    };
    startStreaming();

    return () => {
      cancelled = true;
      stopStream?.();
    };
  }, [conversation]);

  // Load older messages using sentBeforeNs cursor (append to END = bottom)
  const loadMore = useCallback(async () => {
    if (!conversation || isLoadingMore) return;
    const current = messagesRef.current;
    if (current.length === 0) return;
    // In descending order, last element is the oldest
    const oldest = current[current.length - 1];

    setIsLoadingMore(true);
    try {
      const page = await conversation.messages({
        limit: PAGE_SIZE,
        sentBeforeNs: oldest.sentAtNs,
        direction: SortDirection.Descending,
      });
      // Append older messages to the end (bottom of list)
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        return [...prev, ...page.filter((m) => !existingIds.has(m.id))];
      });
      setHasMore(page.length === Number(PAGE_SIZE));
    } catch (err: any) {
      console.error("[XMTP] loadMore error:", err);
    } finally {
      setIsLoadingMore(false);
    }
  }, [conversation, isLoadingMore]);

  // Send text message
  const send = useCallback(
    async (content: string) => {
      if (!conversation) throw new Error("No conversation selected");
      setIsSending(true);
      try {
        await conversation.sendText(content);
        await conversation.sync();
      } catch (err: any) {
        console.error("[XMTP] Send error:", err);
        throw err;
      } finally {
        setIsSending(false);
      }
    },
    [conversation],
  );

  // Send image (WebP compress → direct or remote via Filebase)
  const sendImage = useCallback(
    async (file: File, onProgress?: (pct: number) => void) => {
      if (!conversation) throw new Error("No conversation selected");
      try {
        setIsSending(true);
        onProgress?.(5);

        const { blob: compressedBlob, mimeType } = await compressToWebP(file);
        onProgress?.(25);

        const buffer = await compressedBlob.arrayBuffer();

        let payload: string;

        if (buffer.byteLength <= DIRECT_SEND_THRESHOLD) {
          const data = bufferToBase64(buffer);
          payload = buildDirectImageMessage(data, mimeType);
          onProgress?.(90);
        } else {
          const { data: encryptedData, key: encKey, iv } = await encryptBuffer(buffer);
          onProgress?.(45);

          const encryptedBlob = new Blob([encryptedData], {
            type: "application/octet-stream",
          });
          const fd = new FormData();
          fd.append("file", encryptedBlob, "encrypted.bin");
          fd.append("mimeType", mimeType);

          const { cid, url } = await uploadChatImage(fd);
          onProgress?.(85);

          payload = buildRemoteImageMessage(cid, url, mimeType, encKey, iv);
        }

        await conversation.sendText(payload);
        onProgress?.(100);
      } catch (err: any) {
        console.error("[XMTP] sendImage error:", err);
        throw err;
      } finally {
        setIsSending(false);
      }
    },
    [conversation],
  );

  return {
    messages,
    isLoading: isLoading || (!isConnected && messages.length === 0),
    isLoadingMore,
    hasMore,
    isSending,
    error,
    send,
    sendImage,
    loadMore,
  };
}

