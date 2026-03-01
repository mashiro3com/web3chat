"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { decryptBuffer } from "@/lib/crypto";
import { base64ToBuffer } from "@/lib/image-compress";
import { ImageMessage } from "@/lib/xmtp-image";
import { useEffect, useState } from "react";

interface Props {
  message: ImageMessage;
  className?: string;
}

/**
 * チャット画像を表示するコンポーネント。
 * - encoding:"direct"  → Base64 をデコードしてそのまま表示
 * - encoding:"remote"  → IPFS から暗号化バイナリを取得して AES-GCM 復号後に表示
 * クリックするとフルサイズモーダルを表示する。
 */
export function ChatImage({ message, className }: Props) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let revoked = false;
    let created: string | null = null;

    (async () => {
      try {
        let buffer: ArrayBuffer;

        if (message.encoding === "direct") {
          buffer = base64ToBuffer(message.data);
        } else {
          const res = await fetch(message.url);
          if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
          const encrypted = await res.arrayBuffer();
          buffer = await decryptBuffer(encrypted, message.encKey, message.iv);
        }

        const blob = new Blob([buffer], { type: message.mimeType });
        created = URL.createObjectURL(blob);
        if (!revoked) setObjectUrl(created);
      } catch (e) {
        console.error("[ChatImage] failed", e);
        if (!revoked) setError(true);
      }
    })();

    return () => {
      revoked = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [message]);

  if (error) {
    return (
      <div className="flex h-24 w-40 items-center justify-center rounded-2xl bg-zinc-700 text-xs text-zinc-400">
        画像を読み込めません
      </div>
    );
  }

  if (!objectUrl) {
    return <div className="h-24 w-40 animate-pulse rounded-2xl bg-zinc-700" />;
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={objectUrl}
        alt="image"
        className={
          className ??
          "max-h-64 rounded-2xl object-cover cursor-pointer hover:opacity-90 transition-opacity"
        }
        loading="lazy"
        onClick={() => setOpen(true)}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl p-0 shadow-none max-h-[90dvh] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={objectUrl}
            alt="image"
            className="h-full w-full object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
