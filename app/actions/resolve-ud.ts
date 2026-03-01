"use server";

const BASE = "https://api.unstoppabledomains.com/resolve";

/**
 * ウォレットアドレスから Unstoppable Domains のドメイン名を解決する。
 * - まず /reverse/ でプライマリドメインを取得（.brave 等 Polygon ドメイン対応）
 * - 取得できなければ /owners/ で所有ドメイン一覧の先頭を使用
 * サーバーサイドのみで実行し、UD_API_KEY を秘匿する。
 */
export async function resolveUdName(address: string): Promise<string | null> {
  const apiKey = process.env.UD_API_KEY;
  if (!apiKey) return null;

  const headers = { Authorization: `Bearer ${apiKey}` };
  const addr = address.toLowerCase();

  try {
    // プライマリ（リバース）ドメイン取得 — Polygon 系 TLD (.brave 等) もここで返る
    const revRes = await fetch(`${BASE}/reverse/${addr}`, {
      headers,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (revRes.ok) {
      const json = await revRes.json();
      const domain = json?.meta?.domain as string | undefined;
      if (domain) return domain;
    }

    // フォールバック: 所有ドメイン一覧の先頭
    const ownRes = await fetch(`${BASE}/owners/${addr}/domains`, {
      headers,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!ownRes.ok) return null;

    const json = await ownRes.json();
    return (json?.data?.[0]?.attributes?.meta?.domain as string) ?? null;
  } catch {
    return null;
  }
}
