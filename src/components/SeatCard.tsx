import { Star, ArrowLeft, ChevronRight, Lock, AlertTriangle } from "lucide-react";
import { SEATS } from "../../shared/hall.ts";
import { evaluateSeat } from "../../shared/rating.ts";
import { useStore } from "../store.ts";

export function SeatCard() {
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraMode = useStore((s) => s.cameraMode);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const feedback = useStore((s) => s.feedback);
  const booked = useStore((s) => s.booked);
  const held = useStore((s) => s.held);
  const sessionId = useStore((s) => s.sessionId);
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const selectSeat = useStore((s) => s.selectSeat);
  const setCameraMode = useStore((s) => s.setCameraMode);
  const holdSeats = useStore((s) => s.holdSeats);
  const openFeedbackModal = useStore((s) => s.openFeedbackModal);

  if (!selectedSeatId) {
    return (
      <section
        aria-label="Selected seat details"
        className="bg-[#150f18] border border-[#33212c] rounded-2xl p-4 text-sm text-[#d9c7bc]"
      >
        Click any available seat in the 3D hall or pick a seat from the options or Read tab to inspect its rating, view, steps, and price.
      </section>
    );
  }

  const ev = evaluateSeat(
    selectedSeatId,
    { needs, stepFree, wheelchair },
    feedback
  );

  // Determine whether the selected seat is part of the active suggested group
  const activeOpt = options[activeOptionIndex] ?? options[0];
  const groupToHold =
    activeOpt && activeOpt.seatIds.includes(selectedSeatId)
      ? activeOpt.seatIds
      : [selectedSeatId];

  const handleNextSeat = () => {
    const unavailable = new Set<string>(booked);
    for (const h of held) {
      if (h.sessionId !== sessionId) unavailable.add(h.seatId);
    }
    const available = SEATS.filter(
      (s) => !unavailable.has(s.id) && (!s.isWheelchair || wheelchair)
    );
    const idx = available.findIndex((s) => s.id === selectedSeatId);
    const next = available[(idx + 1) % available.length];
    if (next) selectSeat(next.id, cameraMode === "seat");
  };

  return (
    <section
      aria-label={`Seat ${ev.seat.id} details`}
      className="bg-[#1a111d] border border-[#f5b942]/60 rounded-2xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-[#faf3ec]">Seat {ev.seat.id}</h2>
            {ev.seat.isVip && (
              <span className="text-xs px-2 py-0.5 rounded bg-[#3f2614] text-[#fcd34d] border border-[#925f1e]">
                VIP{ev.price < ev.seat.basePrice ? " • Fair Access" : ""}
              </span>
            )}
            {ev.seat.isWheelchair && (
              <span className="text-xs px-2 py-0.5 rounded bg-[#0e4a6b] text-[#bae6fd]">
                Wheelchair space
              </span>
            )}
          </div>
          <p className="text-sm text-[#e8d5c8] mt-0.5">
            {ev.feedbackCount > 0
              ? `${ev.displayRating.toFixed(1)}, from ${ev.feedbackCount} visitor${ev.feedbackCount === 1 ? "" : "s"}`
              : `${ev.displayRating.toFixed(1)} — Estimated, no visitor ratings yet`}
          </p>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-[#f5b942]">Rs {ev.price}</div>
          <div className="text-xs text-[#cbb8c2]">Row {ev.seat.row} • Block {ev.seat.block}</div>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="bg-[#120c15] rounded-xl px-3 py-2 border border-[#2d1e2b]">
          <span className="text-xs text-[#bfa9b4] block">View score</span>
          <strong className="text-[#faf3ec]">{Math.round(ev.view)} / 100</strong>
        </div>
        <div className="bg-[#120c15] rounded-xl px-3 py-2 border border-[#2d1e2b]">
          <span className="text-xs text-[#bfa9b4] block">Sound score</span>
          <strong className="text-[#faf3ec]">{Math.round(ev.acoustic)} / 100</strong>
        </div>
        <div className="bg-[#120c15] rounded-xl px-3 py-2 border border-[#2d1e2b]">
          <span className="text-xs text-[#bfa9b4] block">Steps from door</span>
          <strong className="text-[#faf3ec]">
            {ev.seat.steps === 0 ? "0 (Step-free)" : `${ev.seat.steps} steps`}
          </strong>
        </div>
        <div className="bg-[#120c15] rounded-xl px-3 py-2 border border-[#2d1e2b]">
          <span className="text-xs text-[#bfa9b4] block">Seats to aisle</span>
          <strong className="text-[#faf3ec]">
            {ev.seat.seatsToPass === 0 ? "Aisle seat" : `${ev.seat.seatsToPass} to pass`}
          </strong>
        </div>
      </div>

      {/* Warnings */}
      {ev.metrics.blockedByPillar && (
        <p className="text-sm text-[#fde68a] bg-[#362611] border border-[#78531b] rounded-xl px-3 py-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          Partly blocked view from the front pillar ({Math.round(ev.visible)}% screen visible).
        </p>
      )}
      {ev.brokenWarning && (
        <p className="text-sm text-[#fecaca] bg-[#3d141c] border border-[#8f2438] rounded-xl px-3 py-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          Warning: visitors reported a broken seat here.
        </p>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => void holdSeats(groupToHold)}
          className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          {groupToHold.length > 1
            ? `Hold ${groupToHold.join(" & ")}`
            : "Hold this seat"}
        </button>

        <button
          type="button"
          onClick={handleNextSeat}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#25192a] hover:bg-[#34233b] border border-[#47304f] text-sm text-[#faf3ec] inline-flex items-center gap-1 cursor-pointer"
        >
          Next seat
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>

        {cameraMode === "seat" ? (
          <button
            type="button"
            onClick={() => setCameraMode("orbit")}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#25192a] hover:bg-[#34233b] border border-[#47304f] text-sm text-[#faf3ec] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to hall
          </button>
        ) : (
          <button
            type="button"
            onClick={() => selectSeat(selectedSeatId, true)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#f5b942] hover:bg-[#f7c865] text-[#140d0f] font-semibold text-sm cursor-pointer"
          >
            Enter Seat View
          </button>
        )}
      </div>

      {/* Demo feedback trigger (Section 11) */}
      <button
        type="button"
        onClick={() => openFeedbackModal(ev.seat.id)}
        className="w-full min-h-[44px] px-3 rounded-xl bg-[#150e17] hover:bg-[#231826] border border-[#3a2738] text-sm text-[#e2cfc3] inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <Star className="w-4 h-4 text-[#f5b942]" aria-hidden="true" />
        Rate this seat <span className="text-xs text-[#b79ea9]">(Demo: rating without a visit)</span>
      </button>
    </section>
  );
}
