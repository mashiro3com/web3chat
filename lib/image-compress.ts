/**
 * 画像をWebPに変換・圧縮するユーティリティ（Canvas API）
 * 直接XMTP送信の閾値: 800KB（base64後 ~1.07MB、XMTP上限に余裕を持たせる）
 */

export const DIRECT_SEND_THRESHOLD = 800 * 1024; // 800KB

/**
 * File を WebP Blob に変換・圧縮する。
 * ブラウザが WebP 未対応の場合は JPEG にフォールバック。
 */
export async function compressToWebP(
  file: File,
  quality = 0.85,
): Promise<{ blob: Blob; mimeType: string }> {
  const bitmap = await createImageBitmap(file);

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context not available");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  // WebP で変換を試みる
  const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
  if (webpBlob) return { blob: webpBlob, mimeType: "image/webp" };

  // フォールバック: JPEG
  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
  if (jpegBlob) return { blob: jpegBlob, mimeType: "image/jpeg" };

  // 最終フォールバック: 元のまま
  return { blob: file, mimeType: file.type };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** ArrayBuffer を base64 文字列に変換（チャンク処理でスタックオーバーフロー回避）*/
export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** base64 文字列を ArrayBuffer に変換 */
export function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
