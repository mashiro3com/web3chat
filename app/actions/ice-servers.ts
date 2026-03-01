"use server";

export async function fetchIceServers(): Promise<RTCIceServer[]> {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN;

  if (keyId && apiToken) {
    try {
      const res = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ttl: 86400 }),
        },
      );

      if (res.ok) {
        const data = (await res.json()) as {
          iceServers: {
            urls: string | string[];
            username: string;
            credential: string;
          };
        };
        return [data.iceServers as unknown as RTCIceServer];
      }
    } catch (err) {
      console.warn(
        "[ICE] Cloudflare TURN fetch failed, falling back to STUN:",
        err,
      );
    }
  }

  return [{ urls: "stun:stun.l.google.com:19302" }];
}
