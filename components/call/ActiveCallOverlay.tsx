"use client";

import { BlockiesImage } from "@/components/BlockiesImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useDisplayNames } from "@/hooks/useDisplayName";
import { useProfiles } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { shortenAddress } from "@/lib/utils-address";
import { useCallStore } from "@/store/call";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  IoCallOutline,
  IoDesktopOutline,
  IoMicOffOutline,
  IoMicOutline,
  IoVideocamOffOutline,
  IoVideocamOutline,
} from "react-icons/io5";
import { useCallContext } from "./CallProvider";

export function ActiveCallOverlay() {
  const {
    phase,
    callType,
    peerAddress,
    localStream,
    remoteStream,
    remoteScreenStream,
    localScreenStream,
    isScreenSharing,
    isMuted,
    isCameraOff,
  } = useCallStore();
  const { hangup, toggleMute, toggleCamera, startScreenShare, stopScreenShare } =
    useCallContext();

  // ─── Refs ────────────────────────────────────────────────────────────────

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteScreenRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localScreenRef = useRef<HTMLVideoElement | null>(null);

  // ─── Callback refs ───────────────────────────────────────────────────────

  const remoteAudioCallbackRef = useCallback((el: HTMLAudioElement | null) => {
    remoteAudioRef.current = el;
    if (el) {
      const s = useCallStore.getState().remoteStream;
      if (s) el.srcObject = s;
    }
  }, []);

  const remoteVideoCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el;
    if (el) {
      const s = useCallStore.getState().remoteStream;
      if (s) el.srcObject = s;
    }
  }, []);

  const remoteScreenCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    remoteScreenRef.current = el;
    if (el) {
      const s = useCallStore.getState().remoteScreenStream;
      if (s) el.srcObject = s;
    }
  }, []);

  const localVideoCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    if (el) {
      const s = useCallStore.getState().localStream;
      if (s) el.srcObject = s;
    }
  }, []);

  const localScreenCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    localScreenRef.current = el;
    if (el) {
      const s = useCallStore.getState().localScreenStream;
      if (s) el.srcObject = s;
    }
  }, []);

  // ─── Stream attach effects ────────────────────────────────────────────────

  useEffect(() => {
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream ?? null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream ?? null;
  }, [remoteStream]);

  useEffect(() => {
    if (remoteScreenRef.current) remoteScreenRef.current.srcObject = remoteScreenStream ?? null;
  }, [remoteScreenStream]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream ?? null;
  }, [localStream]);

  useEffect(() => {
    if (localScreenRef.current) localScreenRef.current.srcObject = localScreenStream ?? null;
  }, [localScreenStream]);

  // ─── Timer ───────────────────────────────────────────────────────────────

  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (phase === "connected") {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } else {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      setElapsed(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase]);

  // ─── Name / avatar resolution ─────────────────────────────────────────────

  const addresses = peerAddress ? [peerAddress] : [];
  const { data: ensMap = {} } = useDisplayNames(addresses);
  const { data: profileMap = {} } = useProfiles(addresses);

  if (phase !== "calling" && phase !== "connected") return null;

  const peerKey = peerAddress?.toLowerCase();
  const displayName =
    (peerKey ? profileMap[peerKey]?.displayName : null) ||
    (peerKey ? ensMap[peerKey]?.name : null) ||
    (peerKey ? ensMap[peerKey]?.udName : null) ||
    (peerAddress ? shortenAddress(peerAddress as `0x${string}`) : "不明");

  const avatarUrl =
    (peerKey ? profileMap[peerKey]?.avatarUrl : null) ||
    (peerKey ? ensMap[peerKey]?.avatar : null) ||
    null;

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  // ─── Layout flags ─────────────────────────────────────────────────────────

  const hasRemoteVideo = (remoteStream?.getVideoTracks().length ?? 0) > 0;
  const hasRemoteScreen = (remoteScreenStream?.getVideoTracks().length ?? 0) > 0;
  const hasLocalCamera = callType === "video" && !isCameraOff;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      {/* Remote audio (hidden) */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={remoteAudioCallbackRef} autoPlay className="hidden" />

      {/* ─── Main content area ──────────────────────────────────────────── */}
      <div className="relative flex-1 overflow-hidden bg-zinc-900">

        {hasRemoteVideo && hasRemoteScreen ? (
          // Remote camera (top half) + Remote screen share (bottom half)
          <>
            <div className="absolute inset-x-0 top-0 bottom-1/2 bg-black">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video
                ref={remoteVideoCallbackRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-contain"
              />
              <span className="absolute bottom-1 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] text-white/70">
                カメラ
              </span>
            </div>
            <div className="absolute inset-x-0 top-1/2 bottom-0 border-t border-white/20 bg-black">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video
                ref={remoteScreenCallbackRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-contain"
              />
              <span className="absolute bottom-1 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] text-white/70">
                画面共有
              </span>
            </div>
          </>
        ) : hasRemoteVideo ? (
          // Remote video only (camera OR screen share) — full screen
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video
            ref={remoteVideoCallbackRef}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : (
          // No remote video: audio call or waiting
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={avatarUrl ?? undefined} />
                  <AvatarFallback className="overflow-hidden p-0">
                    <BlockiesImage address={peerAddress ?? ""} />
                  </AvatarFallback>
                </Avatar>
              </div>
              <p className="text-2xl font-semibold text-white">{displayName}</p>
              <p className="mt-2 text-sm text-white/70">
                {phase === "calling" ? "呼び出し中..." : formatTime(elapsed)}
              </p>
            </div>
          </div>
        )}

        {/* Name / timer overlay when remote video is shown */}
        {hasRemoteVideo && (
          <div className="absolute left-0 right-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-4 py-3">
            <p className="text-sm font-medium text-white/90">{displayName}</p>
            <p className="text-xs text-white/60">
              {phase === "calling" ? "呼び出し中..." : formatTime(elapsed)}
            </p>
          </div>
        )}

        {/* ─── Local PiPs (top-right) ──────────────────────────────────── */}
        <div className="absolute right-3 top-14 z-20 flex flex-col gap-2">
          {/* Local camera */}
          {hasLocalCamera && (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video
              ref={localVideoCallbackRef}
              autoPlay
              muted
              playsInline
              className="h-28 w-20 rounded-xl object-cover shadow-lg border border-white/20"
            />
          )}
          {/* Local screen share */}
          {isScreenSharing && (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video
              ref={localScreenCallbackRef}
              autoPlay
              muted
              playsInline
              className="h-20 w-36 rounded-xl object-cover shadow-lg border border-white/20"
            />
          )}
        </div>
      </div>

      {/* ─── Control bar ─────────────────────────────────────────────────── */}
      <div className="shrink-0 bg-black/80 py-5 flex items-center justify-center gap-5">
        {/* Mute */}
        <div className="flex flex-col items-center gap-1">
          <Button
            size="icon"
            className={cn(
              "h-14 w-14 rounded-full",
              isMuted ? "bg-white/20 text-white hover:bg-white/30" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={toggleMute}
          >
            {isMuted ? <IoMicOffOutline className="h-6 w-6" /> : <IoMicOutline className="h-6 w-6" />}
          </Button>
          <span className="text-xs text-white/70">{isMuted ? "ミュート中" : "マイク"}</span>
        </div>

        {/* Camera */}
        <div className="flex flex-col items-center gap-1">
          <Button
            size="icon"
            className={cn(
              "h-14 w-14 rounded-full",
              isCameraOff ? "bg-white/20 text-white hover:bg-white/30" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={toggleCamera}
          >
            {isCameraOff ? <IoVideocamOffOutline className="h-6 w-6" /> : <IoVideocamOutline className="h-6 w-6" />}
          </Button>
          <span className="text-xs text-white/70">{isCameraOff ? "カメラOFF" : "カメラ"}</span>
        </div>

        {/* Screen share */}
        <div className="flex flex-col items-center gap-1">
          <Button
            size="icon"
            className={cn(
              "h-14 w-14 rounded-full",
              isScreenSharing ? "bg-blue-500 text-white hover:bg-blue-600" : "bg-white/10 text-white hover:bg-white/20",
            )}
            onClick={isScreenSharing ? stopScreenShare : startScreenShare}
            disabled={phase !== "connected"}
          >
            <IoDesktopOutline className="h-6 w-6" />
          </Button>
          <span className="text-xs text-white/70">{isScreenSharing ? "共有中" : "画面共有"}</span>
        </div>

        {/* Hang up */}
        <div className="flex flex-col items-center gap-1">
          <Button
            size="icon"
            className="h-14 w-14 rounded-full bg-red-500 text-white hover:bg-red-600"
            onClick={hangup}
          >
            <IoCallOutline className="h-6 w-6 rotate-[135deg]" />
          </Button>
          <span className="text-xs text-white/70">終話</span>
        </div>
      </div>
    </div>
  );
}

