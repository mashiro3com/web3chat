"use client";

import { fetchOg } from "@/app/actions/fetch-og";
import { useQuery } from "@tanstack/react-query";

interface Props {
  url: string;
}

/** URLからOGカードを取得して表示する */
export function LinkPreview({ url }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ["og", url],
    queryFn: () => fetchOg(url),
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="h-20 w-full animate-pulse rounded-xl bg-muted" />
    );
  }

  if (!data) return null;

  const domain = (() => {
    try { return new URL(data.url).hostname; } catch { return ""; }
  })();

  return (
    <a
      href={data.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-full overflow-hidden rounded-xl border border-border bg-card transition-colors hover:bg-muted/50"
    >
      {data.image && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={data.image}
          alt=""
          className="h-20 w-20 shrink-0 object-cover"
          loading="lazy"
        />
      )}
      <div className="flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2">
        <p className="truncate text-xs font-semibold text-foreground">
          {data.title}
        </p>
        {data.description && (
          <p className="line-clamp-2 text-[11px] text-muted-foreground">
            {data.description}
          </p>
        )}
        <p className="truncate text-[10px] text-muted-foreground/70">{domain}</p>
      </div>
    </a>
  );
}
