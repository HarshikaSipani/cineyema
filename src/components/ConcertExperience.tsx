import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Send,
  Lock,
  Headphones,
  ArrowLeftRight,
  X,
} from "lucide-react";
import { Scene as ConcertScene } from "../../concert/src/three/Scene";
import { ViewportHUD } from "../../concert/src/components/ViewportHUD";
import { AVAILABLE_SEATS } from "../../concert/shared/hall";
import { useVenueStore } from "../../concert/src/store";
import { useStore } from "../store.ts";
import { ConcertAudioEngine, type ConcertAcousticsDSP } from "./ConcertAudioEngine.ts";

interface ConcertSeatData {
  id: string;
  sectionName: string;
  row: string;
  number: number;
  price: number;
  available: boolean;
  viewingAngle: number;
  distanceFromScreen: number;
  soundScore: number;
  stepsRequired: number;
  captionVisibility: number;
  rating: number;
  acoustics: ConcertAcousticsDSP;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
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
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

const FANPIT_DSP: Record<"vip-fanpit" | "arr-fanpit", ConcertAcousticsDSP> = {
  "vip-fanpit": {
    directDelayMs: 26.6,
    stereoPan: 0,
    directGainDb: 0,
    bassGainDb: 2.9,
    lowPassHz: 15860,
    reverbWetMix: 0.26,
  },
  "arr-fanpit": {
    directDelayMs: 51.6,
    stereoPan: 0,
    directGainDb: -1.5,
    bassGainDb: 0.9,
    lowPassHz: 13950,
    reverbWetMix: 0.35,
  },
};

export function ConcertExperience() {
  const setPage = useStore((s) => s.setPage);
  const sessionId = useStore((s) => s.sessionId);
  const speechMuted = useStore((s) => s.speechMuted);
  const setSpeechMuted = useStore((s) => s.setSpeechMuted);

  const mode = useVenueStore((s) => s.mode);
  const activeSeatId = useVenueStore((s) => s.activeSeatId);
  const activeFanpitId = useVenueStore((s) => s.activeFanpitId);
  const enterSeatView = useVenueStore((s) => s.enterSeatView);
  const enterFanpitView = useVenueStore((s) => s.enterFanpitView);
  const resetOrbitView = useVenueStore((s) => s.resetOrbitView);

  const [seatData, setSeatData] = useState<ConcertSeatData | null>(null);
  const [audioOn, setAudioOn] = useState(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [previewVolume, setPreviewVolume] = useState(0.7);
  const [previewDuration, setPreviewDuration] = useState<number>(10); // 5, 10, 20, or 0 (continuous)
  const [pinnedSeat, setPinnedSeat] = useState<{
    id: string;
    label: string;
    soundScore: number;
    rating: number;
    dsp: ConcertAcousticsDSP;
  } | null>(null);
  const [playingSlot, setPlayingSlot] = useState<"current" | "pinned">("current");
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  const [agentReply, setAgentReply] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);

  const audioRef = useRef<ConcertAudioEngine | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef("");
  const submittedRef = useRef(false);

  // Sample of seats across every section for the quick Seat dropdown
  const seatDropdownOptions = useMemo(() => AVAILABLE_SEATS.slice(0, 180), []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/concert/seat/${encodeURIComponent(activeSeatId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setSeatData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeSeatId]);

  const currentDsp: ConcertAcousticsDSP | null =
    mode === "fanpit"
      ? FANPIT_DSP[activeFanpitId]
      : seatData?.acoustics ?? null;

  const activeAcousticLabel =
    mode === "fanpit"
      ? activeFanpitId === "vip-fanpit"
        ? "VIP Fanpit"
        : "ARR Fanpit"
      : seatData
      ? `${seatData.sectionName} (${seatData.id})`
      : activeSeatId;

  const activeSoundScore =
    mode === "fanpit"
      ? activeFanpitId === "vip-fanpit"
        ? 85
        : 99
      : seatData?.soundScore ?? 80;

  const activeVisualRating =
    mode === "fanpit"
      ? activeFanpitId === "vip-fanpit"
        ? 4.5
        : 4.8
      : seatData?.rating ?? 4.0;

  useEffect(() => {
    if (audioOn && audioRef.current) {
      const targetDsp =
        playingSlot === "pinned" && pinnedSeat ? pinnedSeat.dsp : currentDsp;
      if (targetDsp) audioRef.current.update(targetDsp);
    }
  }, [audioOn, currentDsp, playingSlot, pinnedSeat]);

  useEffect(() => {
    audioRef.current?.setVolume(previewVolume);
  }, [previewVolume]);

  useEffect(() => {
    return () => {
      audioRef.current?.stop();
      recRef.current?.abort();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const playDspSlot = (slot: "current" | "pinned") => {
    const dsp = slot === "pinned" && pinnedSeat ? pinnedSeat.dsp : currentDsp;
    if (!dsp) return;
    if (!audioRef.current) audioRef.current = new ConcertAudioEngine();
    setPlayingSlot(slot);
    setAudioPanelOpen(true);
    setAudioOn(true);
    audioRef.current.start(dsp, {
      volume: previewVolume,
      durationSec: previewDuration === 0 ? null : previewDuration,
      onAutoStop: () => setAudioOn(false),
    });
  };

  const toggleAudio = () => {
    if (audioOn) {
      audioRef.current?.stop();
      setAudioOn(false);
      return;
    }
    playDspSlot("current");
  };

  const pinCurrentForCompare = () => {
    if (!currentDsp) return;
    setPinnedSeat({
      id: mode === "fanpit" ? activeFanpitId : activeSeatId,
      label: activeAcousticLabel,
      soundScore: activeSoundScore,
      rating: activeVisualRating,
      dsp: currentDsp,
    });
    setAudioPanelOpen(true);
  };

  const quickCompareContrast = () => {
    // Instantly load a high-contrast reference seat so A/B difference is immediately audible
    const isRear = activeSoundScore < 75;
    setPinnedSeat(
      isRear
        ? {
            id: "VD-A7",
            label: "VIP Deck (VD-A7)",
            soundScore: 99,
            rating: 4.8,
            dsp: {
              directDelayMs: 63,
              stereoPan: 0,
              directGainDb: -1.2,
              bassGainDb: 1.8,
              lowPassHz: 15600,
              reverbWetMix: 0.24,
            },
          }
        : {
            id: "C-J2",
            label: "Stand C Rear (C-J2)",
            soundScore: 61,
            rating: 3.4,
            dsp: {
              directDelayMs: 105.5,
              stereoPan: -0.39,
              directGainDb: -8.2,
              bassGainDb: -2.5,
              lowPassHz: 6800,
              reverbWetMix: 0.62,
            },
          }
    );
    setAudioPanelOpen(true);
  };

  const describeAcoustics = (dsp: ConcertAcousticsDSP) => {
    const clarity = dsp.lowPassHz >= 13500 ? "Crisp highs" : dsp.lowPassHz >= 10500 ? "Balanced highs" : "Soft distant highs";
    const bass = dsp.bassGainDb >= 1 ? "Punchy bass" : dsp.bassGainDb >= -0.5 ? "Even bass" : "Lighter bass";
    const space = dsp.reverbWetMix <= 0.32 ? "Direct & tight" : dsp.reverbWetMix <= 0.48 ? "Warm hall" : "Spacious echo";
    return `${clarity} • ${bass} • ${space}`;
  };

  const askConcertAgent = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (!clean) return;
      setLastAsked(clean);
      setLoading(true);
      try {
        const r = await fetch("/api/concert/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            message: clean,
            activeSeatId,
          }),
        });
        const data = await r.json();
        const reply = data.reply || data.message || "Here is your seat.";
        setAgentReply(reply);

        if (data.fanpitId === "vip-fanpit" || data.fanpitId === "arr-fanpit") {
          enterFanpitView(data.fanpitId);
        } else if (data.focusSeatId) {
          enterSeatView(data.focusSeatId);
        }

        if (!useStore.getState().speechMuted && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
        }
      } catch {
        setAgentReply("Could not reach the assistant. Try again or select a seat.");
      } finally {
        setLoading(false);
      }
    },
    [sessionId, activeSeatId, enterFanpitView, enterSeatView]
  );

  const toggleVoice = useCallback(() => {
    if (listening) {
      const captured = (finalRef.current || liveTranscript).trim();
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      setLiveTranscript("");
      if (captured && !submittedRef.current) {
        submittedRef.current = true;
        setDraft("");
        void askConcertAgent(captured);
      }
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setAgentReply("Voice recognition is not supported in this browser. Type your request below.");
      return;
    }

    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    finalRef.current = "";
    submittedRef.current = false;
    setLiveTranscript("");
    setDraft("");

    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;
    setListening(true);

    rec.onresult = (e) => {
      let fin = "";
      let inter = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? "";
        if (res.isFinal) fin += t;
        else inter += t;
      }
      const combined = (fin + inter).trim();
      finalRef.current = combined;
      setLiveTranscript(combined);
      setDraft(combined);

      if (fin.trim() && !inter.trim() && !submittedRef.current) {
        submittedRef.current = true;
        recRef.current = null;
        setListening(false);
        setLiveTranscript("");
        setDraft("");
        void askConcertAgent(fin.trim());
      }
    };

    rec.onerror = () => {
      recRef.current = null;
      setListening(false);
      setLiveTranscript("");
    };

    rec.onend = () => {
      recRef.current = null;
      const captured = finalRef.current.trim();
      setListening(false);
      setLiveTranscript("");
      if (captured && !submittedRef.current) {
        submittedRef.current = true;
        setDraft("");
        void askConcertAgent(captured);
      }
    };

    rec.start();
  }, [listening, liveTranscript, askConcertAgent]);

  const handleBookActive = async () => {
    setBookingBusy(true);
    try {
      const payload =
        mode === "fanpit"
          ? { sessionId, fanpitId: activeFanpitId, quantity: 1 }
          : { sessionId, seatIds: [activeSeatId] };

      const hRes = await fetch("/api/concert/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const hData = await hRes.json();
      if (!hRes.ok) {
        setAgentReply(hData.error || "Could not hold seat.");
        return;
      }
      const cRes = await fetch("/api/concert/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, holdId: hData.holdId }),
      });
      const cData = await cRes.json();
      if (!cRes.ok) {
        setAgentReply(cData.error || "Could not confirm booking.");
      } else {
        setAgentReply(`Confirmed ${cData.label} (${cData.bookingId}) • ₹${cData.total}`);
      }
    } finally {
      setBookingBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || loading) return;
    const t = draft;
    setDraft("");
    void askConcertAgent(t);
  };

  // Keep bottom AI bar above ViewportHUD's SeatRowDock/FanpitDock when in seat/fanpit view
  const bottomOffset = mode === "seat" || mode === "fanpit" ? "bottom-24" : "bottom-4";

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#080a10] text-[#f4f1ec]">
      {/* Exact Untouched 3D Grand Concert Arena */}
      <main className="relative h-full w-full overflow-hidden">
        <ConcertScene />
        <ViewportHUD />
      </main>

      {/* Top-Left Back to CinEyeMa Navigation */}
      <div className="fixed top-3.5 left-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            audioRef.current?.stop();
            setPage("landing");
          }}
          className="min-h-[38px] px-3.5 bg-[#111113]/90 hover:bg-[#6D1528] border border-[#D6B477]/40 text-xs font-semibold text-[#F4EFE7] inline-flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#D6B477]" aria-hidden="true" />
          Cin👁Ma Home
        </button>
        <button
          type="button"
          onClick={() => {
            audioRef.current?.stop();
            setPage("hall");
          }}
          className="min-h-[38px] px-3 bg-[#111113]/85 hover:bg-[#231922] border border-white/15 text-xs font-medium text-[#e8d6c9] backdrop-blur-md cursor-pointer"
        >
          Cinema Hall
        </button>
      </div>

      {/* Bottom-Right Seat-Specific Simulated Acoustic Preview & A/B Compare */}
      {audioPanelOpen && currentDsp && (
        <div
          role="region"
          aria-label="Seat acoustic preview controls"
          className="fixed bottom-4 right-4 z-40 w-[440px] max-w-[calc(100vw-32px)] bg-[#111113]/95 backdrop-blur-xl border border-[#D6B477]/45 p-4 space-y-3 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6B477] font-semibold">
                Simulated Spatial Acoustic Preview
              </p>
              <div className="text-sm font-bold text-[#F4EFE7]">
                {activeAcousticLabel} •{" "}
                <span className="text-[#D6B477]">Acoustic {activeSoundScore}%</span> • Visual{" "}
                {activeVisualRating.toFixed(1)} ★
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {audioOn && (
                <button
                  type="button"
                  onClick={toggleAudio}
                  className="px-2.5 py-1 bg-[#241822] border border-white/15 text-[11px] text-[#F4EFE7] cursor-pointer"
                >
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.stop();
                  setAudioOn(false);
                  setAudioPanelOpen(false);
                }}
                aria-label="Close acoustic preview"
                className="p-1 text-[#89858A] hover:text-[#F4EFE7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => playDspSlot("current")}
              className={`text-left p-3 border transition-colors cursor-pointer space-y-1.5 ${
                audioOn && playingSlot === "current"
                  ? "bg-[#2b1520] border-[#D6B477]"
                  : "bg-[#18161B] hover:bg-[#221b24] border-white/15"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider text-[#D6B477] font-semibold">
                  Seat A (Current)
                </span>
                <span className="text-xs font-bold text-[#F4EFE7]">
                  {activeSoundScore}% Sound
                </span>
              </div>
              <div className="text-sm font-bold text-[#F4EFE7] truncate">
                {activeAcousticLabel}
              </div>
              <div className="text-[11px] text-[#cbbdc5]">
                {describeAcoustics(currentDsp)}
              </div>
              <div className="h-1.5 w-full bg-[#2a252e]">
                <div
                  className="h-full bg-[#D6B477]"
                  style={{ width: `${activeSoundScore}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-[#D6B477] pt-0.5">
                {audioOn && playingSlot === "current" ? "● Listening to Seat A" : "▶ Listen to Seat A"}
              </div>
            </button>

            {pinnedSeat ? (
              <button
                type="button"
                onClick={() => playDspSlot("pinned")}
                className={`text-left p-3 border transition-colors cursor-pointer space-y-1.5 ${
                  audioOn && playingSlot === "pinned"
                    ? "bg-[#2b1520] border-[#D6B477]"
                    : "bg-[#18161B] hover:bg-[#221b24] border-white/15"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-[#D6B477] font-semibold">
                    Seat B (Compare)
                  </span>
                  <span className="text-xs font-bold text-[#F4EFE7]">
                    {pinnedSeat.soundScore}% Sound
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F4EFE7] truncate">
                  {pinnedSeat.label}
                </div>
                <div className="text-[11px] text-[#cbbdc5]">
                  {describeAcoustics(pinnedSeat.dsp)}
                </div>
                <div className="h-1.5 w-full bg-[#2a252e]">
                  <div
                    className="h-full bg-[#A52A43]"
                    style={{ width: `${pinnedSeat.soundScore}%` }}
                  />
                </div>
                <div className="text-[11px] font-semibold text-[#D6B477] pt-0.5">
                  {audioOn && playingSlot === "pinned" ? "● Listening to Seat B" : "▶ Listen to Seat B"}
                </div>
              </button>
            ) : (
              <div className="p-3 border border-dashed border-[#D6B477]/35 bg-[#161419] flex flex-col justify-between gap-2">
                <span className="text-xs text-[#cbbdc5]">
                  Compare this seat&apos;s sound side-by-side with another section.
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={quickCompareContrast}
                    className="min-h-[32px] px-2.5 bg-[#6D1528] hover:bg-[#A52A43] text-[11px] font-semibold text-[#F4EFE7] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3 h-3 text-[#D6B477]" aria-hidden="true" />
                    {activeSoundScore < 75 ? "Compare vs VIP Deck" : "Compare vs Rear Bowl"}
                  </button>
                  <button
                    type="button"
                    onClick={pinCurrentForCompare}
                    className="min-h-[32px] px-2.5 bg-[#1f1a24] hover:bg-[#2d2434] border border-white/15 text-[11px] text-[#e8d6c9] cursor-pointer"
                  >
                    Pin current
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cinema-style Floating Bottom AI Search + Speech-to-Text + Seat Selection Bar */}
      <div
        className={`fixed ${bottomOffset} left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-24px)] max-w-2xl space-y-2 transition-all`}
      >
        {listening && (
          <div className="bg-[#1b1218]/95 backdrop-blur-md border border-[#f0a63c]/60 rounded-2xl px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f0a63c] animate-pulse shrink-0" />
              <span className="text-sm text-[#fbeee2] truncate">
                {liveTranscript ? (
                  <>
                    <span className="text-[#f0a63c] font-medium">You&apos;re saying: </span>
                    &ldquo;{liveTranscript}&rdquo;
                  </>
                ) : (
                  "Listening… ask for any concert seat or fanpit"
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleVoice}
              className="text-xs px-2.5 py-1 rounded-lg bg-[#f0a63c] text-[#140c0f] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {(loading || agentReply || mode === "seat" || mode === "fanpit") && (
          <div className="bg-[#100b11]/90 backdrop-blur-md border border-[#ffd6aa]/25 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm space-y-0.5 min-w-0 flex-1">
              {loading ? (
                <span className="text-[#f0a63c] animate-pulse font-medium">
                  Finding your best concert seat with Gemini…
                </span>
              ) : (
                <>
                  {lastAsked && (
                    <div className="text-xs text-[#b79ea9]">
                      You asked: <span className="text-[#e8d6c9]">&ldquo;{lastAsked}&rdquo;</span>
                    </div>
                  )}
                  {seatData && mode !== "fanpit" && (
                    <div className="font-semibold text-[#fbeee2]">
                      {seatData.sectionName} ({seatData.id}) •{" "}
                      <span className="text-[#f0a63c]">{seatData.rating} ★</span> • ₹{seatData.price}
                      {" • "}Sound {seatData.soundScore}%
                    </div>
                  )}
                  {agentReply && (
                    <div className="text-xs text-[#e8d6c9]">{agentReply}</div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleAudio}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                  audioOn
                    ? "bg-[#f0a63c] text-[#140c0f] border-[#fde68a]"
                    : "bg-[#241822] hover:bg-[#332230] border-[#ffd6aa]/25 text-[#fbeee2]"
                }`}
              >
                <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                {audioOn ? "Stop preview" : "Hear from this seat"}
              </button>

              <button
                type="button"
                disabled={bookingBusy}
                onClick={() => void handleBookActive()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                {bookingBusy
                  ? "Booking…"
                  : mode === "fanpit"
                  ? "Book Fanpit"
                  : `Book ${activeSeatId}`}
              </button>

              {(mode === "seat" || mode === "fanpit") && (
                <button
                  type="button"
                  onClick={resetOrbitView}
                  className="min-h-[38px] px-3 rounded-xl bg-[#241822] hover:bg-[#332230] border border-[#ffd6aa]/25 text-xs text-[#fbeee2] cursor-pointer"
                >
                  Whole arena
                </button>
              )}
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-[#100b11]/90 backdrop-blur-md border border-[#ffd6aa]/25 rounded-2xl p-2 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? "Stop listening" : "Start voice search"}
            className={`min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0 ${
              listening
                ? "bg-[#f0a63c] text-[#140c0f]"
                : "bg-[#2a1b24] hover:bg-[#3b2633] text-[#fbeee2]"
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !speechMuted;
              setSpeechMuted(next);
              if (next && "speechSynthesis" in window) window.speechSynthesis.cancel();
            }}
            aria-label={speechMuted ? "Turn voice replies on" : "Turn voice replies off"}
            className="min-h-[44px] min-w-[40px] rounded-xl bg-[#20161e] hover:bg-[#2f202c] text-[#e8d6c9] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {speechMuted ? <VolumeX className="w-4 h-4 text-[#89858A]" /> : <Volume2 className="w-4 h-4 text-[#f0a63c]" />}
          </button>

          <label htmlFor="concert-seat-select" className="sr-only">
            Choose a concert seat
          </label>
          <select
            id="concert-seat-select"
            value={mode === "fanpit" ? activeFanpitId : activeSeatId}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "vip-fanpit" || v === "arr-fanpit") {
                enterFanpitView(v);
              } else if (v) {
                enterSeatView(v);
              }
            }}
            className="min-h-[44px] px-2.5 rounded-xl bg-[#2a1b24] border border-[#ffd6aa]/30 text-sm text-[#fbeee2] shrink-0 max-w-[130px]"
          >
            <optgroup label="Standing Fanpits">
              <option value="vip-fanpit">VIP Fanpit</option>
              <option value="arr-fanpit">ARR Fanpit</option>
            </optgroup>
            <optgroup label="Seats">
              {seatDropdownOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} ({s.sectionName})
                </option>
              ))}
            </optgroup>
          </select>

          <input
            type="text"
            maxLength={500}
            value={draft}
            disabled={loading}
            onChange={(e) => setDraft(e.target.value)}
            placeholder='Ask Gemini… e.g. "best sound", "vip fanpit", "wheelchair", "cheapest"'
            className="flex-1 min-h-[44px] bg-transparent px-2 text-sm text-[#fbeee2] placeholder:text-[#a8909c] focus:outline-none disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={loading || !draft.trim()}
            aria-label="Send"
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
