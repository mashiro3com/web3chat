/**
 * XMTP テキストメッセージとして送受信する WebRTC シグナルのフォーマット定義。
 * メッセージがシグナルかどうかは CALL_SIGNAL_MARKER プレフィックスで判断する。
 */

export const CALL_SIGNAL_MARKER = "__webrtc_signal__:";

export type CallSignalType =
  | "call-offer"
  | "call-answer"
  | "call-reject"
  | "call-end"
  | "ice-candidate"
  | "busy";

export interface CallSignal {
  type: CallSignalType;
  callId: string; // crypto.randomUUID() で生成
  callType: "audio" | "video";
  sdp?: string; // offer / answer の SDP
  candidate?: RTCIceCandidateInit;
}

/** CallSignal を XMTP で送れる文字列に変換する */
export function buildCallSignal(signal: CallSignal): string {
  return CALL_SIGNAL_MARKER + JSON.stringify(signal);
}

/** テキストが CallSignal かどうかを判定する */
export function isCallSignal(content: unknown): boolean {
  if (typeof content !== "string") return false;
  return content.startsWith(CALL_SIGNAL_MARKER);
}

/** テキストを CallSignal にパースする。失敗時は null */
export function parseCallSignal(text: string): CallSignal | null {
  if (!isCallSignal(text)) return null;
  try {
    const json = text.slice(CALL_SIGNAL_MARKER.length);
    return JSON.parse(json) as CallSignal;
  } catch {
    return null;
  }
}
