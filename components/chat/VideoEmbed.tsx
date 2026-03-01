"use client";

interface Props {
  embedUrl: string;
}

/** 16:9 レスポンシブ iframe で動画を埋め込み表示する */
export function VideoEmbed({ embedUrl }: Props) {
  return (
    <div className="relative w-full pt-[56.25%]">
      <iframe
        src={embedUrl}
        className="absolute inset-0 w-full h-full rounded-lg"
        allowFullScreen
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        loading="lazy"
      />
    </div>
  );
}
