"use client";

import { create } from "zustand";

/** Transient UI state (not persisted). */
export const useUI = create<{
  talkOpen: boolean;
  paletteOpen: boolean;
  /** Id of the agent message the Talk sheet is showing. */
  talkMsg: string | null;
  setTalk: (open: boolean, msg?: string | null) => void;
  setPalette: (open: boolean) => void;
  /** Mobile only: a full-height detail view (e.g. an Inbox thread) hides the tab bar and Talk pill. */
  immersive: boolean;
  setImmersive: (v: boolean) => void;
  /** Right-hand panel inside the app (desktop). */
  panel: "activity" | "agent" | null;
  setPanel: (p: "activity" | "agent" | null) => void;
  bookingOpen: boolean;
  setBookingOpen: (v: boolean) => void;
}>()((set) => ({
  talkOpen: false,
  paletteOpen: false,
  talkMsg: null,
  setTalk: (open, msg) => set((s) => ({ talkOpen: open, talkMsg: msg === undefined ? s.talkMsg : msg })),
  setPalette: (open) => set({ paletteOpen: open }),
  immersive: false,
  setImmersive: (v) => set({ immersive: v }),
  panel: null,
  setPanel: (p) => set({ panel: p }),
  bookingOpen: false,
  setBookingOpen: (v) => set({ bookingOpen: v }),
}));
