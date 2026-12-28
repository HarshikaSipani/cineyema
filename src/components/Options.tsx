import { Eye, Lock } from "lucide-react";
import { useStore } from "../store.ts";

export function Options() {
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const selectOption = useStore((s) => s.selectOption);
  const holdSeats = useStore((s) => s.holdSeats);
  const rankReason = useStore((s) => s.rankReason);
  const rankSuggestion = useStore((s) => s.rankSuggestion);

  return (
    <section aria-label="Recommended seat options" className="space-y-2.5">
      <h2 className="text-sm font-medium text-[#d9a882]">Top matching options</h2>

      {options.length === 0 ? (
        <div className="bg-[#24151c] border border-[#6e2c3d] rounded-2xl p-4 text-sm text-[#ffe3dc] space-y-1">
          <p className="font-semibold">{rankReason || "No matching seats found."}</p>
          {rankSuggestion && <p className="text-[#f0c6bc]">{rankSuggestion}</p>}
        </div>
      ) : (
        <ul className="space-y-2">
          {options.map((opt, idx) => {
            const active = idx === activeOptionIndex;
            return (
              <li
                key={opt.seatIds.join("-")}
                className={`rounded-2xl p-3.5 border transition-colors ${
                  active
                    ? "bg-[#261722] border-[#f5b942]"
                    : "bg-[#150f18] border-[#33212c]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base text-[#faf3ec]">
                        {opt.seatIds.join(", ")}
                      </span>
                      {opt.poorView && (
                        <span className="text-xs px-2 py-0.5 rounded bg-[#4a1a1f] text-[#fecaca]">
                          Poor view
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#d9c7bc]">
                      Rated <strong className="text-[#f5b942]">{opt.displayRating.toFixed(1)}</strong> / 5 • Rs {opt.totalPrice} total
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => selectOption(idx, true)}
                      className="min-h-[44px] px-3 rounded-xl bg-[#271b2c] hover:bg-[#36253d] border border-[#49324f] text-sm text-[#faf3ec] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => void holdSeats(opt.seatIds)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-sm font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      Hold
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
