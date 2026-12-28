import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SlidersHorizontal,
  X,
  Send,
  Mic,
  MicOff,
  Lock,
  ArrowLeft,
  Star,
  Volume2,
  VolumeX,
  Subtitles,
} from "lucide-react";
import { SEATS, getSeatComfortSpecs } from "../shared/hall.ts";
import { evaluateCaptionVisibility, evaluateSeat } from "../shared/rating.ts";
import { useStore } from "./store.ts";
import { Landing } from "./components/Landing.tsx";
import { OpeningIntro } from "./components/OpeningIntro.tsx";
import { Logo } from "./components/Logo.tsx";
import { ShowPicker } from "./components/ShowPicker.tsx";
import { Toggles } from "./components/Toggles.tsx";
import { Needs } from "./components/Needs.tsx";
import { Options } from "./components/Options.tsx";
import { CompanionSync } from "./components/CompanionSync.tsx";
import { HoldBar } from "./components/HoldBar.tsx";
import { Listen } from "./components/Listen.tsx";
import { Read } from "./components/Read.tsx";
import { Feedback } from "./components/Feedback.tsx";
import { CineverseTheatre } from "./three/CineverseTheatre.tsx";
import { ConcertExperience } from "./components/ConcertExperience.tsx";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

function playCue(freq: number, durationMs = 95) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    window.setTimeout(() => void ctx.close(), durationMs + 50);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export default function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"filters" | "companion">("filters");
  const [draft, setDraft] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const submittedRef = useRef(false);

  const page = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const focusAgentOnEnter = useStore((s) => s.focusAgentOnEnter);
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const show = useStore((s) => s.show);
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraMode = useStore((s) => s.cameraMode);
  const selectSeat = useStore((s) => s.selectSeat);
  const setCameraMode = useStore((s) => s.setCameraMode);
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const feedback = useStore((s) => s.feedback);
  const messages = useStore((s) => s.messages);
  const agentLoading = useStore((s) => s.agentLoading);
  const agentError = useStore((s) => s.agentError);
  const geminiConfigured = useStore((s) => s.geminiConfigured);
  const sendAgentMessage = useStore((s) => s.sendAgentMessage);
  const holdSeats = useStore((s) => s.holdSeats);
  const openFeedbackModal = useStore((s) => s.openFeedbackModal);
  const voiceState = useStore((s) => s.voiceState);
  const setVoiceState = useStore((s) => s.setVoiceState);
  const speechMuted = useStore((s) => s.speechMuted);
  const setSpeechMuted = useStore((s) => s.setSpeechMuted);
  const captionMode = useStore((s) => s.captionMode);
  const setCaptionMode = useStore((s) => s.setCaptionMode);
  const liveAnnouncement = useStore((s) => s.liveAnnouncement);
  const announce = useStore((s) => s.announce);
  const fetchHealth = useStore((s) => s.fetchHealth);
  const fetchState = useStore((s) => s.fetchState);

  useEffect(() => {
    void fetchHealth();
    void fetchState();
    const id = window.setInterval(() => {
      if (!document.hidden) void fetchState();
    }, 3000);
    return () => window.clearInterval(id);
  }, [fetchHealth, fetchState]);

  useEffect(() => {
    if (page === "hall" && focusAgentOnEnter && inputRef.current) {
      inputRef.current.focus();
      setPage("hall", false);
    }
  }, [page, focusAgentOnEnter, setPage]);

  const submitSpokenText = useCallback(
    async (spoken: string) => {
      const clean = spoken.trim();
      if (!clean || submittedRef.current) return;
      submittedRef.current = true;
      setLiveTranscript("");
      setDraft("");
      playCue(660, 90);
      setVoiceState("thinking");
      const reply = await sendAgentMessage(clean);
      playCue(840, 110);
      setVoiceState("idle");
      if (reply && !useStore.getState().speechMuted && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
      }
    },
    [sendAgentMessage, setVoiceState]
  );

  const stopVoice = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setLiveTranscript("");
    setVoiceState("idle");
  }, [setVoiceState]);

  const toggleVoice = useCallback(() => {
    if (voiceState === "listening") {
      // Stop and submit whatever was captured so far
      const captured = (finalTranscriptRef.current || liveTranscript).trim();
      stopVoice();
      if (captured) {
        void submitSpokenText(captured);
      }
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      const msg = "Voice recognition is not supported in this browser. Try Chrome or Edge, or type below.";
      setVoiceError(msg);
      announce(msg);
      inputRef.current?.focus();
      return;
    }
    if (geminiConfigured === false) {
      const msg = "Set GEMINI_API_KEY in .env to use voice chat, or open Filters.";
      setVoiceError(msg);
      announce(msg);
      setDrawerOpen(true);
      return;
    }

    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceError(null);
    setLiveTranscript("");
    setDraft("");
    finalTranscriptRef.current = "";
    submittedRef.current = false;

    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    playCue(520, 95);
    setVoiceState("listening");
    announce("Listening. Speak your seat request.");

    rec.onresult = (e) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const txt = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalChunk += txt;
        } else {
          interimChunk += txt;
        }
      }
      const combined = (finalChunk + interimChunk).trim();
      finalTranscriptRef.current = combined;
      setLiveTranscript(combined);
      setDraft(combined);

      if (finalChunk.trim() && !interimChunk.trim()) {
        recRef.current = null;
        void submitSpokenText(finalChunk.trim());
      }
    };

    rec.onerror = (e) => {
      recRef.current = null;
      setVoiceState("idle");
      setLiveTranscript("");
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setVoiceError("Microphone permission was denied. Allow mic access in your browser bar.");
      } else if (e.error === "no-speech") {
        setVoiceError("Didn't catch that. Tap the mic or press Space and speak clearly.");
      } else if (e.error !== "aborted") {
        setVoiceError("Voice input had a hiccup. Try again or type below.");
      }
    };

    rec.onend = () => {
      recRef.current = null;
      const captured = finalTranscriptRef.current.trim();
      if (captured && !submittedRef.current) {
        void submitSpokenText(captured);
      } else if (useStore.getState().voiceState === "listening") {
        setVoiceState("idle");
        setLiveTranscript("");
      }
    };

    try {
      rec.start();
    } catch {
      recRef.current = null;
      setVoiceState("idle");
      setVoiceError("Could not start microphone. Please try again.");
    }
  }, [
    voiceState,
    liveTranscript,
    stopVoice,
    submitSpokenText,
    geminiConfigured,
    announce,
    setVoiceState,
  ]);

  // Clean up speech recognition & synthesis on unmount
  useEffect(() => {
    return () => {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Space to toggle voice, Escape to exit seat view / stop voice
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopVoice();
        if (cameraMode === "seat") setCameraMode("orbit");
        if (drawerOpen) setDrawerOpen(false);
        return;
      }
      if (e.code === "Space" && !e.repeat && page === "hall") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          tag === "BUTTON" ||
          tag === "A"
        ) {
          return;
        }
        e.preventDefault();
        toggleVoice();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, cameraMode, drawerOpen, stopVoice, setCameraMode, toggleVoice]);

  const selectedEval = useMemo(
    () =>
      selectedSeatId
        ? evaluateSeat(selectedSeatId, { needs, stepFree, wheelchair }, feedback)
        : null,
    [selectedSeatId, needs, stepFree, wheelchair, feedback]
  );

  const selectedSpecs = useMemo(
    () => (selectedEval ? getSeatComfortSpecs(selectedEval.seat) : null),
    [selectedEval]
  );

  const captionEval = useMemo(
    () =>
      captionMode && selectedSeatId
        ? evaluateCaptionVisibility(selectedSeatId, feedback)
        : null,
    [captionMode, selectedSeatId, feedback]
  );

  const activeOpt = options[activeOptionIndex] ?? options[0];
  const groupToHold = useMemo(
    () =>
      selectedSeatId && activeOpt?.seatIds.includes(selectedSeatId)
        ? activeOpt.seatIds
        : selectedSeatId
        ? [selectedSeatId]
        : activeOpt?.seatIds ?? [],
    [selectedSeatId, activeOpt]
  );

  const { lastUserMsg, lastReply } = useMemo(() => {
    let u = null;
    let a = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (!a && messages[i].role === "assistant") a = messages[i];
      if (!u && messages[i].role === "user") u = messages[i];
      if (u && a) break;
    }
    return { lastUserMsg: u, lastReply: a };
  }, [messages]);

  if (page === "concert") {
    return <ConcertExperience />;
  }

  if (page === "landing") {
    return (
      <>
        <OpeningIntro />
        <Landing />
      </>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || agentLoading || geminiConfigured === false) return;
    if (voiceState === "listening") stopVoice();
    setVoiceError(null);
    const t = draft;
    setDraft("");
    await sendAgentMessage(t);
  };

  const displayError = voiceError || agentError;

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#050409] text-[#fbeee2]">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Full-bleed viewport: Original Cineverse 3D Theatre, Listen, or Read */}
      <main className="w-full h-full">
        <h1 className="sr-only">Cin-eye-ma 3D Cinema</h1>
        {tab === "3d" && <CineverseTheatre />}
        {tab === "listen" && <div className="h-full pt-16 pb-24"><Listen /></div>}
        {tab === "read" && <div className="h-full pt-16 pb-24"><Read /></div>}
      </main>

      {/* Minimal translucent top bar (only 3 clean controls) */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 p-3 sm:p-4 flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#100b11]/85 backdrop-blur-md border border-[#ffd6aa]/20 rounded-2xl px-3.5 py-2">
          <button
            type="button"
            onClick={() => setPage("landing")}
            className="cursor-pointer"
            title="Home"
          >
            <Logo className="text-lg" />
          </button>
          <span className="text-xs text-[#e5c7b0] border-l border-[#ffd6aa]/20 pl-3">
            Jailer 2 • {show}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Explore mode"
            className="inline-flex bg-[#100b11]/85 backdrop-blur-md border border-[#ffd6aa]/20 rounded-2xl p-1"
          >
            {(["3d", "listen", "read"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`min-h-[38px] px-3.5 rounded-xl text-sm font-medium capitalize transition-colors cursor-pointer ${
                  tab === t
                    ? "bg-[#f0a63c] text-[#140c0f] font-semibold"
                    : "text-[#e8d6c9] hover:text-white"
                }`}
              >
                {t === "3d" ? "3D" : t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCaptionMode(!captionMode)}
            aria-pressed={captionMode}
            title="Toggle 3D screen captions & visibility check"
            className={`min-h-[44px] px-3.5 rounded-2xl backdrop-blur-md border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              captionMode
                ? "bg-[#6D1528] border-[#D6B477] text-[#F4EFE7]"
                : "bg-[#100b11]/85 hover:bg-[#1e1420] border-[#ffd6aa]/25 text-[#fbeee2]"
            }`}
          >
            <Subtitles className="w-4 h-4 text-[#D6B477]" aria-hidden="true" />
            Captions
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            className="min-h-[44px] px-4 rounded-2xl bg-[#100b11]/85 hover:bg-[#1e1420] backdrop-blur-md border border-[#ffd6aa]/25 text-sm font-medium text-[#fbeee2] inline-flex items-center gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#f0a63c]" aria-hidden="true" />
            Filters
          </button>
        </div>
      </header>

      {/* Active hold countdown pill & Checkout / Digital Ticket modals */}
      <HoldBar />

      {/* Clean floating bottom bar (live speech-to-text + seat info + search input) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-24px)] max-w-2xl space-y-2">
        {/* Live speech-to-text transcript banner while listening */}
        {voiceState === "listening" && (
          <div
            role="status"
            aria-live="polite"
            className="bg-[#1b1218]/95 backdrop-blur-md border border-[#f0a63c]/60 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full bg-[#f0a63c] animate-pulse shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm text-[#fbeee2] truncate">
                {liveTranscript ? (
                  <>
                    <span className="text-[#f0a63c] font-medium">You&apos;re saying: </span>
                    &ldquo;{liveTranscript}&rdquo;
                  </>
                ) : (
                  <span className="text-[#e8d6c9]">Listening… speak your seat request now</span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleVoice}
              className="text-xs px-2.5 py-1 rounded-lg bg-[#f0a63c] text-[#140c0f] font-semibold shrink-0 cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {/* Compact seat + spoken/typed query + assistant reply pill */}
        {(agentLoading || selectedEval || lastReply || displayError) && (
          <div className="bg-[#100b11]/90 backdrop-blur-md border border-[#ffd6aa]/25 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm space-y-0.5 min-w-0 flex-1">
              {agentLoading ? (
                <div className="space-y-0.5">
                  {lastUserMsg && (
                    <div className="text-xs text-[#cbb5a6]">
                      You asked: <span className="text-[#fbeee2]">&ldquo;{lastUserMsg.text}&rdquo;</span>
                    </div>
                  )}
                  <span className="text-[#f0a63c] animate-pulse font-medium block">
                    Finding your best seat with Gemini…
                  </span>
                </div>
              ) : displayError ? (
                <span className="text-[#fca5a5]">{displayError}</span>
              ) : selectedEval ? (
                <>
                  {lastUserMsg && (
                    <div className="text-xs text-[#b79ea9]">
                      You asked: <span className="text-[#e8d6c9]">&ldquo;{lastUserMsg.text}&rdquo;</span>
                    </div>
                  )}
                  <div className="font-semibold text-[#fbeee2]">
                    Seat {selectedEval.seat.id} •{" "}
                    <span className="text-[#f0a63c]">
                      {selectedEval.displayRating.toFixed(1)} ★
                    </span>{" "}
                    • Rs {selectedEval.price}
                    {selectedEval.seat.steps === 0 ? " • Step-free" : ` • ${selectedEval.seat.steps} steps`}
                  </div>
                  {selectedSpecs && (
                    <div className="text-xs text-[#cbb5a6]">
                      View {Math.round(selectedEval.view)} • Audio {Math.round(selectedEval.acoustic)} • Comfort {selectedSpecs.comfortScore} • Legroom {selectedSpecs.legroomCm}cm • Exit/Entrance {selectedSpecs.distanceFromExitM}m
                      {selectedEval.metrics.blockedByPillar ? " • Partly blocked by pillar" : ""}
                    </div>
                  )}
                  {captionEval && (
                    <div className="mt-1 px-2.5 py-1.5 bg-[#18131a] border border-[#D6B477]/40 text-xs space-y-0.5">
                      <span className="font-semibold text-[#D6B477]">
                        Caption visibility: {captionEval.assessment}
                      </span>
                      <span className="text-[#e8d6c9] block">{captionEval.explanation}</span>
                    </div>
                  )}
                  {lastReply && (
                    <div className="text-xs text-[#e8d6c9] pt-0.5">{lastReply.text}</div>
                  )}
                </>
              ) : (
                <div className="space-y-0.5">
                  {lastUserMsg && (
                    <div className="text-xs text-[#b79ea9]">
                      You asked: <span className="text-[#e8d6c9]">&ldquo;{lastUserMsg.text}&rdquo;</span>
                    </div>
                  )}
                  <span className="text-[#fbeee2]">{lastReply?.text}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {groupToHold.length > 0 && (
                <button
                  type="button"
                  onClick={() => void holdSeats(groupToHold)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Hold {groupToHold.join(", ")}
                </button>
              )}
              {selectedEval && (
                <button
                  type="button"
                  onClick={() => openFeedbackModal(selectedEval.seat.id)}
                  title="Demo: rating without a visit"
                  className="min-h-[40px] px-3 rounded-xl bg-[#241822] hover:bg-[#332230] border border-[#ffd6aa]/25 text-xs text-[#f0a63c] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5" aria-hidden="true" />
                  Rate
                </button>
              )}
              {cameraMode === "seat" && (
                <button
                  type="button"
                  onClick={() => setCameraMode("orbit")}
                  className="min-h-[40px] px-3 rounded-xl bg-[#241822] hover:bg-[#332230] border border-[#ffd6aa]/25 text-sm text-[#fbeee2] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Whole hall
                </button>
              )}
            </div>
          </div>
        )}

        {/* Single clean bottom input + voice + seat picker bar */}
        <form
          onSubmit={handleSend}
          className="bg-[#100b11]/90 backdrop-blur-md border border-[#ffd6aa]/25 rounded-2xl p-2 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={voiceState === "listening" ? "Stop listening" : "Start voice booking"}
            aria-pressed={voiceState === "listening"}
            title="Start voice booking (Space)"
            className={`min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              voiceState === "listening"
                ? "bg-[#f0a63c] text-[#140c0f] ring-2 ring-[#f0a63c]/50"
                : "bg-[#2a1b24] hover:bg-[#3b2633] text-[#fbeee2]"
            }`}
          >
            {voiceState === "listening" ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !speechMuted;
              setSpeechMuted(next);
              if (next && "speechSynthesis" in window) window.speechSynthesis.cancel();
            }}
            aria-label={speechMuted ? "Turn voice replies on" : "Turn voice replies off"}
            title={speechMuted ? "Voice replies muted" : "Voice replies on"}
            className="min-h-[44px] min-w-[40px] rounded-xl bg-[#20161e] hover:bg-[#2f202c] text-[#e8d6c9] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {speechMuted ? <VolumeX className="w-4 h-4 text-[#89858A]" /> : <Volume2 className="w-4 h-4 text-[#f0a63c]" />}
          </button>

          <label htmlFor="quick-seat-select" className="sr-only">
            Choose a seat
          </label>
          <select
            id="quick-seat-select"
            value={selectedSeatId ?? ""}
            onChange={(e) => selectSeat(e.target.value || null, true)}
            className="min-h-[44px] px-2.5 rounded-xl bg-[#2a1b24] border border-[#ffd6aa]/30 text-sm text-[#fbeee2] shrink-0"
          >
            <option value="">Seat</option>
            {SEATS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id}
              </option>
            ))}
          </select>

          <label htmlFor="agent-bar-input" className="sr-only">
            Ask Gemini for seats
          </label>
          <input
            id="agent-bar-input"
            ref={inputRef}
            type="text"
            maxLength={500}
            value={draft}
            disabled={agentLoading || geminiConfigured === false}
            onChange={(e) => {
              setVoiceError(null);
              setDraft(e.target.value);
            }}
            placeholder={
              geminiConfigured === false
                ? "Add GEMINI_API_KEY in .env for AI chat, or use Filters"
                : voiceState === "listening"
                ? "Listening… your words will appear here"
                : 'Ask or press Space… e.g. "seats near exit"'
            }
            className="flex-1 min-h-[44px] bg-transparent px-2 text-sm text-[#fbeee2] placeholder:text-[#a8909c] focus:outline-none disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={agentLoading || geminiConfigured === false || !draft.trim()}
            aria-label="Send"
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Collapsible slide-over Filters & Options drawer (hidden by default!) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-md h-full bg-[#110b13] border-l border-[#3a2430] overflow-y-auto p-5 space-y-5"
            role="dialog"
            aria-label="Seat filters and options"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex border border-[#3a2430] bg-[#18111b]">
                <button
                  type="button"
                  onClick={() => setDrawerTab("filters")}
                  className={`min-h-[40px] px-4 text-sm font-semibold cursor-pointer ${
                    drawerTab === "filters"
                      ? "bg-[#6D1528] text-[#F4EFE7]"
                      : "text-[#cbb8c2] hover:text-white"
                  }`}
                >
                  Filters
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab("companion")}
                  className={`min-h-[40px] px-4 text-sm font-semibold cursor-pointer ${
                    drawerTab === "companion"
                      ? "bg-[#6D1528] text-[#F4EFE7]"
                      : "text-[#cbb8c2] hover:text-white"
                  }`}
                >
                  CompanionSync
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#26192a] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {drawerTab === "filters" ? (
              <>
                <ShowPicker />
                <Toggles />
                <Needs />
                <Options />
              </>
            ) : (
              <CompanionSync onCloseDrawer={() => setDrawerOpen(false)} />
            )}

            <p className="text-xs text-[#a58e9b] text-center pt-2">
              Powered by Google Gemini
            </p>
          </div>
        </div>
      )}

      <Feedback />
    </div>
  );
}
