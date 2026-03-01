"use server";

import webpush from "web-push";

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

/**
 * 1件の subscription に Web Push を送る。
 * @returns 期限切れ（410）なら true（呼び出し側で削除すること）
 */
export async function sendWebPushNotification(
  subscription: PushSubscriptionJSON,
  payload: PushPayload,
): Promise<boolean> {
  if (
    !process.env.VAPID_PRIVATE_KEY ||
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ) {
    console.warn("[Push] VAPID keys not configured, skipping push");
    return false;
  }

  try {
    await webpush.sendNotification(
      subscription as webpush.PushSubscription,
      JSON.stringify(payload),
    );
    return false;
  } catch (err: unknown) {
    if ((err as { statusCode?: number })?.statusCode === 410) {
      return true; // expired
    }
    console.error("[Push] sendNotification error:", err);
    return false;
  }
}
