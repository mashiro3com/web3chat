"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccount } from "wagmi";

const ClientHomePage = () => {
  const router = useRouter();
  const { isConnected, address, connector } = useAccount();
  const {
    isConnected: isXmtpConnected,
    isLoading: isXmtpLoading,
    initializeXmtp,
    error,
  } = useXmtpClient();

  useEffect(() => {
    if (isConnected && isXmtpConnected) {
      router.push("/chats");
    }
  }, [isConnected, isXmtpConnected, router]);

  const handleInitializeXmtp = async () => {
    await initializeXmtp();
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3 text-center">
          <Image
            src="/web3chaticon.png"
            alt="Web3Chat"
            width={80}
            height={80}
            className="mx-auto mb-4 rounded-2xl"
            priority
          />
          <CardTitle className="text-2xl font-bold">Web3Chat</CardTitle>
          <CardDescription>
            プライバシー重視の分散型メッセージングアプリ
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isConnected ? (
            <div className="space-y-4">
              <p className="text-center text-sm text-muted-foreground">
                始めるにはウォレットを接続してください
              </p>
              <div className="flex justify-center">
                <ConnectButton />
              </div>
            </div>
          ) : !isXmtpConnected ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/50 p-4">
                <p className="mb-2 text-sm font-medium text-foreground">
                  ウォレット接続完了 ✓
                </p>
                <p className="text-xs text-muted-foreground">
                  {address?.slice(0, 6)}...{address?.slice(-4)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Wallet: {connector?.name || "Unknown"}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-center text-sm text-muted-foreground">
                  XMTPメッセージングを有効化してください
                </p>
                <Button
                  onClick={handleInitializeXmtp}
                  disabled={isXmtpLoading}
                  className="w-full"
                >
                  {isXmtpLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-solid border-primary-foreground border-r-transparent" />
                      <span>初期化中...</span>
                    </div>
                  ) : (
                    "XMTPを有効化"
                  )}
                </Button>
                {isXmtpLoading && (
                  <div className="rounded-lg border border-border bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">
                      ⏳ 初回の初期化には時間がかかる場合があります
                    </p>
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3">
                  <p className="text-sm font-medium text-destructive">エラー</p>
                  <p className="mt-1 text-xs text-destructive/80">
                    {error.message}
                  </p>
                </div>
              )}
            </div>
          ) : null}

          <div className="pt-4 text-center">
            <p className="text-xs text-muted-foreground">
              メッセージは完全暗号化され、プライバシーが保護されます
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ClientHomePage;
