import { create } from "zustand";
import {
  DEFAULT_SHOW,
  INITIAL_BOOKED,
  SEAT_MAP,
  WALK_SPOTS,
  type FeedbackTag,
  type NeedKey,
  type RankingMode,
  type ShowTime,
} from "../shared/hall.ts";
import {
  rankSeats,
  type FeedbackMap,
  type SeatGroupOption,
} from "../shared/rating.ts";
import type { CompanionArrangement } from "../shared/companionSync.ts";

export type AppPage = "landing" | "hall" | "concert";
export type ExploreTab = "3d" | "listen" | "read";
export type CameraMode = "orbit" | "seat" | "walk";
export type VoiceState = "idle" | "listening" | "thinking" | "done";

export interface HeldSeatInfo {
  seatId: string;
  holdId: string;
  sessionId: string;
  expiresAt: number;
}

export interface ActiveHold {
  holdId: string;
  show: ShowTime;
  seatIds: string[];
  total: number;
  expiresAt: number;
}

export interface ConfirmedBooking {
  bookingId: string;
  show: ShowTime;
  seatIds: string[];
  total: number;
  notice: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = window.sessionStorage.getItem("cineyema_session_id");
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    window.sessionStorage.setItem("cineyema_session_id", id);
  }
  return id;
}

interface AppState {
  sessionId: string;
  page: AppPage;
  focusAgentOnEnter: boolean;
  tab: ExploreTab;
  webglFailed: boolean;

  // Show & live server state
  show: ShowTime;
  booked: string[];
  held: HeldSeatInfo[];
  feedback: FeedbackMap;
  serverTimeOffset: number; // serverTime - Date.now()
  geminiConfigured: boolean | null;
  holdSeconds: number;

  // User preferences & ranking
  seatCount: number;
  mode: RankingMode;
  needs: NeedKey[];
  stepFree: boolean;
  wheelchair: boolean;
  audioDescription: boolean;
  captions: boolean;
  maxTotal: number | null;
  options: SeatGroupOption[];
  activeOptionIndex: number;
  rankReason: string | null;
  rankSuggestion: string | null;

  // Selection & camera
  selectedSeatId: string | null;
  cameraMode: CameraMode;
  cameraMoveNonce: number;
  cameraFocusTarget: [number, number, number] | null;
  activeWalkSpotId: string;

  // Hold & booking
  activeHold: ActiveHold | null;
  lastBooking: ConfirmedBooking | null;
  holdError: string | null;
  checkoutOpen: boolean;

  // Feature 1: Caption Mode & Feature 2: CompanionSync
  captionMode: boolean;
  companionArrangement: CompanionArrangement | null;

  // Agent chat
  messages: ChatMessage[];
  agentLoading: boolean;
  agentError: string | null;

  // Voice & accessibility
  voiceState: VoiceState;
  speechMuted: boolean;
  liveAnnouncement: string;
  feedbackModalSeatId: string | null;

  // Actions
  setPage: (page: AppPage, focusAgent?: boolean) => void;
  setTab: (tab: ExploreTab) => void;
  setWebglFailed: () => void;
  setShow: (show: ShowTime) => void;
  setSeatCount: (count: number) => void;
  setMode: (mode: RankingMode) => void;
  toggleNeed: (need: NeedKey) => void;
  setStepFree: (v: boolean) => void;
  setWheelchair: (v: boolean) => void;
  setMaxTotal: (v: number | null) => void;
  selectSeat: (seatId: string | null, flyInto?: boolean) => void;
  setCameraMode: (mode: CameraMode) => void;
  setWalkSpot: (spotId: string) => void;
  selectOption: (index: number, flyToFirst?: boolean) => void;
  setVoiceState: (state: VoiceState) => void;
  setSpeechMuted: (muted: boolean) => void;
  announce: (text: string) => void;
  openFeedbackModal: (seatId: string | null) => void;
  clearLastBooking: () => void;
  setCheckoutOpen: (open: boolean) => void;
  setCaptionMode: (on: boolean) => void;
  setCompanionArrangement: (arr: CompanionArrangement | null, flyToSeat?: boolean) => void;

  // Async API actions
  fetchHealth: () => Promise<void>;
  fetchState: () => Promise<void>;
  holdSeats: (seatIds: string[]) => Promise<boolean>;
  releaseHold: () => Promise<void>;
  confirmHold: () => Promise<boolean>;
  submitFeedback: (seatId: string, stars: number, tags: FeedbackTag[]) => Promise<boolean>;
  sendAgentMessage: (text: string) => Promise<string | null>;
  resetDemo: () => Promise<void>;
  recomputeOptions: () => void;
}

function computeRankFromState(state: {
  seatCount: number;
  mode: RankingMode;
  needs: NeedKey[];
  stepFree: boolean;
  wheelchair: boolean;
  maxTotal: number | null;
  booked: string[];
  held: HeldSeatInfo[];
  sessionId: string;
  feedback: FeedbackMap;
}) {
  const unavailable = new Set<string>(state.booked);
  for (const h of state.held) {
    if (h.sessionId !== state.sessionId) {
      unavailable.add(h.seatId);
    }
  }
  return rankSeats({
    seatCount: state.seatCount,
    mode: state.mode,
    needs: state.needs,
    stepFree: state.stepFree,
    wheelchair: state.wheelchair,
    maxTotal: state.maxTotal,
    unavailableIds: unavailable,
    feedbackMap: state.feedback,
  });
}

const initialSessionId = getOrCreateSessionId();
const initialRank = rankSeats({
  seatCount: 2,
  mode: "match",
  unavailableIds: new Set(INITIAL_BOOKED),
});

export const useStore = create<AppState>((set, get) => ({
  sessionId: initialSessionId,
  page: "landing",
  focusAgentOnEnter: false,
  tab: "3d",
  webglFailed: false,

  show: DEFAULT_SHOW,
  booked: [...INITIAL_BOOKED],
  held: [],
  feedback: {},
  serverTimeOffset: 0,
  geminiConfigured: null,
  holdSeconds: 600,

  seatCount: 2,
  mode: "match",
  needs: [],
  stepFree: false,
  wheelchair: false,
  audioDescription: false,
  captions: false,
  maxTotal: null,
  options: initialRank.options.slice(0, 5),
  activeOptionIndex: 0,
  rankReason: initialRank.reason,
  rankSuggestion: initialRank.suggestion,

  selectedSeatId: null,
  cameraMode: "orbit",
  cameraMoveNonce: 0,
  cameraFocusTarget: null,
  activeWalkSpotId: WALK_SPOTS[0].id,

  activeHold: null,
  lastBooking: null,
  holdError: null,
  checkoutOpen: false,

  captionMode: false,
  companionArrangement: null,

  messages: [],
  agentLoading: false,
  agentError: null,

  voiceState: "idle",
  speechMuted: false,
  liveAnnouncement: "",
  feedbackModalSeatId: null,

  setPage: (page, focusAgent = false) =>
    set({ page, focusAgentOnEnter: focusAgent }),

  setTab: (tab) => set({ tab }),

  setWebglFailed: () =>
    set({
      webglFailed: true,
      tab: "read",
      liveAnnouncement:
        "3D view is unavailable on this device. Switched to the Read tab.",
    }),

  setShow: (show) => {
    set({ show, selectedSeatId: null, cameraMode: "orbit" });
    void get().fetchState();
  },

  setSeatCount: (seatCount) => {
    set({ seatCount: Math.max(1, Math.min(6, seatCount)) });
    get().recomputeOptions();
  },

  setMode: (mode) => {
    set({ mode, activeOptionIndex: 0 });
    get().recomputeOptions();
    const top = get().options[0];
    if (top) {
      get().announce(
        `Sorted by ${mode}. Top option: ${top.seatIds.join(" and ")}, Rs ${top.totalPrice}, rated ${top.displayRating.toFixed(1)}.`
      );
    }
  },

  toggleNeed: (need) => {
    const prev = get().needs;
    const next = prev.includes(need)
      ? prev.filter((n) => n !== need)
      : [...prev, need];
    set({ needs: next, activeOptionIndex: 0 });
    get().recomputeOptions();
  },

  setStepFree: (stepFree) => {
    set({ stepFree, activeOptionIndex: 0 });
    get().recomputeOptions();
  },

  setWheelchair: (wheelchair) => {
    set({ wheelchair, activeOptionIndex: 0 });
    get().recomputeOptions();
  },

  setMaxTotal: (maxTotal) => {
    set({ maxTotal, activeOptionIndex: 0 });
    get().recomputeOptions();
  },

  selectSeat: (seatId, flyInto = true) => {
    if (!seatId) {
      set({ selectedSeatId: null, cameraMode: "orbit" });
      return;
    }
    const s = SEAT_MAP.get(seatId);
    if (!s) return;
    const { booked, held, sessionId } = get();
    if (booked.includes(seatId)) return;
    if (held.some((h) => h.seatId === seatId && h.sessionId !== sessionId)) return;

    set((curr) => ({
      selectedSeatId: seatId,
      cameraMode: flyInto ? "seat" : curr.cameraMode,
      cameraMoveNonce: flyInto ? curr.cameraMoveNonce + 1 : curr.cameraMoveNonce,
      liveAnnouncement: `Selected seat ${seatId}.`,
    }));
  },

  setCameraMode: (cameraMode) => {
    if (cameraMode === "orbit") {
      set({ cameraMode: "orbit", cameraFocusTarget: null });
    } else if (cameraMode === "walk") {
      set({ cameraMode: "walk", selectedSeatId: null });
    } else {
      set({ cameraMode });
    }
  },

  setWalkSpot: (spotId) => {
    const spot = WALK_SPOTS.find((w) => w.id === spotId);
    if (!spot) return;
    set({
      cameraMode: "walk",
      activeWalkSpotId: spotId,
      selectedSeatId: null,
      liveAnnouncement: `${spot.name}. ${spot.description}`,
    });
  },

  selectOption: (index, flyToFirst = false) => {
    const opts = get().options;
    const opt = opts[index];
    if (!opt) return;
    const firstSeat = SEAT_MAP.get(opt.seatIds[0]);
    set({
      activeOptionIndex: index,
      selectedSeatId: opt.seatIds[0],
      cameraMode: flyToFirst ? "seat" : "orbit",
      cameraFocusTarget: firstSeat ? [firstSeat.x, firstSeat.eyeY, firstSeat.z] : null,
      liveAnnouncement: `Option ${index + 1}: ${opt.seatIds.join(" and ")}, Rs ${opt.totalPrice}.`,
    });
  },

  setVoiceState: (voiceState) => set({ voiceState }),
  setSpeechMuted: (speechMuted) => set({ speechMuted }),
  announce: (liveAnnouncement) => set({ liveAnnouncement }),
  openFeedbackModal: (feedbackModalSeatId) => set({ feedbackModalSeatId }),
  clearLastBooking: () => set({ lastBooking: null }),
  setCheckoutOpen: (checkoutOpen) => set({ checkoutOpen }),
  setCaptionMode: (captionMode) =>
    set({
      captionMode,
      liveAnnouncement: captionMode
        ? "Caption Mode enabled on the cinema screen."
        : "Caption Mode disabled.",
    }),
  setCompanionArrangement: (arr, flyToSeat = true) => {
    if (!arr) {
      set({ companionArrangement: null });
      return;
    }
    const hasWC = arr.assignments.some((a) => a.role === "wheelchair");
    const firstSeatId = arr.assignments[0]?.seatId ?? null;
    set((curr) => ({
      companionArrangement: arr,
      wheelchair: hasWC ? true : curr.wheelchair,
      selectedSeatId: firstSeatId ?? curr.selectedSeatId,
      cameraMode: flyToSeat && firstSeatId ? "seat" : curr.cameraMode,
      cameraMoveNonce: flyToSeat && firstSeatId ? curr.cameraMoveNonce + 1 : curr.cameraMoveNonce,
      liveAnnouncement: `CompanionSync matched ${arr.summary}. Total Rs ${arr.totalPrice}.`,
    }));
  },

  recomputeOptions: () => {
    const st = get();
    const res = computeRankFromState(st);
    set({
      options: res.options.slice(0, 5),
      activeOptionIndex: 0,
      rankReason: res.reason,
      rankSuggestion: res.suggestion,
    });
  },

  fetchHealth: async () => {
    try {
      const r = await fetch("/api/health");
      if (!r.ok) return;
      const data = await r.json();
      set({
        geminiConfigured: Boolean(data.geminiConfigured),
        holdSeconds: Number(data.holdSeconds || 600),
        serverTimeOffset: Number(data.serverTime || Date.now()) - Date.now(),
      });
    } catch {
      // ignore transient network errors
    }
  },

  fetchState: async () => {
    const { show, sessionId, activeHold } = get();
    try {
      const r = await fetch(`/api/state?show=${encodeURIComponent(show)}`);
      if (!r.ok) return;
      const data = await r.json();
      const serverTimeOffset = Number(data.serverTime || Date.now()) - Date.now();
      const held: HeldSeatInfo[] = data.held ?? [];
      const myHeld = held.filter((h) => h.sessionId === sessionId);

      let nextActiveHold = activeHold;
      if (activeHold && activeHold.show === show) {
        if (myHeld.length === 0) {
          nextActiveHold = null;
        }
      }

      set({
        booked: data.booked ?? [],
        held,
        feedback: data.feedback ?? {},
        serverTimeOffset,
        holdSeconds: Number(data.holdSeconds || get().holdSeconds),
        activeHold: nextActiveHold,
      });
      get().recomputeOptions();
    } catch {
      // ignore transient polling error
    }
  },

  holdSeats: async (seatIds) => {
    const { sessionId, show, needs, stepFree, wheelchair } = get();
    set({ holdError: null });
    try {
      const r = await fetch("/api/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          show,
          seatIds,
          needs,
          stepFree,
          wheelchair,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = data.error || "Could not hold seats.";
        set({ holdError: msg, liveAnnouncement: msg });
        await get().fetchState();
        return false;
      }
      set({
        activeHold: {
          holdId: data.holdId,
          show: data.show,
          seatIds: data.seatIds,
          total: data.total,
          expiresAt: data.expiresAt,
        },
        checkoutOpen: true,
        serverTimeOffset: Number(data.serverTime || Date.now()) - Date.now(),
        holdError: null,
        liveAnnouncement: `Held ${data.seatIds.join(" and ")} for 10 minutes. Total Rs ${data.total}.`,
      });
      await get().fetchState();
      return true;
    } catch {
      set({ holdError: "Network error while holding seats." });
      return false;
    }
  },

  releaseHold: async () => {
    const { activeHold, sessionId } = get();
    if (!activeHold) return;
    try {
      await fetch(`/api/hold/${encodeURIComponent(activeHold.holdId)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } finally {
      set({
        activeHold: null,
        holdError: null,
        liveAnnouncement: "Seat hold cancelled. Seats are available again.",
      });
      await get().fetchState();
    }
  },

  confirmHold: async () => {
    const { activeHold, sessionId } = get();
    if (!activeHold) return false;
    set({ holdError: null });
    try {
      const r = await fetch("/api/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          holdId: activeHold.holdId,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = data.error || "Could not confirm booking.";
        set({
          holdError: msg,
          activeHold: r.status === 410 ? null : activeHold,
          liveAnnouncement: msg,
        });
        await get().fetchState();
        return false;
      }
      set({
        activeHold: null,
        lastBooking: {
          bookingId: data.bookingId,
          show: data.show,
          seatIds: data.seatIds,
          total: data.total,
          notice: data.notice || "Demo booking. No payment taken.",
        },
        liveAnnouncement: `Demo booking ${data.bookingId} confirmed for ${data.seatIds.join(" and ")}.`,
      });
      await get().fetchState();
      return true;
    } catch {
      set({ holdError: "Network error while confirming booking." });
      return false;
    }
  },

  submitFeedback: async (seatId, stars, tags) => {
    const { sessionId } = get();
    try {
      const r = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, seatId, stars, tags }),
      });
      const data = await r.json();
      if (!r.ok) return false;
      set({
        feedback: data.feedback ?? get().feedback,
        feedbackModalSeatId: null,
        liveAnnouncement: `Saved ${stars}-star rating for seat ${seatId}. New rating is ${Number(data.displayRating).toFixed(1)} from ${data.count} visitor${data.count === 1 ? "" : "s"}.`,
      });
      get().recomputeOptions();
      return true;
    } catch {
      return false;
    }
  },

  sendAgentMessage: async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const st = get();
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    const history = st.messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    set({
      messages: [...st.messages, userMsg],
      agentLoading: true,
      agentError: null,
    });

    try {
      const r = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: st.sessionId,
          show: st.show,
          message: trimmed,
          history,
          currentPrefs: {
            seatCount: st.seatCount,
            maxTotal: st.maxTotal,
            mode: st.mode,
            needs: st.needs,
            stepFree: st.stepFree,
            wheelchair: st.wheelchair,
            audioDescription: st.audioDescription,
            captions: st.captions,
          },
          currentOptionIndex: st.activeOptionIndex,
          selectedSeatId: st.selectedSeatId,
        }),
      });

      const data = await r.json();
      if (!r.ok) {
        const errMsg =
          data.message || data.error || "The assistant is busy. Use the filters below.";
        if (data.error === "GEMINI_NOT_CONFIGURED") {
          set({ geminiConfigured: false });
        }
        set({
          agentLoading: false,
          agentError: errMsg,
          liveAnnouncement: errMsg,
        });
        return null;
      }

      const botMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: data.reply,
      };

      const prefs = data.preferences ?? {};
      const nextShow: ShowTime = prefs.showTime ?? st.show;
      const nextOptions: SeatGroupOption[] =
        Array.isArray(data.options) && data.options.length > 0
          ? data.options
          : st.options;
      const nextIndex: number =
        typeof data.activeOptionIndex === "number" ? data.activeOptionIndex : 0;

      let cameraFocusTarget = st.cameraFocusTarget;
      let selectedSeatId = st.selectedSeatId;
      let nextCameraMode = st.cameraMode;
      if (data.focusSeatId) {
        const fs = SEAT_MAP.get(data.focusSeatId);
        if (fs) {
          cameraFocusTarget = [fs.x, fs.eyeY, fs.z];
          selectedSeatId = fs.id;
          nextCameraMode = "seat";
        }
      }

      set((curr) => ({
        messages: [...curr.messages, botMsg],
        agentLoading: false,
        agentError: null,
        show: nextShow,
        seatCount: prefs.seatCount ?? curr.seatCount,
        maxTotal: prefs.maxTotal !== undefined ? prefs.maxTotal : curr.maxTotal,
        mode: prefs.mode ?? curr.mode,
        needs: Array.isArray(prefs.needs) ? prefs.needs : curr.needs,
        stepFree: prefs.stepFree !== undefined ? prefs.stepFree : curr.stepFree,
        wheelchair: prefs.wheelchair !== undefined ? prefs.wheelchair : curr.wheelchair,
        audioDescription:
          prefs.audioDescription !== undefined
            ? prefs.audioDescription
            : curr.audioDescription,
        captions: prefs.captions !== undefined ? prefs.captions : curr.captions,
        options:
          data.reason
            ? []
            : nextOptions,
        activeOptionIndex: nextIndex,
        rankReason: data.reason ?? null,
        rankSuggestion: data.suggestion ?? null,
        cameraFocusTarget,
        selectedSeatId,
        cameraMode: nextCameraMode,
        cameraMoveNonce: data.focusSeatId ? curr.cameraMoveNonce + 1 : curr.cameraMoveNonce,
        activeHold: data.hold
          ? {
              holdId: data.hold.holdId,
              show: data.hold.show,
              seatIds: data.hold.seatIds,
              total: data.hold.total,
              expiresAt: data.hold.expiresAt,
            }
          : data.holdReleased
          ? null
          : curr.activeHold,
        checkoutOpen: data.hold ? true : data.holdReleased ? false : curr.checkoutOpen,
        liveAnnouncement: data.reply,
      }));

      if (data.hold || data.holdReleased || nextShow !== st.show) {
        await get().fetchState();
      }
      return data.reply as string;
    } catch {
      const msg = "The assistant is busy. Use the filters below.";
      set({
        agentLoading: false,
        agentError: msg,
        liveAnnouncement: msg,
      });
      return null;
    }
  },

  resetDemo: async () => {
    await fetch("/api/reset", { method: "POST" });
    set({
      activeHold: null,
      lastBooking: null,
      holdError: null,
      selectedSeatId: null,
      cameraMode: "orbit",
      cameraFocusTarget: null,
      messages: [],
      needs: [],
      stepFree: false,
      wheelchair: false,
      maxTotal: null,
      mode: "match",
      seatCount: 2,
      liveAnnouncement: "Demo data restored.",
    });
    await get().fetchState();
  },
}));
