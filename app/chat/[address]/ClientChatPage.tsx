"use client";

import { BlockiesImage } from "@/components/BlockiesImage";
import { useCallContext } from "@/components/call/CallProvider";
import { ChatImage } from "@/components/chat/ChatImage";
import { MessageContent } from "@/components/chat/MessageContent";
import { usePushContext } from "@/components/push/PushProvider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useConsent } from "@/hooks/useConsent";
import { useDisplayNames } from "@/hooks/useDisplayName";
import { useMessages } from "@/hooks/useMessages";
import { useProfiles } from "@/hooks/useProfile";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import { isCallSignal } from "@/lib/call-signal";
import { isPushSignal } from "@/lib/push-signal";
import { cn } from "@/lib/utils";
import { shortenAddress } from "@/lib/utils-address";
import { isImageMessage, parseImageMessage } from "@/lib/xmtp-image";
import type { CallType } from "@/store/call";
import type { Conversation } from "@xmtp/browser-sdk";
import { ConsentState, isText } from "@xmtp/browser-sdk";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  IoArrowBackOutline,
  IoBanOutline,
  IoCallOutline,
  IoEllipsisVertical,
  IoImageOutline,
  IoPaperPlaneOutline,
  IoVideocamOutline,
} from "react-icons/io5";
import { toast } from "sonner";
import { useAccount } from "wagmi";

const ClientChatPage = () => {
  const router = useRouter();
  const params = useParams();
  const conversationId = params?.address as string;

  const { address: myAddress, isConnected } = useAccount();

  const {
    client,
    isConnected: isXmtpConnected,
    isLoading: isXmtpLoading,
    initializeXmtp,
  } = useXmtpClient();

  const { call } = useCallContext();
  const { notifyPeer } = usePushContext();
  const { blockUser } = useConsent();

  // Load conversation directly by ID (no pagination dependency)
  const [conversation, setConversation] = useState<Conversation | null>(null);
  useEffect(() => {
    if (!client || !conversationId) return;
    let cancelled = false;
    const load = async () => {
      // Phase 1: local OPFS cache (instant)
      const conv =
        await client.conversations.getConversationById(conversationId);
      if (!cancelled && conv) {
        setConversation(conv as Conversation);
        return;
      }
      // Phase 2: sync from network and retry
      await client.conversations.sync();
      if (cancelled) return;
      const freshConv =
        await client.conversations.getConversationById(conversationId);
      if (!cancelled && freshConv) setConversation(freshConv as Conversation);
    };
    load().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [client, conversationId]);
  const {
    messages,
    isLoading,
    send,
    sendImage,
    isSending,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useMessages(conversation);

  const [messageInput, setMessageInput] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const [peerAddress, setPeerAddress] = useState<string | null>(null);
  const [peerInboxId, setPeerInboxId] = useState<string | null>(null);
  const [memberAddressMap, setMemberAddressMap] = useState<
    Record<string, string>
  >({});

  const handleCall = useCallback(
    (type: CallType) => {
      if (!peerAddress) return;
      call(conversationId, peerAddress, type);
      if (peerInboxId) {
        const callerName = myAddress
          ? shortenAddress(myAddress as `0x${string}`)
          : "Web3 Chat ユーザー";
        notifyPeer(
          peerInboxId,
          conversationId,
          callerName,
          `📞 ${callerName} から着信`,
        );
      }
    },
    [peerAddress, peerInboxId, conversationId, call, notifyPeer, myAddress],
  );

  const memberAddresses = Object.values(memberAddressMap);
  const { data: ensMap = {} } = useDisplayNames(memberAddresses);
  const { data: profileMap = {} } = useProfiles(memberAddresses);

  useEffect(() => {
    if (!conversation || !client) return;

    conversation.members().then((members) => {
      const map: Record<string, string> = {};
      for (const member of members) {
        const addr = member.accountIdentifiers[0]?.identifier;
        if (addr) map[member.inboxId] = addr;
      }
      setMemberAddressMap(map);

      const peer = members.find((m) => m.inboxId !== client.inboxId);
      const addr = peer?.accountIdentifiers[0]?.identifier ?? null;
      setPeerAddress(addr);
      setPeerInboxId(peer?.inboxId ?? null);
    });
  }, [conversation, client]);

  useEffect(() => {
    if (isConnected && !isXmtpConnected && !isXmtpLoading) {
      initializeXmtp();
    }
  }, [isConnected, isXmtpConnected, isXmtpLoading, initializeXmtp]);

  useEffect(() => {
    if (!isConnected) {
      router.push("/");
    }
  }, [isConnected, router]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      setUploadProgress(0);
      await sendImage(file, setUploadProgress);
    } catch (err) {
      console.error("Failed to send image:", err);
      toast.error("画像の送信に失敗しました");
    } finally {
      setUploadProgress(null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || isSending) return;

    const senderName = myAddress
      ? myAddress.slice(0, 6) + "..." + myAddress.slice(-4)
      : "Web3 Chat ユーザー";

    try {
      if (!conversation) {
        toast.error(
          "会話が読み込まれていません。しばらく待ってから再試行してください",
        );
        return;
      }
      await send(messageInput);
      // 相手にブラウザ Push 通知を送信（失敗しても無視）
      if (peerInboxId) {
        notifyPeer(peerInboxId, conversationId, senderName).catch(() => {});
      }
      setMessageInput("");
    } catch (error) {
      console.error("Failed to send message:", error);
      toast.error("メッセージの送信に失敗しました");
    }
  };

  const handleBlock = async () => {
    if (!peerInboxId || !conversation) return;
    try {
      // conversation レベルで即座に反映
      await conversation.updateConsentState(ConsentState.Denied);
      // preferences レベルでも設定（他デバイスへの同期用）
      await blockUser(peerInboxId);
      toast.success("ユーザーをブロックしました");
      router.push("/chats");
    } catch {
      toast.error("ブロックに失敗しました");
    }
  };

  // Scroll to top when new message arrives (newest is at top)
  const prevMessagesLenRef = useRef(0);
  useEffect(() => {
    const scrollContainer = scrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    if (!scrollContainer) return;

    const prevLen = prevMessagesLenRef.current;
    const curLen = messages.length;
    prevMessagesLenRef.current = curLen;

    // Scroll to top on initial load or when a new message is prepended
    if (prevLen === 0 || curLen === prevLen + 1) {
      scrollContainer.scrollTop = 0;
    }
  }, [messages]);

  // Scroll event: trigger loadMore when near the bottom (oldest messages)
  useEffect(() => {
    const scrollContainer = scrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    ) as HTMLElement | null;
    if (!scrollContainer) return;

    const handleScroll = () => {
      if (!hasMore || isLoadingMore) return;
      const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
      // Near bottom = within 100px
      if (scrollHeight - scrollTop - clientHeight < 100) {
        loadMore();
      }
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  }, [hasMore, isLoadingMore, loadMore]);

  if (!isConnected) return null;

  if (!isXmtpConnected && isXmtpLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="text-lg text-foreground">XMTPを初期化中...</p>
          <p className="mt-2 text-sm text-muted-foreground">
            ウォレットの署名リクエストを確認してください
          </p>
        </div>
      </div>
    );
  }

  if (!isXmtpConnected) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-lg text-foreground">
            XMTPメッセージングが有効化されていません
          </p>
          <button
            onClick={() => router.push("/")}
            className="mt-4 rounded-lg bg-primary px-6 py-2 text-primary-foreground hover:bg-primary/90"
          >
            トップページに戻る
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="shrink-0 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <Link href="/chats">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <IoArrowBackOutline className="h-5 w-5" />
              </Button>
            </Link>
            {(() => {
              const peerKey = peerAddress?.toLowerCase();
              const peerEnsData = peerKey ? ensMap[peerKey] : null;
              const peerProfile = peerKey ? profileMap[peerKey] : null;
              // 表示名: コントラクト > ENS > UD > 短縮アドレス
              const peerName =
                peerProfile?.displayName ||
                peerEnsData?.name ||
                peerEnsData?.udName ||
                (peerAddress
                  ? shortenAddress(peerAddress as `0x${string}`)
                  : conversationId?.slice(0, 10) + "...");
              // アバター: コントラクト > ENS > fallback (Blockies)
              const peerAvatar =
                peerProfile?.avatarUrl || peerEnsData?.avatar || null;
              const fallbackAddr = peerAddress ?? conversationId;
              return (
                <div className="flex items-center gap-3 overflow-hidden">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={peerAvatar ?? undefined} />
                    <AvatarFallback className="overflow-hidden p-0">
                      <BlockiesImage address={fallbackAddr} />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col overflow-hidden">
                    <p className="truncate font-medium text-foreground text-sm sm:text-base">
                      {peerName}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
                      XMTP v3 Secured
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleCall("audio")}
              disabled={!peerAddress}
              title="音声通話"
            >
              <IoCallOutline className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleCall("video")}
              disabled={!peerAddress}
              title="ビデオ通話"
            >
              <IoVideocamOutline className="h-5 w-5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <IoEllipsisVertical className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  disabled={!peerInboxId}
                  onClick={handleBlock}
                >
                  <IoBanOutline className="mr-2 h-4 w-4" />
                  ブロック
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <ScrollArea ref={scrollAreaRef} className="min-h-0 flex-1 px-4 py-4">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "flex",
                  i % 2 === 0 ? "justify-start" : "justify-end",
                )}
              >
                <Skeleton
                  className={cn(
                    "h-10 rounded-2xl",
                    i % 3 === 0 ? "w-48" : i % 3 === 1 ? "w-32" : "w-64",
                  )}
                />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <p>最初のメッセージを送ってみましょう</p>
          </div>
        ) : (
          <div className="w-full space-y-6">
            {messages
              .filter(
                (msg) =>
                  !(
                    isText(msg) &&
                    (isCallSignal(msg.content) || isPushSignal(msg.content))
                  ),
              )
              .map((msg, index, filtered) => {
                const isMine = client
                  ? msg.senderInboxId === client.inboxId
                  : false;
                const date = msg.sentAt;
                const messageText = isText(msg)
                  ? msg.content
                  : "[非対応のメッセージ]";
                const senderAddr = memberAddressMap[msg.senderInboxId];
                const senderKey = senderAddr?.toLowerCase();
                const senderEnsData = senderKey ? ensMap[senderKey] : null;
                const senderProfile = senderKey ? profileMap[senderKey] : null;
                const senderLabel = isMine
                  ? null
                  : senderProfile?.displayName ||
                    senderEnsData?.name ||
                    senderEnsData?.udName ||
                    (senderAddr
                      ? shortenAddress(senderAddr as `0x${string}`)
                      : msg.senderInboxId.slice(0, 8) + "...");

                const senderAvatarUrl = isMine
                  ? null
                  : senderProfile?.avatarUrl || senderEnsData?.avatar || null;
                const senderFallbackAddr = senderAddr || msg.senderInboxId;

                const imgData =
                  isText(msg) && isImageMessage(msg.content)
                    ? parseImageMessage(msg.content)
                    : null;

                // Show date separator after this message if next message is a different day
                // (in descending order: next = older, so we compare with the message below)
                const nextMsg = filtered[index + 1];
                const showDateSep =
                  nextMsg &&
                  msg.sentAt.toDateString() !== nextMsg.sentAt.toDateString();

                return (
                  <div key={msg.id}>
                    <div
                      className={cn(
                        "flex w-full items-start gap-2",
                        isMine ? "flex-row-reverse" : "flex-row",
                      )}
                    >
                      {/* Avatar (received messages only) */}
                      {!isMine && (
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarImage src={senderAvatarUrl ?? undefined} />
                          <AvatarFallback className="overflow-hidden p-0">
                            <BlockiesImage address={senderFallbackAddr} />
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={cn(
                          "flex flex-1 min-w-0 flex-col",
                          isMine ? "items-end" : "items-start",
                        )}
                      >
                        {senderLabel && (
                          <p className="mb-1 px-1 text-[11px] text-muted-foreground">
                            {senderLabel}
                          </p>
                        )}
                        {imgData ? (
                          <div className="max-w-[85%] sm:max-w-[70%]">
                            <ChatImage message={imgData} />
                            <p className="mt-1 px-1 text-right text-[10px] text-muted-foreground">
                              {date.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        ) : (
                          <div
                            className={cn(
                              "relative flex flex-col min-w-0 max-w-[85%] sm:max-w-[70%] w-fit rounded-2xl px-4 py-2",
                              isMine
                                ? "bg-primary text-primary-foreground rounded-tr-none"
                                : "bg-muted text-foreground rounded-tl-none",
                            )}
                          >
                            <MessageContent text={messageText} />
                            <p
                              className={cn(
                                "mt-1 text-[10px] self-end opacity-70",
                                isMine
                                  ? "text-primary-foreground/80"
                                  : "text-muted-foreground",
                              )}
                            >
                              {date.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Date separator between days (older date shown below) */}
                    {showDateSep && (
                      <div className="flex items-center gap-2 py-4">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-xs text-muted-foreground px-2">
                          {nextMsg.sentAt.toLocaleDateString("ja-JP", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                    )}
                  </div>
                );
              })}
            {/* Bottom sentinel: triggers loadMore for older messages */}
            {isLoadingMore && (
              <div className="flex items-center justify-center py-2 text-muted-foreground">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent mr-2" />
                <span className="text-xs">過去のメッセージを読み込み中...</span>
              </div>
            )}
            {/* No more messages indicator (shown at bottom = oldest end) */}
            {!hasMore && messages.length > 0 && (
              <p className="text-center text-xs text-muted-foreground/50 py-1">
                すべてのメッセージを読み込みました
              </p>
            )}
            <div className="h-1" />{" "}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="shrink-0 border-t border-border bg-background p-4">
        {uploadProgress !== null && (
          <div className="mb-2">
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-1 rounded-full bg-primary transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              画像をアップロード中... {uploadProgress}%
            </p>
          </div>
        )}
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
            onChange={handleImageSelect}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground hover:text-foreground"
            disabled={isSending || uploadProgress !== null}
            onClick={() => imageInputRef.current?.click()}
            title="画像を送信"
          >
            <IoImageOutline className="h-5 w-5" />
          </Button>
          <Input
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            placeholder="メッセージを入力..."
            disabled={isSending || uploadProgress !== null}
            className="bg-muted/50 focus-visible:ring-primary"
          />
          <Button
            type="submit"
            size="icon"
            disabled={
              !messageInput.trim() || isSending || uploadProgress !== null
            }
          >
            <IoPaperPlaneOutline className="h-5 w-5" />
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ClientChatPage;
