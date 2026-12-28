import type { RankingMode } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

const MODES: Array<{ id: RankingMode; label: string }> = [
  { id: "match", label: "Best match" },
  { id: "view", label: "Best View" },
  { id: "sound", label: "Best Sound" },
  { id: "closest", label: "Closest" },
  { id: "cheapest", label: "Cheapest" },
  { id: "exit", label: "Near Exit" },
];

export function Toggles() {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);

  return (
    <section aria-label="Quick seat sorting toggles" className="space-y-2">
      <h2 className="text-sm font-medium text-[#d9a882]">Quick toggles</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ranking mode">
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-pressed={active}
              className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#f5b942] text-[#140d0f] font-semibold"
                  : "bg-[#1c1320] text-[#f0e2d8] border border-[#3b2634] hover:bg-[#2a1c30]"
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
