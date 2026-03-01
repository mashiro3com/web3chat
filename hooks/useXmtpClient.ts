'use client'

import { useCallback } from 'react'
import { useAccount, useWalletClient } from 'wagmi'
import { initXMTP, resetClient } from '@/lib/xmtp-v3'
import { useXMTPStore } from '@/store/xmtp'

export function useXmtpClient() {
  const { address, isConnected } = useAccount()
  const { data: walletClient } = useWalletClient()

  const {
    client,
    setClient,
    setLoading,
    setConnected,
    setError,
    isLoading,
    isConnected: xmtpConnected,
    error,
    reset,
  } = useXMTPStore()

  const initializeXmtp = useCallback(async () => {
    if (!walletClient || !address || !isConnected) {
      console.log('[XMTP] Missing requirements:', { walletClient: !!walletClient, address, isConnected })
      return
    }

    try {
      setLoading(true)
      setError(null)

      console.log('[XMTP Hook] Starting initialization...')

      const xmtpClient = await Promise.race([
        initXMTP(walletClient),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('初期化が90秒でタイムアウトしました')), 90000)
        ),
      ])

      console.log('[XMTP Hook] ✅ Initialization complete')

      setClient(xmtpClient as any)
      setConnected(true)
    } catch (err: any) {
      console.error('[XMTP Hook] ❌ Error:', err)
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [walletClient, address, isConnected, setClient, setLoading, setError, setConnected])

  const disconnect = useCallback(() => {
    resetClient()
    reset()
  }, [reset])

  return {
    client,
    isLoading,
    isConnected: xmtpConnected,
    error,
    initializeXmtp,
    disconnect,
  }
}
