"use client";

import { BlockiesImage } from "@/components/BlockiesImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useConversations } from "@/hooks/useConversations";
import { useDisplayName, useDisplayNames } from "@/hooks/useDisplayName";
import { useProfile, useProfiles } from "@/hooks/useProfile";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import { formatRelativeTime, shortenAddress } from "@/lib/utils-address";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  IoAddOutline,
  IoChatbubblesOutline,
  IoSettingsOutline,
} from "react-icons/io5";
import { toast } from "sonner";
import { isAddress } from "viem";
import { useAccount } from "wagmi";

const ClientChatsPage = () => {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const {
    isConnected: isXmtpConnected,
    isLoading: isXmtpLoading,
    initializeXmtp,
  } = useXmtpClient();
  const {
    conversations,
    peerAddressMap,
    lastMessageMap,
    lastMessageTimeMap,
    hasMore,
    loadMore,
    isLoading,
    startConversation,
  } = useConversations();

  const peerAddresses = Object.values(peerAddressMap);
  const { data: ensMap = {} } = useDisplayNames(peerAddresses);
  const { data: profileMap = {} } = useProfiles(peerAddresses);

  // 自分の表示名（相手への表示と同じ優先順位）
  const { data: myEnsData } = useDisplayName(address);
  const { data: myProfile } = useProfile(address ?? null);
  const myDisplayName =
    myProfile?.displayName ||
    myEnsData?.name ||
    myEnsData?.udName ||
    (address ? shortenAddress(address as `0x${string}`) : "");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [peerInput, setPeerInput] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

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

  // IntersectionObserver: load more conversations when bottom sentinel is visible
  useEffect(() => {
    const sentinel = bottomSentinelRef.current;
    if (!sentinel || !hasMore) return;

    const scrollContainer = scrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    ) as HTMLElement | null;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { threshold: 0.1, root: scrollContainer },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const handleStartConversation = async () => {
    const trimmed = peerInput.trim();
    if (!trimmed) return;

    if (!isAddress(trimmed)) {
      setStartError("有効なEthereumアドレスを入力してください（0x...）");
      return;
    }

    if (trimmed.toLowerCase() === address?.toLowerCase()) {
      setStartError("自分自身にはメッセージを送れません");
      return;
    }

    setIsStarting(true);
    setStartError(null);

    try {
      const conversation = await startConversation(trimmed);
      setDialogOpen(false);
      setPeerInput("");
      router.push(`/chat/${conversation.id}`);
    } catch (err: any) {
      console.error("[NewChat] Failed:", err);
      const msg = err.message?.includes("Cannot find inbox ID")
        ? "このアドレスはXMTPに登録されていません"
        : err.message || "会話の開始に失敗しました";
      setStartError(msg);
      toast.error(msg);
    } finally {
      setIsStarting(false);
    }
  };

  const handleDialogClose = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      setPeerInput("");
      setStartError(null);
    }
  };

  if (!isConnected) return null;

  if (!isXmtpConnected && isXmtpLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background">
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
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-lg text-foreground">
            XMTPメッセージングが有効化されていません
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            トップページに戻って有効化してください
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
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="flex h-16 items-center justify-between px-4">
          <div>
            <h1 className="text-xl font-bold text-foreground">メッセージ</h1>
            <p className="text-xs text-muted-foreground">{myDisplayName}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => setDialogOpen(true)}
              title="新しいチャット"
            >
              <IoAddOutline className="h-5 w-5" />
            </Button>
            <Link href="/settings">
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground"
              >
                <IoSettingsOutline className="h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Conversations List */}
      <ScrollArea className="flex-1" ref={scrollAreaRef}>
        {isLoading ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center px-4 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <IoChatbubblesOutline className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="mb-2 text-lg font-semibold text-foreground">
              会話がありません
            </h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              右上の + ボタンから新しいチャットを始めましょう
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {conversations.map((conversation) => {
              const conversationId = conversation.id;
              const peer = peerAddressMap[conversationId];
              const peerKey = peer?.toLowerCase();
              const ensData = peerKey ? ensMap[peerKey] : null;
              const contractProfile = peerKey ? profileMap[peerKey] : null;
              // 表示名: コントラクト > ENS > UD > 短縮アドレス
              const displayName =
                contractProfile?.displayName ||
                ensData?.name ||
                ensData?.udName ||
                (peer
                  ? shortenAddress(peer as `0x${string}`)
                  : conversationId.slice(0, 10) + "...");
              // アバター: コントラクト > ENS > fallback (Blockies)
              const avatarUrl =
                contractProfile?.avatarUrl || ensData?.avatar || null;
              const fallbackAddr = peer || conversationId;

              // 最新メッセージ時刻（ナノ秒 → Date）
              const lastTimeNs = lastMessageTimeMap[conversationId];
              const lastTimeDate = lastTimeNs
                ? new Date(Number(lastTimeNs / 1_000_000n))
                : (conversation.createdAt ?? null);

              return (
                <Link
                  key={conversation.id}
                  href={`/chat/${conversationId}`}
                  className="block transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3 px-4 py-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={avatarUrl ?? undefined} />
                      <AvatarFallback className="overflow-hidden p-0">
                        <BlockiesImage address={fallbackAddr} />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 overflow-hidden">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-medium text-foreground">
                          {displayName}
                        </p>
                        {lastTimeDate && (
                          <span className="text-xs text-muted-foreground shrink-0">
                            {formatRelativeTime(lastTimeDate)}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {lastMessageMap[conversationId] ?? ""}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
            {/* Sentinel for infinity loading */}
            {hasMore && <div ref={bottomSentinelRef} className="h-2" />}
          </div>
        )}
      </ScrollArea>

      {/* New Chat Dialog */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新しいチャットを開始</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">
                相手のEthereumアドレスを入力してください
              </p>
              <Input
                placeholder="0x..."
                value={peerInput}
                onChange={(e) => {
                  setPeerInput(e.target.value);
                  setStartError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isStarting) {
                    handleStartConversation();
                  }
                }}
                disabled={isStarting}
              />
            </div>

            {startError && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3">
                <p className="text-sm text-destructive">{startError}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleDialogClose(false)}
                disabled={isStarting}
              >
                キャンセル
              </Button>
              <Button
                className="flex-1"
                onClick={handleStartConversation}
                disabled={isStarting || !peerInput.trim()}
              >
                {isStarting ? (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-solid border-primary-foreground border-r-transparent" />
                    <span>接続中...</span>
                  </div>
                ) : (
                  "チャット開始"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ClientChatsPage;
