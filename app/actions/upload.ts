"use server";

import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: "https://s3.filebase.com",
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.FILEBASE_ACCESS_KEY!,
    secretAccessKey: process.env.FILEBASE_SECRET_KEY!,
  },
});

const BUCKET = process.env.FILEBASE_BUCKET_NAME!;

/** S3 URLからキーを抽出する。S3 URL以外はnullを返す */
function extractS3Key(url: string): string | null {
  // https://<bucket>.s3.filebase.com/<key>
  const s3Pattern = /\.s3\.filebase\.com\/(.+)$/;
  const match = url.match(s3Pattern);
  return match ? match[1] : null;
}

/**
 * アップロード後にFilebaseからIPFS CIDを取得してゲートウェイURLを返す。
 * CIDが取得できない場合はS3 URLを返す。
 */
async function getPublicUrl(key: string): Promise<string> {
  try {
    const head = await s3.send(
      new HeadObjectCommand({ Bucket: BUCKET, Key: key }),
    );
    const cid = head.Metadata?.cid;
    if (cid) return `https://ipfs.filebase.io/ipfs/${cid}`;
  } catch {
    // HeadObject失敗時はS3 URLにフォールバック
  }
  return `https://${BUCKET}.s3.filebase.com/${key}`;
}

/**
 * 古いアバターをFilebaseから削除する。
 * S3 URL以外（IPFS CID URLなど）は何もしない。
 */
export async function deleteAvatar(url: string): Promise<void> {
  if (!url) return;
  const key = extractS3Key(url);
  if (!key) return; // IPFS URLはS3から削除不可のためスキップ
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch {
    // 削除失敗は無視（既に消えているケース等）
  }
}

/**
 * チャット用画像をFilebase（IPFS-backed S3）にアップロードする。
 * @returns { cid, url } - IPFS CIDとゲートウェイURL
 */
/**
 * チャット用画像（暗号化済みバイナリ）をFilebaseにアップロードする。
 * クライアントが AES-GCM で暗号化したバイナリを受け取りそのまま保存する。
 * サーバーは暗号化鍵を知らない。
 * @returns { cid, url } - IPFS CIDとゲートウェイURL
 */
export async function uploadChatImage(
  formData: FormData,
): Promise<{ cid: string; url: string }> {
  const file = formData.get("file") as File | null;
  if (!file) throw new Error("No file provided");

  const maxSize = 25 * 1024 * 1024; // 25 MB（暗号化でわずかに増加）
  if (file.size > maxSize) throw new Error("File too large (max 25 MB)");

  const key = `chat/${Date.now()}-${Math.random().toString(36).slice(2)}.bin`;

  const arrayBuffer = await file.arrayBuffer();
  const body = Buffer.from(arrayBuffer);

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: "application/octet-stream",
    }),
  );

  const url = await getPublicUrl(key);

  let cid = key;
  try {
    const head = await s3.send(
      new HeadObjectCommand({ Bucket: BUCKET, Key: key }),
    );
    cid = head.Metadata?.cid ?? key;
  } catch {
    // CID取得失敗時はkeyをフォールバックに使用
  }

  return { cid, url };
}

/**
 * アバター画像をFilebase（IPFS-backed S3）にアップロードする。
 * IPFS CIDが取得できればゲートウェイURL、できなければS3 URLを返す。
 */
export async function uploadAvatar(formData: FormData): Promise<string> {
  const file = formData.get("file") as File | null;
  if (!file) throw new Error("No file provided");

  const maxSize = 5 * 1024 * 1024; // 5 MB
  if (file.size > maxSize) throw new Error("File too large (max 5 MB)");

  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Invalid file type. Allowed: JPEG, PNG, GIF, WebP");
  }

  const ext = file.name.split(".").pop() ?? "jpg";
  const key = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const arrayBuffer = await file.arrayBuffer();
  const body = Buffer.from(arrayBuffer);

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: file.type,
    }),
  );

  return getPublicUrl(key);
}
