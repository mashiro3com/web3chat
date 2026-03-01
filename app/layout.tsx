import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/lib/providers";
import { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const lineSeedJP = localFont({
  src: [
    {
      path: "./fonts/LINESeedJP_OTF_Th.woff2",
      weight: "100",
      style: "normal",
    },

    {
      path: "./fonts/LINESeedJP_OTF_Rg.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/LINESeedJP_OTF_Bd.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/LINESeedJP_OTF_Eb.woff2",
      weight: "800",
      style: "normal",
    },
  ],
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export const metadata: Metadata = {
  title: {
    template: "%s / Web3Chat",
    default: "Web3Chat",
  },
  description:
    "Web3Chatは、XMTPを活用したプライバシー重視の分散型メッセージングアプリです。ユーザーは自分のウォレットを使って安全にコミュニケーションでき、テキストや画像の送受信が可能です。Web3Chatは、ユーザーフレンドリーなインターフェースと強力な暗号化機能を提供し、分散型コミュニケーションの新しいスタンダードを目指しています。",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Web3Chat",
    statusBarStyle: "black-translucent",
  },
  icons: {
    apple: "/web3chaticon.png",
  },
};

const RootLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <html lang="ja" suppressHydrationWarning className={lineSeedJP.className}>
      <body className="antialiased">
        <Providers>
          {children}
          <Toaster position="top-right" />
        </Providers>
      </body>
    </html>
  );
};

export default RootLayout;
