"use client";

// XMTP WASM（Rust）が console.log/info/warn を直接呼び出すため、
// アプリ起動時にフィルタリングして大量ログを抑制する
if (typeof window !== "undefined") {
  const isXmtpWasmLog = (args: unknown[]) => {
    const s = typeof args[0] === "string" ? args[0] : "";
    return (
      s.includes("xmtp_") ||
      s.includes("SES Removing") ||
      s.includes("bindings_wasm")
    );
  };
  const _log = console.log.bind(console);
  const _info = console.info.bind(console);
  const _warn = console.warn.bind(console);
  console.log = (...a) => { if (!isXmtpWasmLog(a)) _log(...a); };
  console.info = (...a) => { if (!isXmtpWasmLog(a)) _info(...a); };
  // WARN は XMTP 内部の "already processed" / "stream closed" だけ抑制
  console.warn = (...a) => { if (!isXmtpWasmLog(a)) _warn(...a); };
}

import {
  RainbowKitProvider,
  darkTheme,
  lightTheme,
} from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import * as React from "react";
import { WagmiProvider } from "wagmi";
import { config } from "./wagmi";

import "@rainbow-me/rainbowkit/styles.css";
import { ThemeProvider } from "next-themes";
import { CallProvider } from "@/components/call/CallProvider";
import { PushProvider } from "@/components/push/PushProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
    },
  },
});

const ACCENT = "#7b3fe4";

/**
 * ThemeProvider の内側でレンダリングされるため useTheme が使える。
 * resolvedTheme で "dark" / "light" を読んで RainbowKit テーマを切り替える。
 */
function ThemedRainbowKit({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const rainbowTheme =
    resolvedTheme === "light"
      ? lightTheme({ accentColor: ACCENT, accentColorForeground: "white", borderRadius: "medium" })
      : darkTheme({ accentColor: ACCENT, accentColorForeground: "white", borderRadius: "medium" });

  return (
    <RainbowKitProvider theme={rainbowTheme}>
      {children}
    </RainbowKitProvider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <ThemedRainbowKit>
            <CallProvider>
              <PushProvider>
                {children}
              </PushProvider>
            </CallProvider>
          </ThemedRainbowKit>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}
