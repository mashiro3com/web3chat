/**
 * チャット内画像メッセージの形式定義とヘルパー。
 * XMTP のテキストメッセージとして JSON 文字列を送受信する。
 *
 * encoding: "direct"  → 800KB以下。画像を WebP 圧縮して Base64 にし XMTP で直送。
 * encoding: "remote"  → 800KB超。AES-GCM 暗号化して Filebase にアップ、鍵は XMTP 内に収める。
 */

export interface DirectImageMessage {
  type: "image";
  encoding: "direct";
  data: string;      // base64 encoded WebP/JPEG binary
  mimeType: string;
}

export interface RemoteImageMessage {
  type: "image";
  encoding: "remote";
  url: string;       // IPFS ゲートウェイ URL（暗号化済みバイナリ）
  cid: string;       // IPFS CID
  mimeType: string;
  encKey: string;    // AES-GCM 鍵（hex 256-bit）
  iv: string;        // AES-GCM IV（hex 96-bit）
}

export type ImageMessage = DirectImageMessage | RemoteImageMessage;

const IMAGE_MESSAGE_PREFIX = '{"type":"image"';

/** テキストが画像メッセージかどうか判定する */
export function isImageMessage(content: unknown): content is string {
  if (typeof content !== "string") return false;
  if (!content.startsWith(IMAGE_MESSAGE_PREFIX)) return false;
  try {
    const parsed = JSON.parse(content);
    return (
      parsed.type === "image" &&
      (typeof parsed.data === "string" || typeof parsed.encKey === "string" || typeof parsed.url === "string")
    );
  } catch {
    return false;
  }
}

/**
 * 画像メッセージをパースする。
 * 旧フォーマット（encodingフィールドなし）は "remote" として扱う。
 */
export function parseImageMessage(content: string): ImageMessage | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed.type !== "image") return null;

    // direct エンコード
    if (parsed.encoding === "direct" && parsed.data && parsed.mimeType) {
      return {
        type: "image",
        encoding: "direct",
        data: parsed.data,
        mimeType: parsed.mimeType,
      } satisfies DirectImageMessage;
    }

    // remote エンコード（新旧両フォーマット）
    if (parsed.url && parsed.encKey && parsed.iv && parsed.mimeType) {
      return {
        type: "image",
        encoding: "remote",
        url: parsed.url,
        cid: parsed.cid ?? "",
        mimeType: parsed.mimeType,
        encKey: parsed.encKey,
        iv: parsed.iv,
      } satisfies RemoteImageMessage;
    }

    return null;
  } catch {
    return null;
  }
}

/** Direct 画像メッセージ（Base64 直送）用 JSON 文字列を生成する */
export function buildDirectImageMessage(
  data: string,
  mimeType: string,
): string {
  return JSON.stringify({
    type: "image",
    encoding: "direct",
    data,
    mimeType,
  } satisfies DirectImageMessage);
}

/** Remote 画像メッセージ（Filebase + AES）用 JSON 文字列を生成する */
export function buildRemoteImageMessage(
  cid: string,
  url: string,
  mimeType: string,
  encKey: string,
  iv: string,
): string {
  return JSON.stringify({
    type: "image",
    encoding: "remote",
    url,
    cid,
    mimeType,
    encKey,
    iv,
  } satisfies RemoteImageMessage);
}
