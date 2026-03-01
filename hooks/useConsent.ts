"use client";

import { useXmtpClient } from "@/hooks/useXmtpClient";
import { ConsentEntityType, ConsentState } from "@xmtp/browser-sdk";
import { useCallback } from "react";

/**
 * XMTP v3 Consent API を使ったブロック機能フック。
 * - blockUser: inboxId を Denied に設定
 * - unblockUser: inboxId を Allowed に設定
 * - getConsentState: inboxId の現在の同意状態を取得
 */
export function useConsent() {
  const { client } = useXmtpClient();

  const blockUser = useCallback(
    async (inboxId: string): Promise<void> => {
      if (!client) return;
      await client.preferences.setConsentStates([
        {
          entityType: ConsentEntityType.InboxId,
          entity: inboxId,
          state: ConsentState.Denied,
        },
      ]);
    },
    [client],
  );

  const unblockUser = useCallback(
    async (inboxId: string): Promise<void> => {
      if (!client) return;
      await client.preferences.setConsentStates([
        {
          entityType: ConsentEntityType.InboxId,
          entity: inboxId,
          state: ConsentState.Allowed,
        },
      ]);
    },
    [client],
  );

  const getConsentState = useCallback(
    async (inboxId: string): Promise<ConsentState> => {
      if (!client) return ConsentState.Unknown;
      return client.preferences.getConsentState(ConsentEntityType.InboxId, inboxId);
    },
    [client],
  );

  return { blockUser, unblockUser, getConsentState };
}
