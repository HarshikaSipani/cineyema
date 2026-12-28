import { useState } from 'react';
import { Armchair, Check, Minus, Plus, Users } from 'lucide-react';
import { FANPIT_BY_ID, FANPIT_ZONES } from '../../shared/hall';
import { useVenueStore } from '../store';

/**
 * Minimalist floating bottom dock for Selecting & Booking Standing Fanpit Passes
 * (VIP Fanpit & ARR Fanpit — open standing zones with zero seats).
 */
export function FanpitDock() {
  const activeFanpitId = useVenueStore((s) => s.activeFanpitId);
  const fanpitPasses = useVenueStore((s) => s.fanpitPasses);
  const enterFanpitView = useVenueStore((s) => s.enterFanpitView);
  const exitFanpitView = useVenueStore((s) => s.exitFanpitView);
  const adjustFanpitPass = useVenueStore((s) => s.adjustFanpitPass);

  const [toast, setToast] = useState<string | null>(null);

  const zone = FANPIT_BY_ID[activeFanpitId];
  const currentCount = fanpitPasses[activeFanpitId] ?? 0;

  const totalPasses =
    (fanpitPasses['vip-fanpit'] ?? 0) + (fanpitPasses['arr-fanpit'] ?? 0);
  const totalAmount =
    (fanpitPasses['vip-fanpit'] ?? 0) * FANPIT_BY_ID['vip-fanpit'].price +
    (fanpitPasses['arr-fanpit'] ?? 0) * FANPIT_BY_ID['arr-fanpit'].price;

  const handlePrimaryAction = () => {
    if (currentCount === 0) {
      adjustFanpitPass(activeFanpitId, 1);
      return;
    }
    const parts: string[] = [];
    if (fanpitPasses['vip-fanpit'] > 0) parts.push(`${fanpitPasses['vip-fanpit']}× VIP Fanpit`);
    if (fanpitPasses['arr-fanpit'] > 0) parts.push(`${fanpitPasses['arr-fanpit']}× ARR Fanpit`);
    setToast(`Reserved ${parts.join(' + ')} (₹${totalAmount})`);
    window.setTimeout(() => setToast(null), 3500);
  };

  return (
    <div className="pointer-events-none fixed right-3 bottom-4 left-3 z-20 flex flex-col items-center">
      {toast && (
        <div className="mb-2 rounded-full border border-[#34d399]/40 bg-[#082417]/92 px-3.5 py-1 text-xs font-medium text-[#86efac] shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}

      <div className="pointer-events-auto flex w-full max-w-[460px] flex-col items-center">
        {/* Top Micro-Caption */}
        <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium tracking-wide text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          <span className="font-semibold text-white">{zone.name}</span>
          <span className="text-white/35">·</span>
          <span className="text-white/75">{zone.subtitle}</span>
          <span className="text-white/35">·</span>
          <span className="font-mono text-[#e8c27a]">₹{zone.price}</span>
        </div>

        {/* Standing Zone Switcher + Pass Quantity Stepper */}
        <div className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-white/[0.11] bg-[#080a10]/80 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
          {/* Switch between VIP Fanpit & ARR Fanpit */}
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.04] p-0.5">
            {FANPIT_ZONES.map((z) => {
              const active = z.id === activeFanpitId;
              const qty = fanpitPasses[z.id] ?? 0;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => enterFanpitView(z.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#1f9e5a] text-white shadow'
                      : 'text-white/70 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span>{z.shortName}</span>
                  {qty > 0 && (
                    <span className="rounded-full bg-black/30 px-1.5 py-0.2 font-mono text-[10px]">
                      {qty}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Standing Pass Quantity Controls */}
          <div className="flex items-center gap-2 pr-1">
            <Users className="hidden h-3.5 w-3.5 text-white/55 sm:block" />
            <button
              type="button"
              disabled={currentCount <= 0}
              onClick={() => adjustFanpitPass(activeFanpitId, -1)}
              aria-label={`Remove ${zone.name} standing pass`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white transition hover:border-white/40 hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-5 text-center font-mono text-xs font-bold text-white">
              {currentCount}
            </span>
            <button
              type="button"
              disabled={currentCount >= 6}
              onClick={() => adjustFanpitPass(activeFanpitId, 1)}
              aria-label={`Add ${zone.name} standing pass`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white transition hover:border-white/40 hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Summary Line */}
        <div className="mt-2 flex w-full items-center justify-between px-1 text-[11px] text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          <span className="font-medium text-white">
            {totalPasses > 0
              ? `${totalPasses} Standing ${totalPasses === 1 ? 'Pass' : 'Passes'} Selected`
              : `${zone.name} · Standing Area (No Seats)`}
          </span>
          <span className="font-mono text-white/75">
            {totalPasses > 0 ? `₹${totalAmount}` : `1 × ₹${zone.price}`}
          </span>
        </div>

        {/* Dual Pill Action Row */}
        <div className="mt-2 flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={exitFanpitView}
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-[#12151f]/88 px-5 text-xs font-semibold text-white shadow-lg backdrop-blur-xl transition hover:border-white/35 hover:bg-[#1b202e] cursor-pointer"
          >
            <Armchair className="h-3.5 w-3.5 text-white/80" />
            <span>Arena</span>
          </button>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#f0f1f4] px-6 text-xs font-bold text-[#0b0d14] shadow-[0_8px_28px_rgba(0,0,0,0.5)] transition hover:bg-white active:scale-[0.99] cursor-pointer"
          >
            {currentCount > 0 ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#138f4e]" />
                <span>
                  Book {totalPasses} {totalPasses === 1 ? 'pass' : 'passes'} · ₹{totalAmount}
                </span>
              </>
            ) : (
              <span>
                Select {zone.shortName} · ₹{zone.price}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
