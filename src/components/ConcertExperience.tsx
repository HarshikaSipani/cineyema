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
  Clock,
  Download,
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

function formatMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function ConcertBarcode({ code }: { code: string }) {
  const bars = useMemo(() => {
    let seed = 42;
    for (let i = 0; i < code.length; i++) {
      seed = (seed * 31 + code.charCodeAt(i)) % 100000;
    }
    const list: Array<{ x: number; w: number }> = [];
    let x = 2;
    for (let i = 0; i < 42; i++) {
      seed = (seed * 16807) % 2147483647;
      const w = (seed % 3) + 1;
      const gap = ((seed >> 2) % 2) + 1.4;
      if (x + w < 176) list.push({ x, w });
      x += w + gap;
    }
    return list;
  }, [code]);

  return (
    <svg viewBox="0 0 180 42" className="w-full max-w-[200px] h-10" aria-label={`Barcode for ${code}`}>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={42} fill="#141414" />
      ))}
    </svg>
  );
}

interface ConcertHoldState {
  holdId: string;
  label: string;
  seatIds: string[];
  sectionName: string;
  row: string;
  seatNums: string;
  net: number;
  tax: number;
  grandTotal: number;
  expiresAt: number;
}

interface ConcertTicketState {
  bookingId: string;
  label: string;
  sectionName: string;
  row: string;
  seatNums: string;
  net: number;
  tax: number;
  grandTotal: number;
  ownerName: string;
  ownerPhone: string;
}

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
  const [concertHold, setConcertHold] = useState<ConcertHoldState | null>(null);
  const [concertTicket, setConcertTicket] = useState<ConcertTicketState | null>(null);
  const [viewerName, setViewerName] = useState("");
  const [viewerPhone, setViewerPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const todayFormatted = useMemo(() => {
    const d = new Date();
    const day = d.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const yyyy = d.getFullYear();
    return { full: `${day}, ${mm}/${dd}/${yyyy}`, short: `${mm}/${dd}/${yyyy}` };
  }, []);

  useEffect(() => {
    if (!concertHold) {
      setRemainingMs(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, concertHold.expiresAt - Date.now());
      setRemainingMs(rem);
      if (rem <= 0) setConcertHold(null);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [concertHold]);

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
    setFormError(null);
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

      const net = Number(hData.total || 0);
      const tax = Math.round(net * 0.12);
      setConcertHold({
        holdId: hData.holdId,
        label: hData.label,
        seatIds: hData.seatIds ?? [],
        sectionName:
          mode === "fanpit"
            ? activeFanpitId === "vip-fanpit"
              ? "VIP FANPIT"
              : "ARR FANPIT"
            : seatData?.sectionName ?? "GRAND ARENA",
        row: mode === "fanpit" ? "PIT" : seatData?.row ?? "-",
        seatNums:
          mode === "fanpit"
            ? "STANDING"
            : seatData
            ? String(seatData.number)
            : activeSeatId,
        net,
        tax,
        grandTotal: net + tax,
        expiresAt: Number(hData.expiresAt || Date.now() + 600_000),
      });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleConfirmConcertBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concertHold) return;
    const nameTrim = viewerName.trim();
    const phoneTrim = viewerPhone.trim();
    if (!nameTrim) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!/^[0-9+\-\s()]{7,18}$/.test(phoneTrim)) {
      setFormError("Please enter a valid phone number.");
      return;
    }
    setFormError(null);
    setBookingBusy(true);
    try {
      const cRes = await fetch("/api/concert/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, holdId: concertHold.holdId }),
      });
      const cData = await cRes.json();
      if (!cRes.ok) {
        setFormError(cData.error || "Could not confirm booking.");
        return;
      }
      setConcertTicket({
        bookingId: cData.bookingId,
        label: concertHold.label,
        sectionName: concertHold.sectionName,
        row: concertHold.row,
        seatNums: concertHold.seatNums,
        net: concertHold.net,
        tax: concertHold.tax,
        grandTotal: concertHold.grandTotal,
        ownerName: nameTrim,
        ownerPhone: phoneTrim,
      });
      setConcertHold(null);
    } finally {
      setBookingBusy(false);
    }
  };

  const handleDownloadConcertTicket = () => {
    if (!concertTicket) return;
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>CinEyeMa Concert Ticket ${concertTicket.bookingId}</title>
<style>
  body{margin:0;padding:40px;background:#111113;display:flex;justify-content:center;font-family:'Courier New',monospace;color:#141414}
  .ticket{display:flex;background:#faf7f0;border:3px solid #141414;max-width:760px;width:100%}
  .main{flex:1;padding:20px 22px;border-right:2px dashed #6D1528}
  .stub{width:200px;padding:18px 16px;display:flex;flex-direction:column;justify-content:space-between}
  .title{font-size:24px;font-weight:900;letter-spacing:3px;text-align:center;border-bottom:2px dashed #141414;padding-bottom:10px;margin-bottom:14px}
  .bottom{margin-top:16px;padding-top:10px;border-top:2px dashed #141414;display:flex;justify-content:space-between;align-items:center;font-weight:700}
  .box{background:#141414;color:#faf7f0;padding:3px 10px}
  .row{display:flex;justify-content:space-between;font-size:12px;margin:4px 0}
</style></head>
<body><div class="ticket">
  <div class="main">
    <div class="title">GRAND CONCERT LIVE</div>
    <div><strong>${todayFormatted.full}</strong> • 7:00 PM</div>
    <div>CIN-EYE-MA GRAND CONCERT ARENA (${concertTicket.sectionName})</div>
    <div style="margin-top:10px;font-size:12px">TICKET OWNER: ${concertTicket.ownerName.toUpperCase()}</div>
    <div style="font-size:12px">PHONE: ${concertTicket.ownerPhone}</div>
    <div style="font-size:12px">TICKET NO: ${concertTicket.bookingId}</div>
    <div class="bottom">
      <span>ROW <span class="box">${concertTicket.row}</span></span>
      <span>SEAT <span class="box">${concertTicket.seatNums}</span></span>
      <span class="box">ADMIT ONE</span>
    </div>
  </div>
  <div class="stub">
    <div>
      <div class="row"><span>NET:</span><span>Rs ${concertTicket.net}</span></div>
      <div class="row"><span>TAX (12%):</span><span>Rs ${concertTicket.tax}</span></div>
      <div class="row" style="border-top:1px solid #141414;padding-top:4px;font-weight:900"><span>TOTAL:</span><span>Rs ${concertTicket.grandTotal}</span></div>
    </div>
    <div style="text-align:center"><div class="box">ARENA</div><div style="font-size:48px;font-weight:900">1</div></div>
  </div>
</div></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cineyema-concert-${concertTicket.bookingId}.html`;
    a.click();
    URL.revokeObjectURL(url);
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

      {/* Compact Bottom-Right Seat-Specific Simulated Acoustic Preview & A/B Compare */}
      {audioPanelOpen && currentDsp && (
        <div
          role="region"
          aria-label="Seat acoustic preview controls"
          className="fixed bottom-4 right-4 z-40 w-[268px] max-w-[calc(100vw-24px)] bg-[#111113]/95 backdrop-blur-xl border border-[#D6B477]/45 p-3 space-y-2 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-[0.18em] text-[#D6B477] font-semibold">
                Acoustic Preview
              </p>
              <div className="text-xs font-bold text-[#F4EFE7] truncate">
                {activeAcousticLabel} • <span className="text-[#D6B477]">{activeSoundScore}%</span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {audioOn && (
                <button
                  type="button"
                  onClick={toggleAudio}
                  className="px-2 py-0.5 bg-[#241822] border border-white/15 text-[10px] text-[#F4EFE7] cursor-pointer"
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
                className="p-0.5 text-[#89858A] hover:text-[#F4EFE7] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => playDspSlot("current")}
              className={`w-full text-left p-2 border transition-colors cursor-pointer space-y-1 ${
                audioOn && playingSlot === "current"
                  ? "bg-[#2b1520] border-[#D6B477]"
                  : "bg-[#18161B] hover:bg-[#221b24] border-white/15"
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#F4EFE7] truncate">A: {activeAcousticLabel}</span>
                <span className="text-[#D6B477] font-semibold shrink-0">{activeSoundScore}%</span>
              </div>
              <div className="h-1 w-full bg-[#2a252e]">
                <div className="h-full bg-[#D6B477]" style={{ width: `${activeSoundScore}%` }} />
              </div>
              <div className="text-[10px] text-[#cbbdc5] truncate">
                {audioOn && playingSlot === "current" ? "● Listening" : "▶ Play A"} • {describeAcoustics(currentDsp)}
              </div>
            </button>

            {pinnedSeat ? (
              <button
                type="button"
                onClick={() => playDspSlot("pinned")}
                className={`w-full text-left p-2 border transition-colors cursor-pointer space-y-1 ${
                  audioOn && playingSlot === "pinned"
                    ? "bg-[#2b1520] border-[#D6B477]"
                    : "bg-[#18161B] hover:bg-[#221b24] border-white/15"
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#F4EFE7] truncate">B: {pinnedSeat.label}</span>
                  <span className="text-[#D6B477] font-semibold shrink-0">{pinnedSeat.soundScore}%</span>
                </div>
                <div className="h-1 w-full bg-[#2a252e]">
                  <div className="h-full bg-[#A52A43]" style={{ width: `${pinnedSeat.soundScore}%` }} />
                </div>
                <div className="text-[10px] text-[#cbbdc5] truncate">
                  {audioOn && playingSlot === "pinned" ? "● Listening" : "▶ Play B"} • {describeAcoustics(pinnedSeat.dsp)}
                </div>
              </button>
            ) : (
              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={quickCompareContrast}
                  className="flex-1 min-h-[30px] px-2 bg-[#6D1528] hover:bg-[#A52A43] text-[10px] font-semibold text-[#F4EFE7] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3 h-3 text-[#D6B477]" aria-hidden="true" />
                  {activeSoundScore < 75 ? "vs VIP Deck" : "vs Rear Bowl"}
                </button>
                <button
                  type="button"
                  onClick={pinCurrentForCompare}
                  className="min-h-[30px] px-2 bg-[#1f1a24] hover:bg-[#2d2434] border border-white/15 text-[10px] text-[#e8d6c9] cursor-pointer"
                >
                  Pin
                </button>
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

      {/* Concert Hold & Bill Checkout Modal (Same as Cinema) */}
      {concertHold && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="concert-checkout-title"
        >
          <div className="w-full max-w-lg bg-[#111113] border border-[#D6B477]/50 text-[#F4EFE7] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#27242A] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#D6B477]">
                  Seat Hold Active • Billing Summary
                </p>
                <h2 id="concert-checkout-title" className="text-xl font-bold mt-0.5">
                  Grand Concert Live • 7:00 pm
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1b171d] border border-[#D6B477]/40 font-mono text-sm font-semibold text-[#D6B477]">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  {formatMMSS(remainingMs)}
                </span>
                <button
                  type="button"
                  onClick={() => setConcertHold(null)}
                  aria-label="Close checkout"
                  className="min-h-[38px] min-w-[38px] border border-[#2f2a33] hover:bg-[#1e1a21] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-[#17161A] border border-[#2b262f] p-4 space-y-2 text-sm font-mono">
              <div className="flex justify-between">
                <span className="text-[#89858A]">SELECTION</span>
                <strong className="text-[#F4EFE7]">{concertHold.label}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">SECTION</span>
                <span>{concertHold.sectionName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">NET SUBTOTAL</span>
                <span>Rs {concertHold.net.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">GST / TAX (12%)</span>
                <span>Rs {concertHold.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-[#D6B477]/30 pt-2.5 text-base">
                <span className="text-[#D6B477] font-bold">GRAND TOTAL</span>
                <strong className="text-[#D6B477]">Rs {concertHold.grandTotal.toFixed(2)}</strong>
              </div>
            </div>

            <form onSubmit={handleConfirmConcertBooking} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block text-xs text-[#e8d6c9] space-y-1">
                  <span>Full Name *</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={viewerName}
                    onChange={(e) => {
                      setFormError(null);
                      setViewerName(e.target.value);
                    }}
                    placeholder="Enter your name"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#D6B477]/35 px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
                <label className="block text-xs text-[#e8d6c9] space-y-1">
                  <span>Phone Number *</span>
                  <input
                    type="tel"
                    required
                    maxLength={18}
                    value={viewerPhone}
                    onChange={(e) => {
                      setFormError(null);
                      setViewerPhone(e.target.value);
                    }}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#D6B477]/35 px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-[#fca5a5]">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={bookingBusy || remainingMs <= 0}
                  className="min-h-[48px] flex-1 px-5 bg-[#6D1528] hover:bg-[#A52A43] border border-[#D6B477]/50 text-[#F4EFE7] font-semibold text-sm uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  {bookingBusy ? "Generating Ticket…" : "Confirm & Generate Ticket"}
                </button>
                <button
                  type="button"
                  onClick={() => setConcertHold(null)}
                  className="min-h-[48px] px-5 bg-[#19171c] hover:bg-[#25212a] border border-[#3a333d] text-sm text-[#F4EFE7] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Retro Classic Concert Ticket Modal (Same Template as Cinema) */}
      {concertTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="concert-ticket-title"
        >
          <div className="w-full max-w-3xl space-y-4">
            <div className="relative bg-[#faf7f0] text-[#141414] border-4 border-[#141414] shadow-[0_24px_70px_rgba(0,0,0,0.75)] font-mono flex flex-col md:flex-row overflow-hidden">
              <div className="relative flex-1 p-5 sm:p-6 border-b-2 md:border-b-0 md:border-r-2 border-dashed border-[#6D1528]/50">
                <div className="border-2 border-[#141414] p-4 space-y-3 relative">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.07] -rotate-6"
                  >
                    <span className="text-6xl font-black tracking-[0.2em] text-[#6D1528]">
                      CONCERT
                    </span>
                  </div>

                  <div className="border-b-2 border-dashed border-[#141414] pb-2.5 text-center relative z-10">
                    <h2
                      id="concert-ticket-title"
                      className="text-2xl sm:text-3xl font-black tracking-[0.16em] uppercase text-[#141414]"
                    >
                      GRAND CONCERT LIVE
                    </h2>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-1 relative z-10 text-xs sm:text-sm">
                    <div className="space-y-1">
                      <p className="font-bold tracking-wide">{todayFormatted.full}</p>
                      <p className="font-bold text-base">7:00 PM</p>
                      <p className="font-semibold text-[#333] uppercase">
                        {concertTicket.sectionName}
                      </p>

                      <div className="pt-3 text-[11px] space-y-0.5 text-[#2a2a2a]">
                        <p>
                          TICKET OWNER:{" "}
                          <strong className="uppercase">{concertTicket.ownerName}</strong>
                        </p>
                        <p>
                          PHONE: <strong>{concertTicket.ownerPhone}</strong>
                        </p>
                        <p>
                          TICKET NO: <strong>{concertTicket.bookingId}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-start sm:items-end justify-between gap-2">
                      <div className="text-right">
                        <span className="font-bold text-xs tracking-wider">LIVE ARENA</span>
                        <p className="text-[11px] mt-2 text-[#333]">
                          MESSAGE: ENJOY THE SHOW!
                        </p>
                      </div>
                      <div className="w-full flex flex-col items-start sm:items-end">
                        <ConcertBarcode code={concertTicket.bookingId} />
                        <span className="text-[10px] tracking-[0.22em] font-bold mt-1">
                          *IT&apos;S CONCERT TIME*
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t-2 border-dashed border-[#141414] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold relative z-10">
                    <div className="flex items-center gap-2">
                      <span>ROW</span>
                      <span className="bg-[#141414] text-[#faf7f0] px-2.5 py-0.5">
                        {concertTicket.row}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>SEAT</span>
                      <span className="bg-[#141414] text-[#faf7f0] px-2.5 py-0.5">
                        {concertTicket.seatNums}
                      </span>
                    </div>
                    <span className="bg-[#141414] text-[#faf7f0] px-3 py-0.5 tracking-widest">
                      ADMIT ONE
                    </span>
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="hidden md:flex items-center justify-center w-6 bg-[#faf7f0] text-[#A52A43]/45 text-[10px] font-black tracking-[0.35em] select-none"
                style={{ writingMode: "vertical-rl" }}
              >
                CONCERT CONCERT CONCERT
              </div>

              <div className="md:w-52 p-5 flex flex-col justify-between gap-4 bg-[#faf7f0]">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[10px] text-[#555] pb-1 border-b border-[#141414]/20">
                    <span>{concertTicket.bookingId}</span>
                    <span>{todayFormatted.short}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>NET:</span>
                    <span>Rs {concertTicket.net.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>TAX:</span>
                    <span>Rs {concertTicket.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm pt-1.5 border-t border-[#141414]">
                    <span>TOTAL:</span>
                    <span>Rs {concertTicket.grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="text-center pt-2">
                  <span className="inline-block bg-[#141414] text-[#faf7f0] px-3 py-0.5 text-xs font-bold tracking-[0.28em]">
                    ARENA
                  </span>
                  <div className="text-6xl font-black leading-none mt-1 text-[#141414]">
                    1
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadConcertTicket}
                className="min-h-[46px] px-6 bg-[#D6B477] hover:bg-[#F4EFE7] text-[#111113] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  setConcertTicket(null);
                  resetOrbitView();
                }}
                className="min-h-[46px] px-5 bg-[#18161B] hover:bg-[#25212a] border border-[#D6B477]/45 text-[#F4EFE7] font-semibold text-xs uppercase tracking-wider cursor-pointer"
              >
                Book Another Seat
              </button>
              <button
                type="button"
                onClick={() => setConcertTicket(null)}
                className="min-h-[46px] px-4 bg-[#111113] hover:bg-[#241e26] border border-white/20 text-xs text-[#F4EFE7] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
