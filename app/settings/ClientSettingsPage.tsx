"use client";

import { deleteAvatar, uploadAvatar } from "@/app/actions/upload";
import { BlockiesImage } from "@/components/BlockiesImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useDisplayName } from "@/hooks/useDisplayName";
import { useProfile, useUpdateProfile } from "@/hooks/useProfile";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import {
  DEFAULT_RINGTONE,
  RINGTONES,
  type RingtoneFilename,
  getSavedRingtone,
  saveRingtone,
} from "@/lib/call-sounds";
import { PROFILE_CONTRACT_CHAIN_ID } from "@/lib/contracts";
import { getPushEnabled, setPushEnabled } from "@/lib/push-signal";
import { cn } from "@/lib/utils";
import { shortenAddress } from "@/lib/utils-address";
import { useXMTPStore } from "@/store/xmtp";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  IoArrowBackOutline,
  IoBanOutline,
  IoChevronForwardOutline,
  IoCreateOutline,
  IoDesktopOutline,
  IoMoonOutline,
  IoMusicalNotesOutline,
  IoNotificationsOutline,
  IoPlayOutline,
  IoSunnyOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { toast } from "sonner";
import { useAccount, useChainId, useDisconnect, useSwitchChain } from "wagmi";

const THEMES = [
  { value: "light", label: "ライト", Icon: IoSunnyOutline },
  { value: "dark", label: "ダーク", Icon: IoMoonOutline },
  { value: "system", label: "システム", Icon: IoDesktopOutline },
] as const;

function cropAndConvertToWebP(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - size) / 2;
      const sy = (img.naturalHeight - size) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 400;
      canvas
        .getContext("2d")!
        .drawImage(img, sx, sy, size, size, 0, 0, 400, 400);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("toBlob failed"));
            return;
          }
          resolve(new File([blob], "avatar.webp", { type: "image/webp" }));
        },
        "image/webp",
        0.9,
      );
    };
    img.onerror = reject;
    img.src = url;
  });
}

const ClientSettingsPage = () => {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { isConnected: isXmtpConnected } = useXmtpClient();
  const { reset: resetXmtp } = useXMTPStore();
  const isWrongChain = chainId !== PROFILE_CONTRACT_CHAIN_ID;
  const { theme, setTheme } = useTheme();

  const { data: profile } = useProfile(address);
  const updateProfile = useUpdateProfile();
  const { data: ensData } = useDisplayName(address);

  // 相手への表示名（コントラクト > ENS > UD > 短縮アドレス）
  const displayedName =
    profile?.displayName ||
    ensData?.name ||
    ensData?.udName ||
    (address ? shortenAddress(address as `0x${string}`) : "");

  // ドメイン（ENS or UD）
  const domainName = ensData?.name || ensData?.udName || null;

  const [displayName, setDisplayName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarDeleted, setAvatarDeleted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // profile からの初期化は1回だけ（保存後の再フェッチで入力が上書きされるのを防ぐ）
  const profileInitialized = useRef(false);

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission>("default");
  const [pushEnabled, setPushEnabledState] = useState(true);

  const [ringtone, setRingtone] = useState<RingtoneFilename>(DEFAULT_RINGTONE);
  useEffect(() => {
    setRingtone(getSavedRingtone());
  }, []);

  const handleRingtoneChange = (filename: RingtoneFilename) => {
    setRingtone(filename);
    saveRingtone(filename);
  };

  const previewRingtone = (filename: RingtoneFilename) => {
    const audio = new Audio(`/sounds/ring/${filename}`);
    audio.play().catch(() => {});
    setTimeout(() => audio.pause(), 3000);
  };

  useEffect(() => {
    if (profileInitialized.current) return;
    if (profile === undefined) return; // まだロード中
    profileInitialized.current = true;
    setDisplayName(profile?.displayName ?? "");
    setAvatarPreview(profile?.avatarUrl ?? null);
  }, [profile]);

  useEffect(() => {
    if (!isConnected || !isXmtpConnected) {
      router.push("/");
    }
  }, [isConnected, isXmtpConnected, router]);

  useEffect(() => {
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
    setPushEnabledState(getPushEnabled());
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    cropAndConvertToWebP(file).then((converted) => {
      setAvatarFile(converted);
      setAvatarPreview(URL.createObjectURL(converted));
      setAvatarDeleted(false);
    });
  };

  const handleAvatarDelete = () => {
    setAvatarPreview(null);
    setAvatarFile(null);
    setAvatarDeleted(true);
  };

  // ── 保存 ────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaveError(null);
    setSaveSuccess(false);
    setUploading(true);

    // 新規アップロードした URL（コントラクト失敗時のロールバック用）
    let uploadedUrl: string | null = null;

    try {
      let avatarUrl = profile?.avatarUrl ?? "";

      if (avatarFile) {
        // 先に新画像をアップロード（旧画像はまだ削除しない）
        const fd = new FormData();
        fd.append("file", avatarFile);
        uploadedUrl = await uploadAvatar(fd);
        avatarUrl = uploadedUrl;
      } else if (avatarDeleted) {
        avatarUrl = "";
      }

      // コントラクト書き込み
      await updateProfile.mutateAsync({ displayName, avatarUrl });

      // 成功後に旧画像を削除（画像変更・削除があった場合のみ）
      if ((avatarFile || avatarDeleted) && profile?.avatarUrl) {
        await deleteAvatar(profile.avatarUrl).catch(() => {});
      }

      setSaveSuccess(true);
      setAvatarFile(null);
      setAvatarDeleted(false);
      toast.success("プロフィールを保存しました");
    } catch (err) {
      // コントラクト失敗時: 新規アップロード済み画像を削除してロールバック
      if (uploadedUrl) {
        await deleteAvatar(uploadedUrl).catch(() => {});
      }
      const msg = err instanceof Error ? err.message : "保存に失敗しました";
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleEnableNotifications = async () => {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === "granted") {
      toast.success("通知を有効にしました");
    } else if (perm === "denied") {
      toast.error(
        "通知がブロックされています。ブラウザの設定から許可してください。",
      );
    }
  };

  const handleLogout = () => {
    resetXmtp();
    disconnect();
    router.push("/");
  };

  if (!isConnected || !isXmtpConnected) {
    return null;
  }

  const isLoading = uploading || updateProfile.isPending;

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-16 items-center gap-4 px-4">
          <Link href="/chats">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
            >
              <IoArrowBackOutline className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-foreground">設定</h1>
        </div>
      </header>

      <div className="mx-auto max-w-2xl p-4">
        <div className="space-y-6">
          {isWrongChain && (
            <div className="flex items-center justify-between rounded-lg border border-yellow-500/50 bg-yellow-500/10 px-4 py-3">
              <p className="text-sm text-yellow-600 dark:text-yellow-400">
                プロフィール保存には Polygon への切替が必要です
              </p>
              <Button
                size="sm"
                variant="outline"
                className="ml-3 shrink-0 border-yellow-500/50 text-yellow-600 hover:bg-yellow-500/20 dark:text-yellow-400"
                disabled={isSwitching}
                onClick={() =>
                  switchChain({ chainId: PROFILE_CONTRACT_CHAIN_ID })
                }
              >
                {isSwitching ? "切替中..." : "切り替える"}
              </Button>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>プロフィール</CardTitle>
              <CardDescription>
                表示名とアバターをブロックチェーンに保存します
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={avatarPreview ?? undefined} />
                    <AvatarFallback className="overflow-hidden p-0">
                      {address && <BlockiesImage address={address} />}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-muted hover:bg-muted/80"
                    title="画像を変更"
                  >
                    <IoCreateOutline className="h-3 w-3 text-foreground" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </div>
                <div>
                  <p className="font-medium text-foreground">{displayedName}</p>
                  <p className="text-sm text-muted-foreground">相手への表示</p>
                  {avatarFile && (
                    <p className="mt-1 text-xs text-primary">
                      新しい画像を選択済み
                    </p>
                  )}
                  {avatarPreview && (
                    <button
                      onClick={handleAvatarDelete}
                      className="mt-1 flex items-center gap-1 text-xs text-destructive hover:text-destructive/80 transition-colors"
                    >
                      <IoTrashOutline className="h-3 w-3" />
                      画像を削除
                    </button>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="displayName">表示名</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="あなたの名前（最大64文字）"
                  maxLength={64}
                />
              </div>

              {saveError && (
                <p className="text-sm text-destructive">{saveError}</p>
              )}
              {saveSuccess && (
                <p className="text-sm text-green-600 dark:text-green-400">
                  プロフィールを保存しました
                </p>
              )}

              <Button
                onClick={handleSave}
                disabled={isLoading}
                className="w-full"
              >
                {isLoading ? "保存中..." : "プロフィールを保存"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>基本情報</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">
                  ウォレットアドレス
                </p>
                <p className="font-mono text-xs break-all text-foreground select-all">
                  {address}
                </p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">ドメイン</p>
                <p className="text-sm text-foreground">
                  {domainName ?? (
                    <span className="text-muted-foreground">なし</span>
                  )}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>テーマ</CardTitle>
              <CardDescription>アプリの外観を変更します</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                {THEMES.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    onClick={() => setTheme(value)}
                    className={cn(
                      "flex flex-1 flex-col items-center gap-2 rounded-lg border p-3 transition-colors",
                      theme === value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs">{label}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>着信音</CardTitle>
              <CardDescription>着信時の通知音を選択します</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                {RINGTONES.map(({ filename, label }) => (
                  <button
                    key={filename}
                    onClick={() => handleRingtoneChange(filename)}
                    className={cn(
                      "flex flex-1 flex-col items-center gap-2 rounded-lg border p-3 transition-colors",
                      ringtone === filename
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <IoMusicalNotesOutline className="h-5 w-5" />
                    <span className="text-xs">{label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => previewRingtone(ringtone)}
                className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <IoPlayOutline className="h-4 w-4" />
                プレビュー再生（3秒）
              </button>
            </CardContent>
          </Card>

          <Link href="/settings/blocked" className="block">
            <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-3">
                <IoBanOutline className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    ブロックしたユーザー
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ブロックリストの管理
                  </p>
                </div>
              </div>
              <IoChevronForwardOutline className="h-4 w-4 text-muted-foreground" />
            </div>
          </Link>

          <Card>
            <CardHeader>
              <CardTitle>プッシュ通知</CardTitle>
              <CardDescription>
                ブラウザを閉じていても新着メッセージの通知を受け取ります
              </CardDescription>
            </CardHeader>
            <CardContent>
              {notificationPermission === "granted" ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <IoNotificationsOutline className="h-4 w-4 text-muted-foreground" />
                    通知を受け取る
                  </div>
                  <Switch
                    checked={pushEnabled}
                    onCheckedChange={(checked) => {
                      setPushEnabledState(checked);
                      setPushEnabled(checked);
                    }}
                  />
                </div>
              ) : notificationPermission === "denied" ? (
                <p className="text-sm text-destructive">
                  通知がブロックされています。ブラウザのサイト設定から通知を許可してください。
                </p>
              ) : (
                <Button
                  variant="outline"
                  onClick={handleEnableNotifications}
                  className="w-full"
                >
                  <IoNotificationsOutline className="mr-2 h-4 w-4" />
                  通知を有効にする
                </Button>
              )}
            </CardContent>
          </Card>

          <Button
            variant="destructive"
            className="w-full"
            onClick={handleLogout}
          >
            ログアウト
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ClientSettingsPage;
