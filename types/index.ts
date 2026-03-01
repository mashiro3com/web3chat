import type { Address } from 'viem'

export interface Profile {
  address: Address
  displayName: string | null
  avatarUrl: string | null
  ensName: string | null
  udName: string | null
  updatedAt?: number
}

export interface Message {
  id: string
  senderAddress: Address
  content: string
  contentType: string
  timestamp: Date
  conversationId: string
  mediaUrl?: string
  mediaCid?: string
  encryptionKey?: string
}

export interface Conversation {
  peerAddress: Address
  lastMessage?: Message
  createdAt: Date
  updatedAt: Date
}

export interface XMTPState {
  isConnected: boolean
  isLoading: boolean
  error: Error | null
  client: any | null
}

export interface ProfileContract {
  displayName: string
  avatarUrl: string
  updatedAt: bigint
}
