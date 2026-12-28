import { useMemo, useState } from 'react';
import {
  Armchair,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  X,
} from 'lucide-react';
import { ALL_SEATS, SEATS_BY_ID, SeatData } from '../../shared/hall';
import { useVenueStore } from '../store';

function SeatIcon({
  seat,
  isViewing,
  isInCart,
  onClick,
}: {
  seat: SeatData;
  isViewing: boolean;
  isInCart: boolean;
  onClick: () => void;
}) {
  if (seat.isBooked) {
    return (
      <div
        title={`${seat.row}${seat.number} · Booked`}
        className="flex h-7 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-black/55 text-white/30 sm:h-8 sm:w-7"
      >
        <X className="h-3 w-3 stroke-[2.2]" />
      </div>
    );
  }

  const active = isViewing || isInCart;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${seat.sectionName} · ${seat.row}${seat.number} · ₹${seat.price}`}
      aria-label={`${seat.sectionName}, Row ${seat.row} Seat ${seat.number}, ${seat.price} rupees`}
      className={`relative flex h-7 w-6 shrink-0 items-center justify-center rounded-[7px] transition-all duration-150 sm:h-8 sm:w-7 cursor-pointer ${
        active
          ? 'scale-105 bg-gradient-to-b from-[#2bd47d] to-[#138f4e] text-[#052915] shadow-[0_0_16px_rgba(36,214,122,0.55)] ring-1 ring-[#86f7bc]'
          : 'border border-white/28 bg-[#0b0d14]/75 text-white/75 hover:scale-105 hover:border-white/75 hover:bg-white/15 hover:text-white'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 sm:h-[18px] sm:w-[18px]"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="5.5"
          y="3.5"
          width="13"
          height="11.5"
          rx="3"
          fill={active ? 'rgba(255,255,255,0.22)' : 'transparent'}
          stroke="currentColor"
          strokeWidth={active ? '1.8' : '1.4'}
        />
        <rect
          x="4.5"
          y="14.5"
          width="15"
          height="5"
          rx="2"
          fill={active ? 'rgba(255,255,255,0.32)' : 'transparent'}
          stroke="currentColor"
          strokeWidth={active ? '1.8' : '1.4'}
        />
        <path
          d="M3.5 11.5V16.5M20.5 11.5V16.5"
          stroke="currentColor"
          strokeWidth={active ? '2' : '1.5'}
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

/**
 * Compact floating bottom seat-row dock for Concert Arena Seat View:
 * - Shows a centered window of miniature seat icons for the active section & row
 * - Subtle ghosted row above for depth
 * - Circular Prev/Next seat & Row Up/Down buttons + Hall / Select Seat pills
 */
export function SeatRowDock() {
  const activeSeatId = useVenueStore((s) => s.activeSeatId);
  const cartSeatIds = useVenueStore((s) => s.cartSeatIds);
  const enterSeatView = useVenueStore((s) => s.enterSeatView);
  const exitSeatView = useVenueStore((s) => s.exitSeatView);
  const stepSeat = useVenueStore((s) => s.stepSeat);
  const stepRow = useVenueStore((s) => s.stepRow);
  const toggleCartSeat = useVenueStore((s) => s.toggleCartSeat);

  const [bookedToast, setBookedToast] = useState<string | null>(null);

  const activeSeat = SEATS_BY_ID[activeSeatId];
  if (!activeSeat) return null;

  // All seats in the current section & row
  const fullRowSeats = useMemo(
    () =>
      ALL_SEATS.filter(
        (s) => s.sectionId === activeSeat.sectionId && s.rowIndex === activeSeat.rowIndex
      ).sort((a, b) => a.number - b.number),
    [activeSeat.sectionId, activeSeat.rowIndex]
  );

  // Keep a neat centered window of up to 12 seats around the active seat (zero scrollbar clutter!)
  const visibleRowSeats = useMemo(() => {
    const maxVisible = 12;
    if (fullRowSeats.length <= maxVisible) return fullRowSeats;
    const activeIdx = fullRowSeats.findIndex((s) => s.id === activeSeat.id);
    const start = Math.max(
      0,
      Math.min(fullRowSeats.length - maxVisible, activeIdx - Math.floor(maxVisible / 2))
    );
    return fullRowSeats.slice(start, start + maxVisible);
  }, [fullRowSeats, activeSeat.id]);

  // Check if adjacent rows exist in this section
  const hasPrevRow = useMemo(
    () =>
      ALL_SEATS.some(
        (s) => s.sectionId === activeSeat.sectionId && s.rowIndex === activeSeat.rowIndex - 1
      ),
    [activeSeat.sectionId, activeSeat.rowIndex]
  );
  const hasNextRow = useMemo(
    () =>
      ALL_SEATS.some(
        (s) => s.sectionId === activeSeat.sectionId && s.rowIndex === activeSeat.rowIndex + 1
      ),
    [activeSeat.sectionId, activeSeat.rowIndex]
  );

  const prevRowLetter = useMemo(() => {
    const found = ALL_SEATS.find(
      (s) => s.sectionId === activeSeat.sectionId && s.rowIndex === activeSeat.rowIndex - 1
    );
    return found?.row ?? null;
  }, [activeSeat.sectionId, activeSeat.rowIndex]);

  const isViewingInCart = cartSeatIds.includes(activeSeat.id);
  const selectedSeats = cartSeatIds.map((id) => SEATS_BY_ID[id]).filter(Boolean);
  const totalAmount = selectedSeats.reduce((sum, s) => sum + s.price, 0);

  const handleSeatIconClick = (seat: SeatData) => {
    if (seat.id === activeSeat.id) {
      toggleCartSeat(seat.id);
    } else {
      enterSeatView(seat.id);
    }
  };

  const handlePrimaryAction = () => {
    if (!isViewingInCart) {
      toggleCartSeat(activeSeat.id);
      return;
    }
    const labels = selectedSeats.map((s) => `${s.row}${s.number}`).join(', ');
    setBookedToast(`Reserved ${labels} (₹${totalAmount})`);
    window.setTimeout(() => setBookedToast(null), 3500);
  };

  const summaryLabel =
    selectedSeats.length > 0
      ? selectedSeats.length === 1
        ? `${selectedSeats[0].sectionName} · Row ${selectedSeats[0].row} Seat ${selectedSeats[0].number}`
        : `${selectedSeats.length} Seats · ${selectedSeats.map((s) => `${s.row}${s.number}`).join(', ')}`
      : `${activeSeat.sectionName} · Row ${activeSeat.row} Seat ${activeSeat.number}`;

  const priceSummary =
    selectedSeats.length > 0
      ? `${selectedSeats.length} × ₹${Math.round(totalAmount / selectedSeats.length)}`
      : `1 × ₹${activeSeat.price}`;

  return (
    <div className="pointer-events-none fixed right-3 bottom-4 left-3 z-20 flex flex-col items-center">
      {bookedToast && (
        <div className="mb-2 rounded-full border border-[#34d399]/40 bg-[#082417]/92 px-3.5 py-1 text-xs font-medium text-[#86efac] shadow-xl backdrop-blur-md">
          {bookedToast}
        </div>
      )}

      <div className="pointer-events-auto flex w-full max-w-[600px] flex-col items-center">
        {/* Top Row & Section Micro-Caption */}
        <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium tracking-wide text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          <span className="font-semibold text-white">Row {activeSeat.row}</span>
          <span className="text-white/35">·</span>
          <span className="text-white/75">{activeSeat.sectionName}</span>
          <span className="text-white/35">·</span>
          <span className="font-mono text-[#f3cb7a]">₹{activeSeat.price}</span>
        </div>

        {/* Subtle Ghosted Row Ahead for Depth */}
        {prevRowLetter && (
          <div
            aria-hidden="true"
            className="mb-1 hidden items-center gap-1.5 opacity-25 scale-[0.88] pointer-events-none sm:flex"
          >
            <span className="w-3 text-center font-mono text-[9px] text-white/60">
              {prevRowLetter}
            </span>
            {visibleRowSeats.map((s) => (
              <div
                key={`g-${s.id}`}
                className="h-4 w-4 rounded-[4px] border border-white/35 bg-white/10"
              />
            ))}
            <span className="w-3 text-center font-mono text-[9px] text-white/60">
              {prevRowLetter}
            </span>
          </div>
        )}

        {/* Active Seat Row Strip + Prev/Next & Row Up/Down Controls */}
        <div className="flex items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#080a10]/76 px-2.5 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:gap-3 sm:px-3.5">
          <button
            type="button"
            onClick={() => stepSeat(-1)}
            aria-label="Previous seat"
            title="Previous seat"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1.5 py-0.5 sm:gap-1.5">
            <span className="w-3 text-center font-mono text-[10px] font-semibold text-white/55">
              {activeSeat.row}
            </span>

            {visibleRowSeats.map((s) => (
              <SeatIcon
                key={s.id}
                seat={s}
                isViewing={s.id === activeSeat.id}
                isInCart={cartSeatIds.includes(s.id)}
                onClick={() => handleSeatIconClick(s)}
              />
            ))}

            <span className="w-3 text-center font-mono text-[10px] font-semibold text-white/55">
              {activeSeat.row}
            </span>
          </div>

          <button
            type="button"
            onClick={() => stepSeat(1)}
            aria-label="Next seat"
            title="Next seat"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          {/* Row Up / Down Stack */}
          <div className="ml-0.5 flex flex-col gap-1 border-l border-white/10 pl-2">
            <button
              type="button"
              disabled={!hasPrevRow}
              onClick={() => stepRow(-1)}
              aria-label="Move one row closer"
              title="Row closer"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white/85 transition hover:border-white/40 hover:bg-white/20 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!hasNextRow}
              onClick={() => stepRow(1)}
              aria-label="Move one row further back"
              title="Row further back"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white/85 transition hover:border-white/40 hover:bg-white/20 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Summary Line */}
        <div className="mt-2 flex w-full max-w-[440px] items-center justify-between px-1 text-[11px] text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          <span className="truncate font-medium text-white">{summaryLabel}</span>
          <span className="shrink-0 font-mono text-white/75">{priceSummary}</span>
        </div>

        {/* Sleek Dual Pill Footer */}
        <div className="mt-2 flex w-full max-w-[440px] items-center gap-2.5">
          <button
            type="button"
            onClick={exitSeatView}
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
            {isViewingInCart ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#138f4e]" />
                <span>
                  Book {selectedSeats.length === 1 ? 'seat' : `${selectedSeats.length} seats`} · ₹
                  {totalAmount}
                </span>
              </>
            ) : (
              <span>
                Select {activeSeat.row}
                {activeSeat.number} · ₹{activeSeat.price}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
