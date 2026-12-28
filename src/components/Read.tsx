import { useMemo, useState } from "react";
import { ROW_LETTERS, SEATS } from "../../shared/hall.ts";
import { describeSeatText, evaluateSeat } from "../../shared/rating.ts";
import { useStore } from "../store.ts";

export function Read() {
  const [rowFilter, setRowFilter] = useState<string>("ALL");
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(true);

  const webglFailed = useStore((s) => s.webglFailed);
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const booked = useStore((s) => s.booked);
  const held = useStore((s) => s.held);
  const sessionId = useStore((s) => s.sessionId);
  const feedback = useStore((s) => s.feedback);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const selectSeat = useStore((s) => s.selectSeat);
  const setTab = useStore((s) => s.setTab);
  const holdSeats = useStore((s) => s.holdSeats);

  const bookedSet = useMemo(() => new Set(booked), [booked]);
  const heldMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of held) m.set(h.seatId, h.sessionId);
    return m;
  }, [held]);

  const prefs = useMemo(
    () => ({ needs, stepFree, wheelchair }),
    [needs, stepFree, wheelchair]
  );

  const rows = useMemo(() => {
    return SEATS.filter((s) => {
      if (s.isWheelchair && !wheelchair) return false;
      if (rowFilter !== "ALL" && s.row !== rowFilter) return false;
      if (stepFree && s.steps !== 0) return false;
      const isBooked = bookedSet.has(s.id);
      const isHeldOther = heldMap.has(s.id) && heldMap.get(s.id) !== sessionId;
      if (onlyAvailable && (isBooked || isHeldOther)) return false;
      return true;
    }).map((s) => {
      const ev = evaluateSeat(s.id, prefs, feedback);
      const status = bookedSet.has(s.id)
        ? "Booked"
        : heldMap.has(s.id)
        ? heldMap.get(s.id) === sessionId
          ? "Held by you"
          : "Held"
        : "Available";
      return { seat: s, ev, status };
    });
  }, [rowFilter, onlyAvailable, wheelchair, stepFree, bookedSet, heldMap, sessionId, prefs, feedback]);

  const selectedEval = selectedSeatId
    ? evaluateSeat(selectedSeatId, prefs, feedback)
    : null;

  return (
    <section
      aria-label="Accessible text seat list"
      className="h-full overflow-y-auto p-4 sm:p-6 bg-[#0d0910] space-y-4"
    >
      {webglFailed && (
        <div
          role="alert"
          className="bg-[#361c15] border border-[#9a4626] rounded-2xl p-4 text-sm text-[#ffedd5]"
        >
          The 3D cinema view could not start on this browser (WebGL unavailable). Every seat rating, description, filter, and booking action is available right here in Read mode.
        </div>
      )}

      {selectedEval && (
        <div className="bg-[#1a111d] border border-[#f5b942]/60 rounded-2xl p-4 space-y-1">
          <p className="text-xs uppercase tracking-wider text-[#f5b942]">
            Selected Seat Summary
          </p>
          <p className="text-base text-[#faf3ec]">{describeSeatText(selectedEval)}</p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-[#150f18] border border-[#33212c] rounded-2xl p-3.5">
        <label className="flex items-center gap-2 text-sm text-[#e5d4c8]">
          <span>Row</span>
          <select
            value={rowFilter}
            onChange={(e) => setRowFilter(e.target.value)}
            className="min-h-[44px] rounded-xl bg-[#201624] border border-[#3e2937] px-3 text-[#faf3ec]"
          >
            <option value="ALL">All rows (A–J)</option>
            {ROW_LETTERS.map((r) => (
              <option key={r} value={r}>
                Row {r}
              </option>
            ))}
          </select>
        </label>

        <label className="min-h-[44px] inline-flex items-center gap-2 text-sm text-[#e5d4c8] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
            className="w-4 h-4 accent-[#f5b942]"
          />
          Available seats only
        </label>

        <span className="text-xs text-[#bfa9b4] ml-auto">
          Showing {rows.length} seats (Pillars at D2 and D13)
        </span>
      </div>

      {/* Keyboard-friendly seat table */}
      <div className="overflow-x-auto rounded-2xl border border-[#33212c]">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="bg-[#1b1220] text-[#d9a882]">
            <tr>
              <th className="py-3 px-3">Seat</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Rating</th>
              <th className="py-3 px-3">Steps</th>
              <th className="py-3 px-3">Aisle</th>
              <th className="py-3 px-3">Price</th>
              <th className="py-3 px-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#291b27] bg-[#120c15]">
            {rows.map(({ seat, ev, status }) => {
              const selectable = status === "Available" || status === "Held by you";
              const isSelected = seat.id === selectedSeatId;
              return (
                <tr
                  key={seat.id}
                  className={isSelected ? "bg-[#291a24]" : "hover:bg-[#19111d]"}
                >
                  <td className="py-2.5 px-3 font-semibold text-[#faf3ec]">
                    {seat.id}
                    {seat.isWheelchair && (
                      <span className="ml-1.5 text-xs text-[#7dd3fc]">(WC)</span>
                    )}
                    {ev.metrics.blockedByPillar && (
                      <span className="ml-1.5 text-xs text-[#fde68a]">(Pillar)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-[#e5d4c8]">{status}</td>
                  <td className="py-2.5 px-3 font-medium text-[#f5b942]">
                    {ev.displayRating.toFixed(1)}
                    <span className="text-xs text-[#bfa9b4] ml-1">
                      {ev.feedbackCount > 0 ? `(${ev.feedbackCount})` : "est."}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#e5d4c8]">
                    {seat.steps === 0 ? "0 (Step-free)" : seat.steps}
                  </td>
                  <td className="py-2.5 px-3 text-[#e5d4c8]">
                    {seat.seatsToPass === 0 ? "Aisle" : `${seat.seatsToPass} in`}
                  </td>
                  <td className="py-2.5 px-3 text-[#faf3ec]">Rs {ev.price}</td>
                  <td className="py-2.5 px-3">
                    {selectable ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            selectSeat(seat.id, !webglFailed);
                            if (!webglFailed) setTab("3d");
                          }}
                          className="min-h-[38px] px-2.5 rounded-lg bg-[#271b2d] hover:bg-[#382640] text-xs text-[#faf3ec] cursor-pointer"
                        >
                          {webglFailed ? "Select" : "Inspect"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void holdSeats([seat.id])}
                          className="min-h-[38px] px-2.5 rounded-lg bg-[#8f1d35] hover:bg-[#a92440] text-xs text-white cursor-pointer"
                        >
                          Hold
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#8f7b87]">Unavailable</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
