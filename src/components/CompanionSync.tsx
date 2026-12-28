import { useMemo, useState } from "react";
import { Users, Plus, Trash2, Eye, Lock, AlertTriangle } from "lucide-react";
import type { NeedKey } from "../../shared/hall.ts";
import {
  findCompanionArrangements,
  type CompanionMember,
} from "../../shared/companionSync.ts";
import { useStore } from "../store.ts";

const MEMBER_NEEDS: Array<{ id: NeedKey; label: string }> = [
  { id: "aisle", label: "Aisle" },
  { id: "exit", label: "Near exit" },
  { id: "centre", label: "Centre view" },
  { id: "fewerSteps", label: "Fewer steps" },
  { id: "cold", label: "Avoid AC" },
  { id: "loud", label: "Low sound" },
  { id: "neck", label: "Neck comfort" },
  { id: "avoidFront", label: "Avoid front" },
];

export function CompanionSync({ onCloseDrawer }: { onCloseDrawer?: () => void }) {
  const [members, setMembers] = useState<CompanionMember[]>([
    { id: "p1", name: "Person 1", wheelchair: true, stepFree: true, needs: [] },
    { id: "p2", name: "Person 2", wheelchair: false, stepFree: false, needs: ["aisle", "exit"] },
  ]);

  const booked = useStore((s) => s.booked);
  const held = useStore((s) => s.held);
  const sessionId = useStore((s) => s.sessionId);
  const feedback = useStore((s) => s.feedback);
  const companionArrangement = useStore((s) => s.companionArrangement);
  const setCompanionArrangement = useStore((s) => s.setCompanionArrangement);
  const selectSeat = useStore((s) => s.selectSeat);
  const holdSeats = useStore((s) => s.holdSeats);
  const setCameraMode = useStore((s) => s.setCameraMode);

  const unavailable = useMemo(() => {
    const s = new Set<string>(booked);
    for (const h of held) {
      if (h.sessionId !== sessionId) s.add(h.seatId);
    }
    return s;
  }, [booked, held, sessionId]);

  const result = useMemo(
    () =>
      findCompanionArrangements({
        members,
        unavailableIds: unavailable,
        feedbackMap: feedback,
      }),
    [members, unavailable, feedback]
  );

  const addMember = () => {
    if (members.length >= 4) return;
    const n = members.length + 1;
    setMembers((prev) => [
      ...prev,
      { id: `p${Date.now()}`, name: `Person ${n}`, wheelchair: false, stepFree: false, needs: [] },
    ]);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const updateMember = (id: string, patch: Partial<CompanionMember>) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const toggleMemberNeed = (id: string, need: NeedKey) => {
    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const has = m.needs.includes(need);
        return {
          ...m,
          needs: has ? m.needs.filter((x) => x !== need) : [...m.needs, need],
        };
      })
    );
  };

  return (
    <section aria-label="CompanionSync group seat matcher" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#D6B477]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[#F4EFE7]">CompanionSync</h3>
        </div>
        <button
          type="button"
          onClick={addMember}
          disabled={members.length >= 4}
          className="min-h-[36px] px-3 rounded-none bg-[#6D1528] hover:bg-[#A52A43] text-xs font-semibold text-[#F4EFE7] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add person
        </button>
      </div>

      <p className="text-xs text-[#89858A]">
        Match adjacent seats for groups with different accessibility and comfort needs. Mandatory needs are enforced as hard constraints.
      </p>

      {/* Group member cards */}
      <div className="space-y-3">
        {members.map((m) => (
          <div
            key={m.id}
            className="bg-[#17161A] border border-[#2f2830] rounded-none p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                aria-label="Member name"
                value={m.name}
                maxLength={24}
                onChange={(e) => updateMember(m.id, { name: e.target.value })}
                className="bg-transparent border-b border-[#3d333d] focus:border-[#D6B477] text-sm font-semibold text-[#F4EFE7] px-1 py-0.5 w-36 focus:outline-none"
              />
              {members.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeMember(m.id)}
                  aria-label={`Remove ${m.name}`}
                  className="p-1.5 text-[#89858A] hover:text-[#fca5a5] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Mandatory constraints */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={m.wheelchair}
                onClick={() =>
                  updateMember(m.id, {
                    wheelchair: !m.wheelchair,
                    stepFree: !m.wheelchair ? true : m.stepFree,
                  })
                }
                className={`min-h-[34px] px-2.5 text-xs font-medium border cursor-pointer ${
                  m.wheelchair
                    ? "bg-[#0c334a] border-[#38bdf8] text-[#e0f2fe]"
                    : "bg-[#111113] border-[#332d35] text-[#cbbdc5]"
                }`}
              >
                Wheelchair space
              </button>
              <button
                type="button"
                aria-pressed={m.stepFree}
                onClick={() => updateMember(m.id, { stepFree: !m.stepFree })}
                className={`min-h-[34px] px-2.5 text-xs font-medium border cursor-pointer ${
                  m.stepFree
                    ? "bg-[#6D1528] border-[#A52A43] text-[#F4EFE7]"
                    : "bg-[#111113] border-[#332d35] text-[#cbbdc5]"
                }`}
              >
                Step-free (0 steps)
              </button>
            </div>

            {/* Individual preferences */}
            <div className="flex flex-wrap gap-1.5">
              {MEMBER_NEEDS.map((n) => {
                const active = m.needs.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMemberNeed(m.id, n.id)}
                    className={`min-h-[30px] px-2 text-[11px] border cursor-pointer ${
                      active
                        ? "bg-[#2e1c24] border-[#D6B477] text-[#F4EFE7]"
                        : "bg-[#111113] border-[#29252b] text-[#89858A] hover:text-[#F4EFE7]"
                    }`}
                  >
                    {n.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Results */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D6B477]">
            Compatible Arrangements
          </h4>
          {companionArrangement && (
            <button
              type="button"
              onClick={() => setCompanionArrangement(null)}
              className="text-xs text-[#89858A] hover:text-[#F4EFE7] cursor-pointer"
            >
              Clear 3D highlight
            </button>
          )}
        </div>

        {result.arrangements.length === 0 ? (
          <div className="bg-[#24141a] border border-[#A52A43] p-3.5 text-xs text-[#ffe3dc] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#fca5a5]">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              No compatible arrangement found
            </div>
            <p>{result.reason}</p>
            {result.suggestion && <p className="text-[#D6B477]">{result.suggestion}</p>}
          </div>
        ) : (
          <ul className="space-y-2.5">
            {result.arrangements.map((arr, idx) => {
              const isSelected =
                companionArrangement?.seatIds.join(",") === arr.seatIds.join(",");
              return (
                <li
                  key={arr.seatIds.join("-")}
                  className={`p-3.5 border space-y-2.5 ${
                    isSelected
                      ? "bg-[#22161d] border-[#D6B477]"
                      : "bg-[#17161A] border-[#2f2830]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#F4EFE7]">
                      Option {idx + 1}: {arr.seatIds.join(", ")}
                    </span>
                    <span className="text-xs font-semibold text-[#D6B477]">
                      {arr.compatibilityScore.toFixed(1)} ★ • Rs {arr.totalPrice}
                    </span>
                  </div>

                  {/* Per-person seat assignments */}
                  <div className="flex flex-wrap gap-1.5">
                    {arr.assignments.map((a) => (
                      <button
                        key={`${a.memberId}-${a.seatId}`}
                        type="button"
                        onClick={() => {
                          setCompanionArrangement(arr, false);
                          selectSeat(a.seatId, true);
                          onCloseDrawer?.();
                        }}
                        className={`text-xs px-2 py-1 border cursor-pointer ${
                          a.role === "wheelchair"
                            ? "bg-[#0c334a] border-[#38bdf8] text-[#e0f2fe]"
                            : "bg-[#1e181d] border-[#D6B477]/60 text-[#F4EFE7]"
                        }`}
                        title={`Inspect view from ${a.seatId}`}
                      >
                        {a.memberName} → <strong>{a.seatId}</strong>
                        {a.role === "wheelchair" ? " (WC)" : ""}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCompanionArrangement(arr, false);
                        setCameraMode("orbit");
                        onCloseDrawer?.();
                      }}
                      className="min-h-[38px] flex-1 px-2.5 bg-[#261a24] hover:bg-[#352333] border border-[#D6B477]/40 text-xs font-medium text-[#F4EFE7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#D6B477]" aria-hidden="true" />
                      Show in 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompanionArrangement(arr, false);
                        void holdSeats(arr.seatIds);
                        onCloseDrawer?.();
                      }}
                      className="min-h-[38px] flex-1 px-2.5 bg-[#6D1528] hover:bg-[#A52A43] text-xs font-semibold text-[#F4EFE7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      Hold Group
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
