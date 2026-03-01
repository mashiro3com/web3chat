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

export async function sendWebPushNotification(
  subscription: PushSubscriptionJSON,
  payload: PushPayload,
): Promise<void> {
  if (
    !process.env.VAPID_PRIVATE_KEY ||
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ) {
    console.warn("[Push] VAPID keys not configured, skipping push");
    return;
  }

  try {
    await webpush.sendNotification(
      subscription as webpush.PushSubscription,
      JSON.stringify(payload),
    );
  } catch (err: unknown) {
    if ((err as { statusCode?: number })?.statusCode === 410) {
      console.warn("[Push] Subscription expired (410), skipping");
      return;
    }
    console.error("[Push] sendNotification error:", err);
  }
}
