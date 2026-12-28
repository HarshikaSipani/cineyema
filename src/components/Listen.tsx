import { useState } from "react";
import { Volume2, VolumeX, Square } from "lucide-react";
import { WALK_SPOTS } from "../../shared/hall.ts";
import { describeSeatText, evaluateSeat } from "../../shared/rating.ts";
import { useStore } from "../store.ts";

export function Listen() {
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const feedback = useStore((s) => s.feedback);
  const cameraMode = useStore((s) => s.cameraMode);
  const activeWalkSpotId = useStore((s) => s.activeWalkSpotId);
  const speechMuted = useStore((s) => s.speechMuted);
  const setSpeechMuted = useStore((s) => s.setSpeechMuted);

  const [speaking, setSpeaking] = useState(false);

  const activeSeatId =
    selectedSeatId ?? options[activeOptionIndex]?.seatIds[0] ?? "H7";

  const ev = evaluateSeat(
    activeSeatId,
    { needs, stepFree, wheelchair },
    feedback
  );
  const seatDescription = describeSeatText(ev);
  const spot = WALK_SPOTS.find((w) => w.id === activeWalkSpotId) ?? WALK_SPOTS[0];
  const activeText =
    cameraMode === "walk"
      ? `${spot.name}. ${spot.description}`
      : seatDescription;

  const speakNow = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speechMuted) return;
    const u = new SpeechSynthesisUtterance(activeText);
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  return (
    <section
      aria-label="Listen to seat description"
      className="h-full overflow-y-auto p-6 bg-[#0d0910] flex flex-col justify-center items-center"
    >
      <div className="w-full max-w-xl bg-[#18101c] border border-[#3f2939] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#d9a882]">
              Audio Description
            </p>
            <h2 className="text-xl font-bold text-[#faf3ec]">
              {cameraMode === "walk" ? spot.name : `Seat ${ev.seat.id}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !speechMuted;
              setSpeechMuted(next);
              if (next) stopSpeech();
            }}
            aria-pressed={speechMuted}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#241829] border border-[#442d4a] text-sm text-[#e8d7cc] inline-flex items-center gap-2 cursor-pointer"
          >
            {speechMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-[#fca5a5]" aria-hidden="true" />
                App speech off
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#86efac]" aria-hidden="true" />
                App speech on
              </>
            )}
          </button>
        </div>

        {/* Exact same words stay visible on screen */}
        <blockquote className="text-lg leading-relaxed text-[#faf3ec] bg-[#110b14] border border-[#312031] rounded-xl p-4">
          {activeText}
        </blockquote>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={speakNow}
            disabled={speechMuted}
            className="min-h-[44px] px-5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            {speaking ? "Speaking…" : "Speak description"}
          </button>
          {speaking && (
            <button
              type="button"
              onClick={stopSpeech}
              className="min-h-[44px] px-4 rounded-xl bg-[#271a2d] border border-[#493252] text-sm text-[#faf3ec] inline-flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4" aria-hidden="true" />
              Stop
            </button>
          )}
        </div>

        <p className="text-xs text-[#bfa9b4]">
          Screen reader users can turn app speech off above so it never overlaps your screen reader.
        </p>
      </div>
    </section>
  );
}
