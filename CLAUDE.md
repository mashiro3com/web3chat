# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A privacy-focused, decentralized Web3 chat application built on:
- **Identity**: Web3 domains (Unstoppable Domains / ENS) with fallback to on-chain profiles
- **Messaging**: XMTP v3 (end-to-end encrypted)
- **Storage**: Filebase (S3-compatible IPFS bridge) for media files
- **Profile Management**: Solidity smart contracts on L2 (Polygon or Base)

**Privacy Philosophy**: NO read receipts, NO typing indicators. Metadata tracking is intentionally excluded to preserve user privacy and mental well-being.

## Development Commands

```bash
# Development server
bun dev

# Build for production
bun run build

# Start production server
bun start

# Lint
bun run lint

# Add shadcn/ui components
npx shadcn@latest add <component-name>
```

## Tech Stack

- **Framework**: Next.js 16+ (App Router)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 + shadcn/ui (new-york style)
- **Package Manager**: bun
- **UI Components**: shadcn/ui with lucide-react icons
- **Wallet Integration**: Wagmi + Viem (ConnectKit or RainbowKit)
- **Messaging**: XMTP v3
- **Storage**: Filebase S3 SDK
- **Smart Contracts**: Solidity

## Architecture

### Identity Resolution Priority

User display names and avatars are resolved in this order:

1. **Web3 Domain** (Unstoppable Domains / ENS) - e.g., "mashiro3.brave"
2. **On-Chain Profile** (Solidity smart contract) - custom name + Filebase image URL
3. **Wallet Address** (shortened) - e.g., "0x123...abcd"

Avatar priority: NFT avatar from domain → Filebase URL from contract → Blockies-generated geometric icon

### Message Flow

**Text Messages**: Direct E2E encrypted transmission via XMTP network

**Media Files** (images/videos):
1. Sender encrypts file (optional AES), uploads to Filebase via Next.js Server Action
2. IPFS CID + encryption key sent through XMTP message
3. Receiver downloads from IPFS gateway, decrypts, and displays

**Profile Updates**:
1. Upload image to Filebase → get URL
2. Call `updateProfile` on Solidity contract
3. Data persisted in `mapping(address => Profile)`

### File Structure

- `app/` - Next.js App Router pages and layouts
- `components/` - React components (UI components in `components/ui/`)
- `lib/` - Shared utilities and helpers
- `hooks/` - Custom React hooks
- Path alias `@/*` maps to project root

### Styling

- Using Tailwind CSS v4 with `@tailwindcss/postcss`
- shadcn/ui components styled with "new-york" preset
- CSS variables enabled for theming
- `cn()` utility in `lib/utils.ts` for className merging (clsx + tailwind-merge)

## Important Implementation Notes

### Security & Privacy

- **Filebase API Keys**: MUST be stored in Next.js environment variables (server-side only), NEVER expose to client
- **Encryption**: XMTP handles E2E encryption for messages; media files should use client-side AES encryption before upload
- **Decryption Keys**: Derived from wallet private key; server cannot access message content
- **No Tracking**: Do not implement read receipts or typing indicators per privacy requirements

### Performance Optimizations

- **Domain Resolution Caching**: Use React Query or similar to cache ENS/UD lookups client-side
- **L2 for Gas Optimization**: Deploy contracts to Polygon or Base to minimize transaction costs
- **RPC Rate Limiting**: Avoid excessive RPC calls for profile resolution

### Development Patterns

- Use Server Actions for Filebase uploads (keep credentials server-side)
- Implement proper error handling for wallet connections and XMTP initialization
- Cache profile data appropriately to avoid redundant blockchain reads
- Follow shadcn/ui component patterns for consistent styling
