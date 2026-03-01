import { create } from "zustand";

export type CallPhase = "idle" | "calling" | "ringing" | "connected";
export type CallType = "audio" | "video";

interface CallStore {
  phase: CallPhase;
  callType: CallType | null;
  callId: string | null;
  peerAddress: string | null;
  conversationId: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  remoteScreenStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  isScreenSharing: boolean;
  isMuted: boolean;
  isCameraOff: boolean;

  startOutgoingCall(
    callId: string,
    callType: CallType,
    peerAddress: string,
    conversationId: string,
  ): void;
  receiveIncomingCall(
    callId: string,
    callType: CallType,
    peerAddress: string,
    conversationId: string,
  ): void;
  setLocalStream(stream: MediaStream | null): void;
  setRemoteStream(stream: MediaStream | null): void;
  setRemoteScreenStream(stream: MediaStream | null): void;
  setLocalScreenStream(stream: MediaStream | null): void;
  setIsScreenSharing(value: boolean): void;
  setPhase(phase: CallPhase): void;
  toggleMute(): void;
  toggleCamera(): void;
  reset(): void;
}

export const useCallStore = create<CallStore>((set, get) => ({
  phase: "idle",
  callType: null,
  callId: null,
  peerAddress: null,
  conversationId: null,
  localStream: null,
  remoteStream: null,
  remoteScreenStream: null,
  localScreenStream: null,
  isScreenSharing: false,
  isMuted: false,
  isCameraOff: false,

  startOutgoingCall(callId, callType, peerAddress, conversationId) {
    set({ phase: "calling", callId, callType, peerAddress, conversationId });
  },

  receiveIncomingCall(callId, callType, peerAddress, conversationId) {
    set({ phase: "ringing", callId, callType, peerAddress, conversationId });
  },

  setLocalStream(localStream) {
    set({ localStream });
  },

  setRemoteStream(remoteStream) {
    set({ remoteStream });
  },

  setRemoteScreenStream(remoteScreenStream) {
    set({ remoteScreenStream });
  },

  setLocalScreenStream(localScreenStream) {
    set({ localScreenStream });
  },

  setIsScreenSharing(isScreenSharing) {
    set({ isScreenSharing });
  },

  setPhase(phase) {
    set({ phase });
  },

  toggleMute() {
    const { localStream, isMuted } = get();
    const next = !isMuted;
    localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    set({ isMuted: next });
  },

  toggleCamera() {
    const { localStream, isCameraOff } = get();
    const next = !isCameraOff;
    localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    set({ isCameraOff: next });
  },

  reset() {
    const { localStream, remoteStream, remoteScreenStream, localScreenStream } = get();
    localStream?.getTracks().forEach((t) => t.stop());
    remoteStream?.getTracks().forEach((t) => t.stop());
    remoteScreenStream?.getTracks().forEach((t) => t.stop());
    localScreenStream?.getTracks().forEach((t) => t.stop());
    set({
      phase: "idle",
      callType: null,
      callId: null,
      peerAddress: null,
      conversationId: null,
      localStream: null,
      remoteStream: null,
      remoteScreenStream: null,
      localScreenStream: null,
      isScreenSharing: false,
      isMuted: false,
      isCameraOff: false,
    });
  },
}));
