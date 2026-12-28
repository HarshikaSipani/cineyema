import { SHOWS } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

export function ShowPicker() {
  const show = useStore((s) => s.show);
  const setShow = useStore((s) => s.setShow);
  const seatCount = useStore((s) => s.seatCount);
  const setSeatCount = useStore((s) => s.setSeatCount);
  const maxTotal = useStore((s) => s.maxTotal);
  const setMaxTotal = useStore((s) => s.setMaxTotal);

  const activeShow = SHOWS.find((s) => s.time === show) ?? SHOWS[1];

  return (
    <section
      aria-label="Show time and ticket count"
      className="bg-[#150f18] border border-[#33212c] rounded-2xl p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#d9a882]">Now Showing</p>
          <h2 className="text-lg font-semibold text-[#faf3ec]">Raat Ki Rail</h2>
        </div>
        <div className="flex gap-2" role="group" aria-label="Show times">
          {SHOWS.map((s) => {
            const active = s.time === show;
            return (
              <button
                key={s.time}
                type="button"
                onClick={() => setShow(s.time)}
                aria-pressed={active}
                className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#8f1d35] text-white border border-[#d45670]"
                    : "bg-[#221726] text-[#e5d4c8] border border-[#3d2836] hover:bg-[#2d1e32]"
                }`}
              >
                {s.time}
              </button>
            );
          })}
        </div>
      </div>

      {/* Audio description & captions info (F10) */}
      <div className="flex flex-wrap gap-2 text-sm">
        <span
          className={`px-2.5 py-1 rounded-lg border ${
            activeShow.audioDescription
              ? "bg-[#122b22] border-[#26694f] text-[#a7f3d0]"
              : "bg-[#241920] border-[#452e3a] text-[#d6b9c6]"
          }`}
        >
          Audio description: {activeShow.audioDescription ? "Yes" : "No (available at 7:00 pm)"}
        </span>
        <span className="px-2.5 py-1 rounded-lg border bg-[#122b22] border-[#26694f] text-[#a7f3d0]">
          Captions: Yes
        </span>
      </div>

      {/* Ticket count & total budget */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <label className="flex flex-col gap-1 text-sm text-[#e5d4c8]">
          <span>Seats</span>
          <select
            value={seatCount}
            onChange={(e) => setSeatCount(Number(e.target.value))}
            className="min-h-[44px] rounded-xl bg-[#201624] border border-[#3e2937] px-3 text-[#faf3ec]"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "seat" : "seats"}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-[#e5d4c8]">
          <span>Max total (Rs)</span>
          <input
            type="number"
            min={0}
            step={50}
            placeholder="Any"
            value={maxTotal ?? ""}
            onChange={(e) => {
              const v = e.target.value.trim();
              setMaxTotal(v === "" ? null : Math.max(0, Number(v)));
            }}
            className="min-h-[44px] rounded-xl bg-[#201624] border border-[#3e2937] px-3 text-[#faf3ec] placeholder:text-[#9c8492]"
          />
        </label>
      </div>
    </section>
  );
}
