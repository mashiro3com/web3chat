"use client";

import { fetchIceServers } from "@/app/actions/ice-servers";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useXmtpClient } from "@/hooks/useXmtpClient";
import {
  buildCallSignal,
  isCallSignal,
  parseCallSignal,
} from "@/lib/call-signal";
import { getSavedRingtone } from "@/lib/call-sounds";
import type { CallType } from "@/store/call";
import { useCallStore } from "@/store/call";
import { isText } from "@xmtp/browser-sdk";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ActiveCallOverlay } from "./ActiveCallOverlay";
import { IncomingCallModal } from "./IncomingCallModal";

// ─── Context ────────────────────────────────────────────────────────────────

interface CallContextValue {
  call(
    conversationId: string,
    peerAddress: string,
    callType: CallType,
  ): Promise<void>;
  answer(): Promise<void>;
  reject(): Promise<void>;
  hangup(): Promise<void>;
  toggleMute(): void;
  toggleCamera(): Promise<void>;
  startScreenShare(): Promise<void>;
  stopScreenShare(): Promise<void>;
}

export const CallContext = createContext<CallContextValue | null>(null);

export function useCallContext(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx)
    throw new Error("useCallContext must be used inside <CallProvider>");
  return ctx;
}

// ─── Error message helper ────────────────────────────────────────────────────

function getMediaErrorMessage(err: Error, cType: CallType): string | null {
  switch (err.name) {
    case "NotFoundError":
    case "DevicesNotFoundError":
      if (cType === "video")
        return "カメラが見つかりませんでした。\nカメラが接続されているか確認してください。";
      return "マイクが見つかりませんでした。\nマイクが接続されているか確認してください。";

    case "NotAllowedError":
    case "PermissionDeniedError":
      return "カメラ・マイクへのアクセスが拒否されました。\nブラウザの設定で許可してください。";

    case "NotReadableError":
    case "TrackStartError":
      return "カメラまたはマイクが他のアプリで使用中です。\n他のアプリを閉じてから試してください。";

    default:
      return `デバイスへのアクセスに失敗しました。\n${err.message}`;
  }
}

// ─── Provider ────────────────────────────────────────────────────────────────

const CALL_TIMEOUT_MS = 30_000;

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { client } = useXmtpClient();

  const {
    phase,
    callId,
    callType,
    conversationId,
    startOutgoingCall,
    receiveIncomingCall,
    setLocalStream,
    setRemoteStream,
    setRemoteScreenStream,
    setLocalScreenStream,
    setIsScreenSharing,
    setPhase,
    toggleMute,
    toggleCamera: toggleCameraStore,
    reset,
  } = useCallStore();

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const convIdRef = useRef<string | null>(null);
  const ringAudioRef = useRef<HTMLAudioElement | null>(null);

  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  // ─── メディア取得 ─────────────────────────────────────────────────────────

  const getMedia = useCallback(
    async (cType: CallType): Promise<MediaStream | null> => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: cType === "video",
        });
      } catch (err) {
        if (err instanceof Error) {
          const msg = getMediaErrorMessage(err, cType);
          if (msg) setAlertMessage(msg);
        }
        return null;
      }
    },
    [],
  );

  // ─── Cleanup ─────────────────────────────────────────────────────────────

  const cleanup = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (ringAudioRef.current) {
      ringAudioRef.current.pause();
      ringAudioRef.current = null;
    }
    if (useCallStore.getState().phase !== "idle") {
      new Audio("/sounds/phone_close.mp3").play().catch(() => {});
    }
    pcRef.current?.close();
    pcRef.current = null;
    reset();
  }, [reset]);

  // ─── Conversation helper ─────────────────────────────────────────────────

  const getConversation = useCallback(
    async (convId: string) => {
      if (!client) return null;
      await client.conversations.sync();
      const list = await client.conversations.list();
      return list.find((c) => c.id === convId) ?? null;
    },
    [client],
  );

  const sendSignal = useCallback(
    async (convId: string, signal: Parameters<typeof buildCallSignal>[0]) => {
      const conv = await getConversation(convId);
      if (!conv) return;
      await conv.sendText(buildCallSignal(signal));
    },
    [getConversation],
  );

  // ─── Build RTCPeerConnection ─────────────────────────────────────────────

  const buildPc = useCallback(
    async (convId: string, cId: string, cType: CallType) => {
      const iceServers = await fetchIceServers();
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return;
        sendSignal(convId, {
          type: "ice-candidate",
          callId: cId,
          callType: cType,
          candidate: candidate.toJSON(),
        });
      };

      pc.ontrack = (ev) => {
        const state = useCallStore.getState();
        const incomingStream = ev.streams[0] ?? null;

        if (ev.track.kind === "audio") {
          // Audio track → always goes to remoteStream
          if (incomingStream) {
            setRemoteStream(incomingStream);
          } else {
            const existing = state.remoteStream;
            setRemoteStream(existing
              ? new MediaStream([...existing.getTracks(), ev.track])
              : new MediaStream([ev.track]));
          }
          return;
        }

        // Video track: first stream → remoteStream, different stream → remoteScreenStream
        const existingRemoteStreamId = state.remoteStream?.id;
        if (!existingRemoteStreamId || !incomingStream || incomingStream.id === existingRemoteStreamId) {
          if (incomingStream) {
            setRemoteStream(incomingStream);
          } else {
            const existing = state.remoteStream;
            setRemoteStream(existing
              ? new MediaStream([...existing.getTracks(), ev.track])
              : new MediaStream([ev.track]));
          }
        } else {
          // Different stream → remote screen share
          setRemoteScreenStream(incomingStream);
        }
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed" ||
          pc.connectionState === "disconnected"
        ) {
          cleanup();
        }
      };

      // 通話中に addTrack されたとき自動再ネゴシエーション
      pc.onnegotiationneeded = async () => {
        const s = useCallStore.getState();
        console.log("[WebRTC] onnegotiationneeded, phase:", s.phase, "signalingState:", pc.signalingState);
        if (s.phase !== "connected") return;
        if (!s.conversationId || !s.callId || !s.callType) return;
        if (pc.signalingState !== "stable") {
          console.warn("[WebRTC] onnegotiationneeded skipped: signalingState=", pc.signalingState);
          return;
        }
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          console.log("[WebRTC] re-offer created, sending via XMTP...");
          await sendSignal(s.conversationId, {
            type: "call-offer",
            callId: s.callId,
            callType: s.callType,
            sdp: offer.sdp!,
          });
          console.log("[WebRTC] re-offer sent OK");
        } catch (err) {
          console.error("[WebRTC] onnegotiationneeded error:", err);
        }
      };

      return pc;
    },
    [sendSignal, setRemoteStream, setRemoteScreenStream, cleanup],
  );

  // ─── Outgoing call ───────────────────────────────────────────────────────

  const call = useCallback(
    async (convId: string, peerAddr: string, cType: CallType) => {
      if (!client || phase !== "idle") return;

      const stream = await getMedia(cType);
      if (!stream) return;

      const cId = crypto.randomUUID();
      convIdRef.current = convId;
      setLocalStream(stream);

      const pc = await buildPc(convId, cId, cType);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      startOutgoingCall(cId, cType, peerAddr, convId);

      await sendSignal(convId, {
        type: "call-offer",
        callId: cId,
        callType: cType,
        sdp: offer.sdp!,
      });

      timeoutRef.current = setTimeout(async () => {
        if (useCallStore.getState().phase === "calling") {
          await sendSignal(convId, {
            type: "call-end",
            callId: cId,
            callType: cType,
          });
          const conv = await getConversation(convId);
          await conv?.sendText("📵 不在着信");
          cleanup();
        }
      }, CALL_TIMEOUT_MS);
    },
    [
      client,
      phase,
      getMedia,
      buildPc,
      sendSignal,
      setLocalStream,
      startOutgoingCall,
      getConversation,
      cleanup,
    ],
  );

  // ─── Answer ─────────────────────────────────────────────────────────────

  const pendingOfferRef = useRef<{
    sdp: string;
    convId: string;
    cId: string;
    cType: CallType;
  } | null>(null);

  const answer = useCallback(async () => {
    const pending = pendingOfferRef.current;
    if (!pending) return;
    const { sdp, convId, cId, cType } = pending;

    const stream = await getMedia(cType);
    if (!stream) return;

    setLocalStream(stream);
    const pc = await buildPc(convId, cId, cType);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));

    await pc.setRemoteDescription({ type: "offer", sdp });
    const answerDesc = await pc.createAnswer();
    await pc.setLocalDescription(answerDesc);

    setPhase("connected");
    await sendSignal(convId, {
      type: "call-answer",
      callId: cId,
      callType: cType,
      sdp: answerDesc.sdp!,
    });
  }, [getMedia, buildPc, sendSignal, setLocalStream, setPhase]);

  // ─── Reject ─────────────────────────────────────────────────────────────

  const reject = useCallback(async () => {
    const pending = pendingOfferRef.current;
    if (!pending) return;
    await sendSignal(pending.convId, {
      type: "call-reject",
      callId: pending.cId,
      callType: pending.cType,
    });
    pendingOfferRef.current = null;
    cleanup();
  }, [sendSignal, cleanup]);

  // ─── Hangup ─────────────────────────────────────────────────────────────

  const hangup = useCallback(async () => {
    const s = useCallStore.getState();
    if (s.conversationId && s.callId && s.callType) {
      await sendSignal(s.conversationId, {
        type: "call-end",
        callId: s.callId,
        callType: s.callType,
      });
    }
    cleanup();
  }, [sendSignal, cleanup]);

  // ─── Camera toggle (addTrack でカメラ追加 or 有効/無効切替) ──────────────

  const toggleCamera = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;

    const { localStream, isCameraOff, localScreenStream } =
      useCallStore.getState();

    // 画面共有中のトラックと区別してカメラセンダーを探す
    const screenTrack = localScreenStream?.getVideoTracks()[0] ?? null;
    const videoSender = pc
      .getSenders()
      .find((s) => s.track?.kind === "video" && s.track !== screenTrack);

    if (videoSender && localStream?.getVideoTracks().length) {
      // すでにカメラがある → 有効/無効を切り替え
      toggleCameraStore();
    } else {
      // カメラがない（音声通話）→ カメラを追加して再ネゴシエーション
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        const camTrack = camStream.getVideoTracks()[0];
        if (!camTrack) return;
        if (localStream) {
          localStream.addTrack(camTrack);
          pc.addTrack(camTrack, localStream);
        } else {
          pc.addTrack(camTrack);
        }
        useCallStore.setState({ isCameraOff: false });
        // onnegotiationneeded が自動発火して再ネゴシエーションされる
      } catch (err) {
        if (err instanceof Error) {
          const msg = getMediaErrorMessage(err, "video");
          if (msg) setAlertMessage(msg);
        }
      }
    }
  }, [toggleCameraStore]);

  // ─── Screen share ────────────────────────────────────────────────────────

  // stopScreenShare は startScreenShare 内の "ended" イベントから参照するため ref 経由
  const stopScreenShareRef = useRef<(() => Promise<void>) | null>(null);

  const stopScreenShare = useCallback(async () => {
    const pc = pcRef.current;
    const {
      localScreenStream,
      callType: cType,
      localStream,
      isCameraOff,
    } = useCallStore.getState();

    if (!localScreenStream) return;

    const screenTrack = localScreenStream.getVideoTracks()[0] ?? null;

    if (pc && screenTrack) {
      const videoSender = pc.getSenders().find((s) => s.track === screenTrack);

      if (videoSender) {
        const cameraTrack = localStream?.getVideoTracks()[0] ?? null;
        if (cType === "video" && cameraTrack) {
          // ビデオ通話: カメラトラックを復元
          cameraTrack.enabled = !isCameraOff;
          await videoSender.replaceTrack(cameraTrack);
        } else {
          // 音声通話でカメラなし: センダーを削除 → onnegotiationneeded で再ネゴ
          pc.removeTrack(videoSender);
        }
      }
    }

    localScreenStream.getTracks().forEach((t) => t.stop());
    setLocalScreenStream(null);
    setIsScreenSharing(false);

    // ビデオ通話ならカメラも復元
    if (useCallStore.getState().callType === "video" && localStream) {
      localStream.getVideoTracks().forEach((t) => {
        t.enabled = !isCameraOff;
      });
    }
  }, [setLocalScreenStream, setIsScreenSharing]);

  useEffect(() => {
    stopScreenShareRef.current = stopScreenShare;
  }, [stopScreenShare]);

  const startScreenShare = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc || useCallStore.getState().phase !== "connected") return;

    let screenStream: MediaStream;
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
    } catch {
      return; // ユーザーがキャンセルした
    }

    const screenTrack = screenStream.getVideoTracks()[0];
    if (!screenTrack) return;

    const { callType: cType, localStream } = useCallStore.getState();

    // ブラウザの「共有停止」ボタンで自動終了
    screenTrack.addEventListener("ended", () => {
      stopScreenShareRef.current?.();
    });

    // 既存のビデオセンダー（カメラ）を探す
    const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");

    if (videoSender) {
      // ビデオ通話: カメラを一時停止し画面トラックと入れ替え（再ネゴ不要）
      if (localStream) {
        localStream.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      await videoSender.replaceTrack(screenTrack);
    } else {
      // 音声通話: 新規トラックを追加 → onnegotiationneeded で再ネゴ
      pc.addTrack(screenTrack, screenStream);
    }

    setLocalScreenStream(screenStream);
    setIsScreenSharing(true);
  }, [setLocalScreenStream, setIsScreenSharing]);

  // ─── Ringtone ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== "ringing") return;
    const audio = new Audio(`/sounds/ring/${getSavedRingtone()}`);
    audio.loop = true;
    ringAudioRef.current = audio;
    audio.play().catch(() => {});
    return () => {
      audio.pause();
      audio.currentTime = 0;
      ringAudioRef.current = null;
    };
  }, [phase]);

  // ─── Signal stream (XMTP) ────────────────────────────────────────────────

  useEffect(() => {
    if (!client) return;
    let stopped = false;

    (async () => {
      while (!stopped) {
        try {
          for await (const msg of await client.conversations.streamAllMessages()) {
          if (stopped) break;
          if (!isText(msg)) continue;
          const text = msg.content;
          if (!isCallSignal(text)) continue;

          const signal = parseCallSignal(text as string);
          if (!signal) continue;

          const state = useCallStore.getState();

          switch (signal.type) {
            case "call-offer": {
              if (msg.senderInboxId === client.inboxId) break;

              // 同一コール中の再ネゴシエーション（画面共有追加など）
              if (
                state.phase === "connected" &&
                state.callId === signal.callId
              ) {
                const pc = pcRef.current;
                if (!pc) break;
                console.log("[WebRTC] re-offer received, renegotiating...");
                await pc.setRemoteDescription({
                  type: "offer",
                  sdp: signal.sdp!,
                });
                const answerDesc = await pc.createAnswer();
                await pc.setLocalDescription(answerDesc);
                await sendSignal(state.conversationId!, {
                  type: "call-answer",
                  callId: signal.callId,
                  callType: signal.callType,
                  sdp: answerDesc.sdp!,
                });
                console.log("[WebRTC] re-answer sent OK");
                break;
              }

              if (state.phase !== "idle") {
                const convs = await client.conversations.list();
                for (const c of convs) {
                  const members = await c.members();
                  if (members.some((m) => m.inboxId === msg.senderInboxId)) {
                    await c.sendText(
                      buildCallSignal({
                        type: "busy",
                        callId: signal.callId,
                        callType: signal.callType,
                      }),
                    );
                    break;
                  }
                }
                break;
              }

              const allConvs = await client.conversations.list();
              let peerAddr = "";
              let foundConvId = "";
              for (const c of allConvs) {
                const members = await c.members();
                const sender = members.find(
                  (m) => m.inboxId === msg.senderInboxId,
                );
                if (sender) {
                  peerAddr = sender.accountIdentifiers[0]?.identifier ?? "";
                  foundConvId = c.id;
                  break;
                }
              }

              pendingOfferRef.current = {
                sdp: signal.sdp!,
                convId: foundConvId,
                cId: signal.callId,
                cType: signal.callType,
              };
              convIdRef.current = foundConvId;
              receiveIncomingCall(
                signal.callId,
                signal.callType,
                peerAddr,
                foundConvId,
              );
              break;
            }

            case "call-answer": {
              if (msg.senderInboxId === client.inboxId) break;
              if (state.callId !== signal.callId) break;
              const pc = pcRef.current;
              if (!pc) break;
              if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
                timeoutRef.current = null;
              }
              await pc.setRemoteDescription({
                type: "answer",
                sdp: signal.sdp!,
              });
              if (state.phase !== "connected") setPhase("connected");
              break;
            }

            case "ice-candidate": {
              if (msg.senderInboxId === client.inboxId) break;
              if (state.callId !== signal.callId) break;
              const pc = pcRef.current;
              if (!pc || !signal.candidate) break;
              try {
                await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
              } catch {
                /* ignore */
              }
              break;
            }

            case "call-end":
            case "call-reject":
            case "busy": {
              if (msg.senderInboxId === client.inboxId) break;
              if (state.callId !== signal.callId) break;
              pendingOfferRef.current = null;
              cleanup();
              break;
            }
          }
        }
        } catch (err) {
          if (stopped) break;
          console.error("[CallProvider] streamAllMessages error, retrying in 3s:", err);
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    })();

    return () => {
      stopped = true;
    };
  }, [client, receiveIncomingCall, setPhase, cleanup, sendSignal]);

  // ─── Render ──────────────────────────────────────────────────────────────

  const contextValue: CallContextValue = {
    call,
    answer,
    reject,
    hangup,
    toggleMute,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
  };

  return (
    <CallContext.Provider value={contextValue}>
      {children}
      <IncomingCallModal />
      <ActiveCallOverlay />

      {/* デバイスエラー AlertDialog */}
      <AlertDialog
        open={!!alertMessage}
        onOpenChange={(open) => {
          if (!open) setAlertMessage(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>通話を開始できませんでした</AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-line">
              {alertMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setAlertMessage(null)}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CallContext.Provider>
  );
}
