# PLAN.md — プロジェクト全体状況

最終更新: 2026-03-02

---

## 実装済み機能

| 機能 | ファイル |
| ---- | -------- |
| Wagmi + RainbowKit ウォレット接続 | `lib/providers.tsx` |
| XMTP v3 メッセージング（テキスト・画像） | `hooks/useXmtpClient.ts`, `hooks/useMessages.ts` |
| ProfileManager.sol (Polygon Amoy testnet) | `contracts/`, `lib/contracts.ts` |
| コントラクト プロフィール読み書き | `hooks/useProfile.ts` |
| ENS 名前解決・アバター取得 | `lib/ens.ts`, `hooks/useDisplayName.ts` |
| Unstoppable Domains 名前解決（/reverse/ 対応） | `app/actions/resolve-ud.ts` |
| Blockies アバターフォールバック | `lib/blockies.ts`, `components/BlockiesImage.tsx` |
| アバター表示優先順位: コントラクト > ENS > Blockies | 各ページ |
| 表示名優先順位: コントラクト > ENS > UD > 短縮アドレス | 各ページ |
| アバター 400×400 WebP 変換 & アップロード | `app/settings/ClientSettingsPage.tsx`, `app/actions/upload.ts` |
| アバター削除（Filebase ロールバック対応） | `app/actions/upload.ts` |
| チャット画像 AES-GCM 暗号化 & Filebase IPFS アップロード | `hooks/useMessages.ts`, `app/actions/upload.ts` |
| チャット画像タップでモーダル表示 | `components/chat/ChatImage.tsx` |
| 動画埋め込み（YouTube / Niconico / ましろ㌠メディア） | `lib/url-detect.ts`, `components/chat/VideoEmbed.tsx` |
| OG カード表示 | `app/actions/fetch-og.ts`, `components/chat/LinkPreview.tsx` |
| URL 検出・インライン表示 | `components/chat/MessageContent.tsx` |
| WebRTC 音声・ビデオ通話 | `components/call/`, `store/call.ts`, `lib/call-signal.ts` |
| Cloudflare TURN サーバー | `app/actions/ice-servers.ts` |
| ブロック機能 (XMTP Consent API) | `hooks/useConsent.ts` |
| ブロックリスト管理 | `app/settings/blocked/ClientBlockedPage.tsx` |
| Web Push 通知 (VAPID) | `app/actions/push.ts`, `components/push/PushProvider.tsx` |
| PWA セットアップ（manifest, apple-web-app） | `app/manifest.ts`, `app/layout.tsx` |
| ログイン画面アイコン表示 | `app/ClientHomePage.tsx` |
| ダーク/ライト/システム テーマ切替 | `app/settings/ClientSettingsPage.tsx` |
| 着信音選択・プレビュー | `lib/call-sounds.ts`, `app/settings/ClientSettingsPage.tsx` |
| 会話一覧の無限スクロール | `hooks/useConversations.ts` |
| page.tsx サーバーコンポーネント化 | 全 `page.tsx` |
| クライアントロジック分離 | `Client*Page.tsx` |
| metadata タイトル設定（SSR） | 全 `page.tsx` |
| コントラクト失敗時 Filebase ロールバック | `app/settings/ClientSettingsPage.tsx` |
| プロフィール初回ロード時のみ初期化（再フェッチで上書きしない） | `app/settings/ClientSettingsPage.tsx` |
| Optimistic Update（保存後即時反映） | `hooks/useProfile.ts` |
| チャット画像モーダル ボーダーなし・高さ 90dvh 上限 | `components/chat/ChatImage.tsx` |

---

## 未実装・本番化タスク

### 🔴 必須（デプロイ前に完了すること）

#### ~~1. ProfileManager を Polygon mainnet にデプロイ~~ ✅ 完了

- デプロイ済みアドレス: `0x46af06650274e446d623c424209ae0a282621f55`
- チェーン: Polygon mainnet (chainId: 137)
- `.env` 更新済み (`NEXT_PUBLIC_PROFILE_CONTRACT_ADDRESS_POLYGON`, `NEXT_PUBLIC_PROFILE_CONTRACT_CHAIN_ID=137`)

#### ~~2. gas fee の確認・調整~~ ✅ 完了

`maxPriorityFeePerGas: parseGwei("30"), maxFeePerGas: parseGwei("300")` に更新済み。
デプロイ時の実測値 144 gwei に対して余裕を持たせた設定。

#### 3. Vercel 環境変数の設定

実際のコードで使われている変数名（PLAN.md 旧版と一部異なる）:

```bash
# Filebase
FILEBASE_ACCESS_KEY
FILEBASE_SECRET_KEY
FILEBASE_BUCKET_NAME

# Web Push (VAPID)
NEXT_PUBLIC_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT          # ← 本番 URL または mailto: に要更新

# Cloudflare TURN
CLOUDFLARE_TURN_KEY_ID
CLOUDFLARE_TURN_API_TOKEN

# Contract
NEXT_PUBLIC_PROFILE_CONTRACT_ADDRESS_POLYGON
NEXT_PUBLIC_PROFILE_CONTRACT_CHAIN_ID=137

# Unstoppable Domains
UD_API_KEY

# XMTP
NEXT_PUBLIC_XMTP_ENV=production
```

#### 4. VAPID_SUBJECT を本番 URL に更新

`app/actions/push.ts` の `webpush.setVapidDetails()` に渡す `VAPID_SUBJECT` がローカル URL のままだと Web Push が失敗する。

```
VAPID_SUBJECT=https://your-app.vercel.app
# または
VAPID_SUBJECT=mailto:your@email.com
```

---

### 🟡 推奨（品質・安全性）

#### 5. ENS 解決の RPC を有料プランに変更

`lib/ens.ts` が `https://eth.llamarpc.com`（無料・共有）を使用。
本番でアクセスが増えるとレート制限に引っかかる。

```ts
// Alchemy / Infura / Ankr の有料 RPC に変更
transport: http(process.env.NEXT_PUBLIC_ETH_RPC_URL)
```

#### 6. Content Security Policy (CSP) の設定

YouTube・Niconico の iframe、IPFS ゲートウェイ画像を許可する CSP ヘッダーが未設定。
`next.config.ts` の `headers()` で設定が必要。

```ts
{
  key: "Content-Security-Policy",
  value: [
    "frame-src 'self' https://www.youtube.com https://embed.nicovideo.jp https://media.mashiro3.com;",
    "img-src 'self' data: blob: https://ipfs.filebase.io https://*.s3.filebase.com https://metadata.ens.domains;",
  ].join(" "),
}
```

#### 7. `themeColor` を `viewport` export に移動

`app/layout.tsx` の `metadata` に `themeColor` があるため、ビルド時に Next.js 警告が出る。

```ts
// app/layout.tsx
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};
```

#### 8. Server Action のレート制限

`fetch-og.ts` や `resolve-ud.ts` は外部 API を叩くため、悪用時に API コストが増加する。
`next: { revalidate: 3600 }` は設定済みだが、IP ベースの制限も検討。

---

### 🟢 あれば良い（将来的な改善）

#### 9. OGP メタタグ（og:image）の追加

`layout.tsx` の `metadata` に `og:image` がなく、SNS シェア時に画像が出ない。

#### 10. エラーバウンダリ

XMTP 初期化失敗やネットワークエラーで画面が壊れた際の fallback UI がない。
`app/error.tsx` を追加する。

#### 11. Service Worker オフライン対応

`public/sw.js` は Web Push 受信のみ。PWA としてオフライン時の fallback ページを返す実装があると体験が向上する。

---

## アーキテクチャ概要

```
app/
  page.tsx                    # Server Component（metadata のみ）
  ClientHomePage.tsx          # Client: ログイン・XMTP 初期化
  chats/
    page.tsx                  # Server Component
    ClientChatsPage.tsx       # Client: 会話一覧
  chat/[address]/
    page.tsx                  # Server Component
    ClientChatPage.tsx        # Client: チャット画面
  settings/
    page.tsx                  # Server Component
    ClientSettingsPage.tsx    # Client: プロフィール・テーマ・通知設定
    blocked/
      page.tsx                # Server Component
      ClientBlockedPage.tsx   # Client: ブロックリスト
  actions/
    upload.ts                 # Filebase S3 アップロード・削除
    push.ts                   # Web Push 送信 (VAPID)
    ice-servers.ts            # Cloudflare TURN 資格情報取得
    fetch-og.ts               # OG メタデータ取得
    resolve-ud.ts             # Unstoppable Domains 名前解決

components/
  call/                       # WebRTC 通話 UI
  chat/                       # ChatImage, VideoEmbed, LinkPreview, MessageContent
  push/                       # Web Push Provider
  BlockiesImage.tsx           # Blockies アバター生成
  ui/                         # shadcn/ui コンポーネント

hooks/
  useXmtpClient.ts            # XMTP クライアント初期化
  useConversations.ts         # 会話一覧・無限スクロール
  useMessages.ts              # メッセージ送受信・画像
  useProfile.ts               # コントラクト プロフィール読み書き
  useDisplayName.ts           # ENS + UD 名前解決 (React Query)
  useConsent.ts               # XMTP ブロック/解除

lib/
  ens.ts                      # ENS 解決 (viem)
  blockies.ts                 # Blockies アルゴリズム (Canvas API)
  contracts.ts                # コントラクトアドレス・ABI
  call-signal.ts              # WebRTC シグナリング形式
  push-signal.ts              # Web Push 購読交換形式
  url-detect.ts               # URL・動画 URL 検出

store/
  xmtp.ts                     # Zustand: XMTP クライアント状態
  call.ts                     # Zustand: 通話状態

contracts/
  ProfileManager.sol          # プロフィール管理コントラクト
```

---

## 優先度まとめ

| 優先度 | タスク |
| ------ | ------ |
| 🔴 今すぐ | mainnet デプロイ、Vercel 環境変数、VAPID_SUBJECT 更新、gas fee 確認 |
| 🟡 デプロイ後すぐ | ETH RPC 有料化、CSP 設定、themeColor 修正 |
| 🟢 余裕があれば | OGP、エラーバウンダリ、SW オフライン対応 |
