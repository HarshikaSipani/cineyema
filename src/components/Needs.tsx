import type { NeedKey } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

const NEED_LIST: Array<{ id: NeedKey; label: string }> = [
  { id: "centre", label: "Centre view" },
  { id: "exit", label: "Near exit" },
  { id: "aisle", label: "Aisle seat" },
  { id: "fewerSteps", label: "Fewer steps" },
  { id: "cold", label: "Avoid AC cold" },
  { id: "loud", label: "Away from speakers" },
  { id: "neck", label: "Neck comfort" },
  { id: "avoidFront", label: "Avoid front rows" },
];

export function Needs() {
  const needs = useStore((s) => s.needs);
  const toggleNeed = useStore((s) => s.toggleNeed);
  const stepFree = useStore((s) => s.stepFree);
  const setStepFree = useStore((s) => s.setStepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const setWheelchair = useStore((s) => s.setWheelchair);

  const fairAccessActive =
    stepFree || wheelchair || needs.includes("fewerSteps");

  return (
    <section
      aria-label="Personal comfort and access needs"
      className="bg-[#150f18] border border-[#33212c] rounded-2xl p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[#d9a882]">Your comfort &amp; access needs</h2>
        {fairAccessActive && (
          <span className="text-xs px-2.5 py-1 rounded-full bg-[#122b22] text-[#a7f3d0] border border-[#26694f]">
            Fair access: VIP Rs 320
          </span>
        )}
      </div>

      {/* Mandatory access needs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStepFree(!stepFree)}
          aria-pressed={stepFree}
          className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
            stepFree
              ? "bg-[#8f1d35] text-white border-[#e0657e]"
              : "bg-[#1e1522] text-[#efe1d7] border-[#3d2836] hover:bg-[#2a1c30]"
          }`}
        >
          Step-free only (0 steps)
        </button>
        <button
          type="button"
          onClick={() => setWheelchair(!wheelchair)}
          aria-pressed={wheelchair}
          className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
            wheelchair
              ? "bg-[#0e4a6b] text-white border-[#38bdf8]"
              : "bg-[#1e1522] text-[#efe1d7] border-[#3d2836] hover:bg-[#2a1c30]"
          }`}
        >
          Wheelchair space (J4 / J11)
        </button>
      </div>

      {/* Weighted personal needs */}
      <div className="flex flex-wrap gap-2">
        {NEED_LIST.map((n) => {
          const active = needs.includes(n.id);
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => toggleNeed(n.id)}
              aria-pressed={active}
              className={`min-h-[44px] px-3 rounded-xl text-sm border transition-colors cursor-pointer ${
                active
                  ? "bg-[#3d1d2a] text-[#ffebd6] border-[#d45670]"
                  : "bg-[#1b121f] text-[#d9c7bc] border-[#33212c] hover:bg-[#261a2b]"
              }`}
            >
              {n.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
