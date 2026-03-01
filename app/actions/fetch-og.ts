"use server";

export interface OGData {
  title: string;
  description: string;
  image: string;
  url: string;
}

export async function fetchOg(url: string): Promise<OGData | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; Web3Chat/1.0; +https://mashiro3.com)",
      },
      next: { revalidate: 3600 },
    });

    clearTimeout(timer);

    if (!res.ok) return null;

    const html = await res.text();

    const getMeta = (property: string): string => {
      const match =
        html.match(
          new RegExp(
            `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']*)["']`,
            "i",
          ),
        ) ??
        html.match(
          new RegExp(
            `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${property}["']`,
            "i",
          ),
        );
      return match?.[1] ?? "";
    };

    const title =
      getMeta("og:title") ||
      (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
    const description = getMeta("og:description") || getMeta("description");
    const image = getMeta("og:image");
    const ogUrl = getMeta("og:url") || url;

    if (!title) return null;

    return { title, description, image, url: ogUrl };
  } catch {
    return null;
  }
}
