export type VideoPlatform = "youtube" | "niconico" | "mashiro3";

export interface VideoEmbed {
  platform: VideoPlatform;
  embedUrl: string;
}

const URL_REGEX = /https?:\/\/[^\s<>"]+/g;

/** テキスト中のURLを全て抽出する */
export function detectUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

/** URLが動画埋め込み対象かを判定し、埋め込みURLを返す */
export function detectVideoEmbed(url: string): VideoEmbed | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    // YouTube: youtube.com/watch?v=ID or youtu.be/ID
    if (host === "youtube.com" || host === "youtu.be") {
      let videoId: string | null = null;
      if (host === "youtu.be") {
        videoId = parsed.pathname.slice(1);
      } else {
        videoId = parsed.searchParams.get("v");
      }
      if (videoId) {
        return {
          platform: "youtube",
          embedUrl: `https://www.youtube.com/embed/${videoId}`,
        };
      }
    }

    // Niconico: nicovideo.jp/watch/smXXXXX
    if (host === "nicovideo.jp") {
      const match = parsed.pathname.match(/^\/watch\/(sm\d+|nm\d+|\d+)/);
      if (match) {
        return {
          platform: "niconico",
          embedUrl: `https://embed.nicovideo.jp/watch/${match[1]}`,
        };
      }
    }

    // ましろ㌠メディア: media.mashiro3.com/watch/{uuid}
    if (host === "media.mashiro3.com") {
      const match = parsed.pathname.match(/^\/watch\/([0-9a-f-]+)$/i);
      if (match) {
        return {
          platform: "mashiro3",
          embedUrl: `https://media.mashiro3.com/embed/${match[1]}`,
        };
      }
    }
  } catch {
    // 無効なURL
  }
  return null;
}
