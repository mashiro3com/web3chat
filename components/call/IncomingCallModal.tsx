"use client";

import { BlockiesImage } from "@/components/BlockiesImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useDisplayNames } from "@/hooks/useDisplayName";
import { useProfiles } from "@/hooks/useProfile";
import { shortenAddress } from "@/lib/utils-address";
import { useCallStore } from "@/store/call";
import { IoCallOutline, IoVideocamOutline } from "react-icons/io5";
import { useCallContext } from "./CallProvider";

export function IncomingCallModal() {
  const { phase, peerAddress, callType } = useCallStore();
  const { answer, reject } = useCallContext();

  const addresses = peerAddress ? [peerAddress] : [];
  const { data: ensMap = {} } = useDisplayNames(addresses);
  const { data: profileMap = {} } = useProfiles(addresses);

  if (phase !== "ringing") return null;

  const peerKey = peerAddress?.toLowerCase();
  const ensData = peerKey ? ensMap[peerKey] : null;
  const profile = peerKey ? profileMap[peerKey] : null;

  const displayName =
    profile?.displayName ||
    ensData?.name ||
    ensData?.udName ||
    (peerAddress ? shortenAddress(peerAddress as `0x${string}`) : "不明");

  const avatarUrl = profile?.avatarUrl || ensData?.avatar || null;
  const initials = peerAddress ? peerAddress.slice(2, 4).toUpperCase() : "??";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="flex w-80 flex-col items-center gap-6 rounded-2xl bg-background p-8 shadow-2xl">
        {/* アバター（パルスアニメーション） */}
        <div className="relative">
          <span className="absolute inset-0 animate-ping rounded-full bg-green-500/30" />
          <Avatar className="h-20 w-20">
            <AvatarImage src={avatarUrl ?? undefined} />
            <AvatarFallback className="overflow-hidden p-0">
              <BlockiesImage address={peerAddress ?? ""} />
            </AvatarFallback>
          </Avatar>
        </div>

        {/* 発信者情報 */}
        <div className="text-center">
          <p className="text-lg font-semibold text-foreground">{displayName}</p>
          <p className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
            {callType === "video" ? (
              <>
                <IoVideocamOutline className="h-4 w-4" />
                ビデオ通話
              </>
            ) : (
              <>
                <IoCallOutline className="h-4 w-4" />
                音声通話
              </>
            )}
          </p>
        </div>

        {/* 操作ボタン */}
        <div className="flex gap-8">
          {/* 拒否 */}
          <div className="flex flex-col items-center gap-2">
            <Button
              size="icon"
              className="h-14 w-14 rounded-full bg-red-500 hover:bg-red-600 text-white"
              onClick={reject}
            >
              <IoCallOutline className="h-6 w-6 rotate-[135deg]" />
            </Button>
            <span className="text-xs text-muted-foreground">拒否</span>
          </div>

          {/* 受話 */}
          <div className="flex flex-col items-center gap-2">
            <Button
              size="icon"
              className="h-14 w-14 rounded-full bg-green-500 hover:bg-green-600 text-white"
              onClick={answer}
            >
              <IoCallOutline className="h-6 w-6" />
            </Button>
            <span className="text-xs text-muted-foreground">受話</span>
          </div>
        </div>
      </div>
    </div>
  );
}
