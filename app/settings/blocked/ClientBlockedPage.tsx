"use client";

import { BlockiesImage } from "@/components/BlockiesImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useConsent } from "@/hooks/useConsent";
import { useDisplayNames } from "@/hooks/useDisplayName";
import { useProfiles } from "@/hooks/useProfile";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import { shortenAddress } from "@/lib/utils-address";
import { ConsentState } from "@xmtp/browser-sdk";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { IoArrowBackOutline, IoBanOutline } from "react-icons/io5";
import { toast } from "sonner";
import { useAccount } from "wagmi";

type BlockedUser = {
  convId: string;
  peerAddress: string;
  peerInboxId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conv: any;
};

const ClientBlockedPage = () => {
  const router = useRouter();
  const { isConnected } = useAccount();
  const { client, isConnected: isXmtpConnected } = useXmtpClient();
  const { unblockUser } = useConsent();

  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isConnected || !isXmtpConnected) {
      router.push("/");
    }
  }, [isConnected, isXmtpConnected, router]);

  // ブロック済み会話を取得
  useEffect(() => {
    if (!client) return;
    (async () => {
      setIsLoading(true);
      try {
        await client.conversations.sync();
        const deniedConvs = await client.conversations.list({
          consentStates: [ConsentState.Denied],
        });

        const results: BlockedUser[] = [];
        await Promise.all(
          deniedConvs.map(async (conv) => {
            try {
              const members = await conv.members();
              const peer = members.find(
                (m: { inboxId: string }) => m.inboxId !== client.inboxId,
              );
              const addr: string =
                peer?.accountIdentifiers[0]?.identifier ?? "";
              results.push({
                convId: conv.id,
                peerAddress: addr,
                peerInboxId: peer?.inboxId ?? "",
                conv,
              });
            } catch {
              // 個別失敗は無視
            }
          }),
        );
        setBlockedUsers(results);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [client]);

  // 名前・アバター解決用のアドレス一覧
  const addresses = useMemo(
    () => blockedUsers.map((u) => u.peerAddress).filter(Boolean),
    [blockedUsers],
  );
  const { data: ensMap = {} } = useDisplayNames(addresses);
  const { data: profileMap = {} } = useProfiles(addresses);

  const handleUnblock = async (user: BlockedUser) => {
    try {
      await user.conv.updateConsentState(ConsentState.Allowed);
      if (user.peerInboxId) await unblockUser(user.peerInboxId);
      setBlockedUsers((prev) => prev.filter((u) => u.convId !== user.convId));
      toast.success("ブロックを解除しました");
    } catch {
      toast.error("ブロック解除に失敗しました");
    }
  };

  if (!isConnected || !isXmtpConnected) return null;

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-16 items-center gap-4 px-4">
          <Link href="/settings">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
            >
              <IoArrowBackOutline className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-foreground">
            ブロックしたユーザー
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-2xl p-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span className="ml-3 text-sm">読み込み中...</span>
          </div>
        ) : blockedUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <IoBanOutline className="mb-3 h-10 w-10 opacity-40" />
            <p className="text-sm">ブロックしているユーザーはいません</p>
          </div>
        ) : (
          <div className="space-y-2">
            {blockedUsers.map((user) => {
              const addrKey = user.peerAddress?.toLowerCase();
              const ensData = addrKey ? ensMap[addrKey] : null;
              const profile = addrKey ? profileMap[addrKey] : null;
              const displayName =
                profile?.displayName ||
                ensData?.name ||
                (user.peerAddress
                  ? shortenAddress(user.peerAddress as `0x${string}`)
                  : "不明");
              const avatar = profile?.avatarUrl || ensData?.avatar || null;

              return (
                <div
                  key={user.convId}
                  className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={avatar ?? undefined} />
                        <AvatarFallback className="overflow-hidden p-0">
                          {user.peerAddress && (
                            <BlockiesImage address={user.peerAddress} />
                          )}
                        </AvatarFallback>
                      </Avatar>
                      {/* ブロックバッジ */}
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive">
                        <IoBanOutline className="h-2.5 w-2.5 text-white" />
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {displayName}
                      </p>
                      {user.peerAddress && (
                        <p className="font-mono text-xs text-muted-foreground">
                          {shortenAddress(user.peerAddress as `0x${string}`)}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUnblock(user)}
                  >
                    ブロック解除
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientBlockedPage;
