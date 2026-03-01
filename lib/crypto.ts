/**
 * AES-GCM 256-bit 暗号化/復号ヘルパー（Web Crypto API）
 * クライアントサイド専用 - サーバーは鍵を知らない
 */

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const result = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    result[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return result;
}

export interface EncryptedData {
  data: ArrayBuffer;
  key: string; // hex 256-bit
  iv: string;  // hex 96-bit
}

/** ArrayBuffer を AES-GCM で暗号化する */
export async function encryptBuffer(buffer: ArrayBuffer): Promise<EncryptedData> {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );

  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBytes.buffer as ArrayBuffer },
    cryptoKey,
    buffer,
  );

  return { data, key: toHex(keyBytes), iv: toHex(ivBytes) };
}

/** AES-GCM で復号して ArrayBuffer を返す */
export async function decryptBuffer(
  encrypted: ArrayBuffer,
  keyHex: string,
  ivHex: string,
): Promise<ArrayBuffer> {
  const keyBytes = fromHex(keyHex);
  const ivBytes = fromHex(ivHex);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );

  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: ivBytes.buffer as ArrayBuffer },
    cryptoKey,
    encrypted,
  );
}
