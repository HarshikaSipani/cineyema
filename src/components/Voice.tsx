import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { useStore } from "../store.ts";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

function playTone(freq: number, durationMs = 110) {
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
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => void ctx.close(), durationMs + 50);
  } catch {
    // ignore audio errors
  }
}

export function Voice({
  agentInputRef,
}: {
  agentInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const voiceState = useStore((s) => s.voiceState);
  const setVoiceState = useStore((s) => s.setVoiceState);
  const speechMuted = useStore((s) => s.speechMuted);
  const setSpeechMuted = useStore((s) => s.setSpeechMuted);
  const sendAgentMessage = useStore((s) => s.sendAgentMessage);
  const geminiConfigured = useStore((s) => s.geminiConfigured);
  const announce = useStore((s) => s.announce);
  const cameraMode = useStore((s) => s.cameraMode);
  const setCameraMode = useStore((s) => s.setCameraMode);

  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const stopAll = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setVoiceState("idle");
  }, [setVoiceState]);

  const toggleListening = useCallback(() => {
    if (voiceState === "listening") {
      stopAll();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      const msg =
        "Voice recognition is not supported in this browser. Try Chrome, or type your request below.";
      setUnavailableMsg(msg);
      announce(msg);
      agentInputRef.current?.focus();
      return;
    }

    if (geminiConfigured === false) {
      const msg = "Gemini is not configured. Use the filters below.";
      setUnavailableMsg(msg);
      announce(msg);
      return;
    }

    // Stop any app speech when user starts talking
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    setUnavailableMsg(null);
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    playTone(520, 100); // listening sound
    setVoiceState("listening");
    announce("Listening. Speak your seat request.");

    rec.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      recRef.current = null;
      if (!transcript) {
        setVoiceState("idle");
        return;
      }
      playTone(660, 100); // thinking sound
      setVoiceState("thinking");
      const reply = await sendAgentMessage(transcript);
      playTone(840, 120); // done sound
      setVoiceState("done");

      if (reply && !useStore.getState().speechMuted && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(reply);
        window.speechSynthesis.speak(u);
      }
      setTimeout(() => {
        if (useStore.getState().voiceState === "done") {
          setVoiceState("idle");
        }
      }, 1500);
    };

    rec.onerror = () => {
      recRef.current = null;
      setVoiceState("idle");
      announce("Could not hear clearly. Press Space to try again or type below.");
    };

    rec.onend = () => {
      if (useStore.getState().voiceState === "listening") {
        setVoiceState("idle");
      }
    };

    try {
      rec.start();
    } catch {
      setVoiceState("idle");
    }
  }, [voiceState, stopAll, geminiConfigured, announce, agentInputRef, setVoiceState, sendAgentMessage]);

  // Global keyboard shortcuts: Space to toggle voice (only when not in a control), Escape to stop/exit Seat View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopAll();
        if (cameraMode === "seat") {
          setCameraMode("orbit");
        }
        return;
      }
      if (e.code === "Space" && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        const isInteractive =
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          tag === "BUTTON" ||
          tag === "A" ||
          (e.target as HTMLElement | null)?.isContentEditable;
        if (isInteractive) return;
        e.preventDefault();
        toggleListening();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleListening, stopAll, cameraMode, setCameraMode]);

  const statusLabel =
    voiceState === "listening"
      ? "Listening… (Space or Esc to stop)"
      : voiceState === "thinking"
      ? "Thinking…"
      : voiceState === "done"
      ? "Done"
      : "Press Space for voice";

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={voiceState === "listening"}
        className={`min-h-[44px] sm:min-h-[44px] min-w-[64px] px-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${
          voiceState === "listening"
            ? "bg-[#f5b942] text-[#140d0f]"
            : "bg-[#8f1d35] hover:bg-[#a92440] text-white"
        }`}
      >
        {voiceState === "listening" ? (
          <MicOff className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Mic className="w-4 h-4" aria-hidden="true" />
        )}
        <span>Start voice booking</span>
      </button>

      <span className="text-xs text-[#d9c7bc] px-2">{statusLabel}</span>

      <button
        type="button"
        onClick={() => {
          const next = !speechMuted;
          setSpeechMuted(next);
          if (next && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }
        }}
        aria-pressed={speechMuted}
        aria-label={speechMuted ? "Turn app speech on" : "Turn app speech off"}
        className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#1f1523] border border-[#3d293a] text-[#e5d4c8] inline-flex items-center justify-center cursor-pointer"
        title={speechMuted ? "App speech muted" : "App speech enabled"}
      >
        {speechMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {unavailableMsg && (
        <span role="status" className="text-xs text-[#fde68a]">
          {unavailableMsg}
        </span>
      )}
    </div>
  );
}
