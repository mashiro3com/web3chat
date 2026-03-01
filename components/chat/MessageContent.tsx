"use client";

import { LinkPreview } from "@/components/chat/LinkPreview";
import { VideoEmbed } from "@/components/chat/VideoEmbed";
import { detectUrls, detectVideoEmbed } from "@/lib/url-detect";

interface Props {
  text: string | undefined;
}

/**
 * メッセージテキストを表示し、URL を検出してリンク化する。
 * 最初の URL が動画なら VideoEmbed、それ以外なら LinkPreview を本文下に表示する。
 */
export function MessageContent({ text }: Props) {
  const safeText = text ?? "";
  const urls = detectUrls(safeText);
  const firstUrl = urls[0] ?? null;
  const videoEmbed = firstUrl ? detectVideoEmbed(firstUrl) : null;

  // テキストをURLとそれ以外のパーツに分割してリンク化
  const parts = safeText.split(/(https?:\/\/[^\s<>"]+)/g);

  return (
    <div className="min-w-0">
      <p className="whitespace-pre-wrap break-all text-[15px] leading-relaxed">
        {parts.map((part, i) => {
          if (/^https?:\/\//.test(part)) {
            return (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 opacity-90 hover:opacity-100 break-all"
                onClick={(e) => e.stopPropagation()}
              >
                {part}
              </a>
            );
          }
          return part;
        })}
      </p>

      {firstUrl && videoEmbed && (
        <div className="mt-2 w-64 sm:w-96">
          <VideoEmbed embedUrl={videoEmbed.embedUrl} />
        </div>
      )}

      {firstUrl && !videoEmbed && (
        <div className="mt-2 w-64 sm:w-96">
          <LinkPreview url={firstUrl} />
        </div>
      )}
    </div>
  );
}
