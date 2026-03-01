"use client";

import { generateBlockies } from "@/lib/blockies";
import { useEffect, useState } from "react";

interface Props {
  address: string;
  className?: string;
}

export function BlockiesImage({ address, className }: Props) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    if (address) setSrc(generateBlockies(address.toLowerCase()));
  }, [address]);

  if (!src) return null;

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={className ?? "h-full w-full"} />;
}
