import { Client } from "@xmtp/browser-sdk";
import { create } from "zustand";

interface XMTPStore {
  client: Client | null;
  isLoading: boolean;
  isConnected: boolean;
  error: Error | null;
  setClient: (client: Client | null) => void;
  setLoading: (loading: boolean) => void;
  setConnected: (connected: boolean) => void;
  setError: (error: Error | null) => void;
  reset: () => void;
}

export const useXMTPStore = create<XMTPStore>((set) => ({
  client: null,
  isLoading: false,
  isConnected: false,
  error: null,
  setClient: (client) => set({ client, isConnected: !!client }),
  setLoading: (isLoading) => set({ isLoading }),
  setConnected: (isConnected) => set({ isConnected }),
  setError: (error) => set({ error }),
  reset: () =>
    set({
      client: null,
      isLoading: false,
      isConnected: false,
      error: null,
    }),
}));
