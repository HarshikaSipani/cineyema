import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Clock, Download, Star, Ticket, X } from "lucide-react";
import { SEAT_MAP, SHOWS, getSeatComfortSpecs } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

function formatMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Deterministic inline SVG QR code generated from the bookingId */
function TicketQRCode({ value }: { value: string }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = Array.from({ length: 15 }, () =>
      Array(15).fill(false)
    );
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const border = r === 0 || r === 4 || c === 0 || c === 4;
          const center = r === 2 && c === 2;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, 10);
    drawFinder(10, 0);

    let s = Math.abs(hash) || 1337;
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        const inFinder =
          (r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6);
        if (inFinder) continue;
        s = (s * 16807) % 2147483647;
        grid[r][c] = s % 2 === 0;
      }
    }
    return grid;
  }, [value]);

  return (
    <svg
      width="104"
      height="104"
      viewBox="0 0 15 15"
      aria-label={`QR code for booking ${value}`}
      className="bg-[#F4EFE7] p-2 shrink-0"
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111113" />
          ) : null
        )
      )}
    </svg>
  );
}

export function HoldBar() {
  const activeHold = useStore((s) => s.activeHold);
  const lastBooking = useStore((s) => s.lastBooking);
  const holdError = useStore((s) => s.holdError);
  const checkoutOpen = useStore((s) => s.checkoutOpen);
  const setCheckoutOpen = useStore((s) => s.setCheckoutOpen);
  const serverTimeOffset = useStore((s) => s.serverTimeOffset);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const releaseHold = useStore((s) => s.releaseHold);
  const confirmHold = useStore((s) => s.confirmHold);
  const announce = useStore((s) => s.announce);
  const openFeedbackModal = useStore((s) => s.openFeedbackModal);
  const clearLastBooking = useStore((s) => s.clearLastBooking);
  const fetchState = useStore((s) => s.fetchState);

  const [viewerName, setViewerName] = useState("");
  const [viewerContact, setViewerContact] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const announcedMarks = useRef<Set<string>>(new Set());

  useEffect(() => {
    announcedMarks.current.clear();
  }, [activeHold?.holdId]);

  useEffect(() => {
    if (!activeHold) {
      setRemainingMs(0);
      return;
    }

    const tick = () => {
      const serverNow = Date.now() + serverTimeOffset;
      const rem = Math.max(0, activeHold.expiresAt - serverNow);
      setRemainingMs(rem);

      const sec = Math.ceil(rem / 1000);
      if (sec <= 300 && sec > 295 && !announcedMarks.current.has("5m")) {
        announcedMarks.current.add("5m");
        announce("5 minutes left on your seat hold.");
      } else if (sec <= 60 && sec > 55 && !announcedMarks.current.has("1m")) {
        announcedMarks.current.add("1m");
        announce("1 minute left on your seat hold.");
      } else if (rem <= 0 && !announcedMarks.current.has("exp")) {
        announcedMarks.current.add("exp");
        announce("Your seat hold has expired.");
        void fetchState();
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [activeHold, serverTimeOffset, announce, fetchState]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirming(true);
    await confirmHold();
    setConfirming(false);
    setCheckoutOpen(false);
  };

  const handleDownloadTicket = () => {
    if (!lastBooking) return;
    const firstSeat = SEAT_MAP.get(lastBooking.seatIds[0]);
    const specs = firstSeat ? getSeatComfortSpecs(firstSeat) : null;
    const accessLine = firstSeat
      ? firstSeat.steps === 0
        ? `Step-free access via ${specs?.nearestDoor}`
        : `${firstSeat.steps} steps via ${specs?.nearestDoor}`
      : "Standard auditorium entry";

    const ticketHtml = `<!doctype html>
<html><head><meta charset="utf-8"><title>CinEyeMa Ticket ${lastBooking.bookingId}</title>
<style>body{font-family:system-ui,sans-serif;background:#111113;color:#F4EFE7;padding:40px;display:flex;justify-content:center}
.card{max-width:520px;width:100%;border:2px solid #D6B477;background:#18161B;padding:28px}
h1{margin:0 0 8px;color:#D6B477;letter-spacing:2px}
.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #2b262f}
.note{margin-top:16px;font-size:12px;color:#89858A}</style></head>
<body><div class="card"><h1>CIN-EYE-MA DIGITAL TICKET</h1>
<div class="row"><span>Booking ID</span><strong>${lastBooking.bookingId}</strong></div>
<div class="row"><span>Movie</span><strong>Raat Ki Rail</strong></div>
<div class="row"><span>Show Time</span><strong>${lastBooking.show}</strong></div>
<div class="row"><span>Seats</span><strong>${lastBooking.seatIds.join(", ")}</strong></div>
${viewerName.trim() ? `<div class="row"><span>Guest</span><strong>${viewerName.trim()}</strong></div>` : ""}
<div class="row"><span>Access</span><strong>${accessLine}</strong></div>
<div class="row"><span>Total (Pay at counter)</span><strong>Rs ${lastBooking.total}</strong></div>
<p class="note">${lastBooking.notice}</p></div></body></html>`;

    const blob = new Blob([ticketHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cineyema-ticket-${lastBooking.bookingId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeHold && !lastBooking && !holdError) return null;

  const activeShowInfo = activeHold
    ? SHOWS.find((s) => s.time === activeHold.show)
    : null;
  const fairAccessActive =
    stepFree || wheelchair || needs.includes("fewerSteps");

  return (
    <>
      {/* Slim floating status bar when error or collapsed active hold */}
      <div className="space-y-2">
        {holdError && (
          <div
            role="alert"
            className="bg-[#36141d] border border-[#A52A43] px-4 py-3 text-sm text-[#F4EFE7]"
          >
            {holdError}
          </div>
        )}

        {activeHold && !checkoutOpen && (
          <div className="bg-[#111113]/95 border border-[#D6B477] px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <span className="text-[#D6B477] font-semibold">
                Held: {activeHold.seatIds.join(", ")}
              </span>{" "}
              • Rs {activeHold.total} •{" "}
              <span className="font-mono">{formatMMSS(remainingMs)}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="min-h-[36px] px-3 bg-[#6D1528] hover:bg-[#A52A43] text-xs font-semibold text-[#F4EFE7] uppercase tracking-wider cursor-pointer"
              >
                Checkout
              </button>
              <button
                type="button"
                onClick={() => void releaseHold()}
                className="min-h-[36px] px-2.5 bg-[#1e1b20] border border-[#3a333d] text-xs text-[#F4EFE7] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sharp-Edged Midnight Burgundy Hold & Checkout Modal */}
      {activeHold && checkoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-title"
        >
          <div className="w-full max-w-lg bg-[#111113] border border-[#D6B477]/50 text-[#F4EFE7] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#27242A] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#D6B477]">
                  Seat Hold Active
                </p>
                <h2 id="checkout-title" className="text-xl font-bold mt-0.5">
                  Raat Ki Rail • {activeHold.show}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1b171d] border border-[#D6B477]/40 font-mono text-sm font-semibold text-[#D6B477]">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  {formatMMSS(remainingMs)}
                </span>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  aria-label="Minimize checkout"
                  className="min-h-[38px] min-w-[38px] border border-[#2f2a33] hover:bg-[#1e1a21] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Audio description & captions badges */}
            {activeShowInfo && (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 bg-[#18161B] border border-[#D6B477]/30 text-[#F4EFE7]">
                  Audio Description: {activeShowInfo.audioDescription ? "Yes" : "No"}
                </span>
                <span className="px-2.5 py-1 bg-[#18161B] border border-[#D6B477]/30 text-[#F4EFE7]">
                  Captions: Yes
                </span>
                {fairAccessActive && (
                  <span className="px-2.5 py-1 bg-[#6D1528] border border-[#D6B477]/50 text-[#F4EFE7]">
                    Fair Access VIP Discount Applied (Rs 320)
                  </span>
                )}
              </div>
            )}

            {/* Seat & price breakdown */}
            <div className="bg-[#17161A] border border-[#2b262f] p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#89858A]">Selected seats</span>
                <strong className="text-[#F4EFE7]">{activeHold.seatIds.join(", ")}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">Tickets</span>
                <span>{activeHold.seatIds.length}</span>
              </div>
              <div className="flex justify-between border-t border-[#2b262f] pt-2 text-base">
                <span className="text-[#D6B477] font-semibold">Total (Pay at counter)</span>
                <strong className="text-[#D6B477]">Rs {activeHold.total}</strong>
              </div>
            </div>

            {/* Optional viewer details (no card details) */}
            <form onSubmit={handleConfirm} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block text-xs text-[#89858A] space-y-1">
                  <span>Your name (optional)</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={viewerName}
                    onChange={(e) => setViewerName(e.target.value)}
                    placeholder="e.g. Ananya"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#342e38] px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
                <label className="block text-xs text-[#89858A] space-y-1">
                  <span>Email or phone (optional)</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={viewerContact}
                    onChange={(e) => setViewerContact(e.target.value)}
                    placeholder="For ticket copy"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#342e38] px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
              </div>

              <p className="text-xs text-[#89858A]">
                Demo booking. No payment taken. No card details required.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={confirming || remainingMs <= 0}
                  className="min-h-[48px] flex-1 px-5 bg-[#6D1528] hover:bg-[#A52A43] border border-[#D6B477]/50 text-[#F4EFE7] font-semibold text-sm uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  {confirming ? "Confirming…" : "Confirm Booking"}
                </button>
                <button
                  type="button"
                  onClick={() => void releaseHold()}
                  className="min-h-[48px] px-5 bg-[#19171c] hover:bg-[#25212a] border border-[#3a333d] text-sm text-[#F4EFE7] cursor-pointer"
                >
                  Cancel Hold
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Luxury Sharp-Edged Digital Cinema Ticket Modal */}
      {lastBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-title"
        >
          <div className="w-full max-w-lg bg-[#111113] border-2 border-[#D6B477] text-[#F4EFE7] shadow-2xl">
            <div className="bg-[#6D1528] px-6 py-4 flex items-center justify-between border-b border-[#D6B477]/50">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#D6B477]" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#F4EFE7]">
                  Cin-eye-ma Digital Ticket
                </span>
              </div>
              <button
                type="button"
                onClick={clearLastBooking}
                aria-label="Close ticket"
                className="p-1 text-[#F4EFE7]/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#86efac]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Booking Confirmed
                  </div>
                  <h2 id="ticket-title" className="text-2xl font-bold text-[#F4EFE7]">
                    Raat Ki Rail
                  </h2>
                  <p className="font-mono text-sm text-[#D6B477] font-semibold">
                    {lastBooking.bookingId}
                  </p>
                </div>
                <TicketQRCode value={lastBooking.bookingId} />
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#17161A] border border-[#2b262f] p-4 text-sm">
                <div>
                  <span className="text-xs text-[#89858A] block">Show Time</span>
                  <strong>{lastBooking.show}</strong>
                </div>
                <div>
                  <span className="text-xs text-[#89858A] block">Seats</span>
                  <strong className="text-[#D6B477]">{lastBooking.seatIds.join(", ")}</strong>
                </div>
                <div>
                  <span className="text-xs text-[#89858A] block">Total (Pay at counter)</span>
                  <strong>Rs {lastBooking.total}</strong>
                </div>
                <div>
                  <span className="text-xs text-[#89858A] block">Access</span>
                  <strong>
                    {(() => {
                      const s = SEAT_MAP.get(lastBooking.seatIds[0]);
                      if (!s) return "Main Hall";
                      const sp = getSeatComfortSpecs(s);
                      return s.steps === 0
                        ? `Step-free • ${sp.nearestDoor}`
                        : `${s.steps} steps • ${sp.nearestDoor}`;
                    })()}
                  </strong>
                </div>
                {viewerName.trim() && (
                  <div className="col-span-2 border-t border-[#2b262f] pt-2">
                    <span className="text-xs text-[#89858A] block">Guest</span>
                    <strong>
                      {viewerName.trim()}
                      {viewerContact.trim() ? ` (${viewerContact.trim()})` : ""}
                    </strong>
                  </div>
                )}
              </div>

              <p className="text-xs text-[#89858A]">{lastBooking.notice}</p>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTicket}
                  className="min-h-[46px] flex-1 px-4 bg-[#D6B477] hover:bg-[#F4EFE7] text-[#111113] font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download Ticket
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const seat = lastBooking.seatIds[0];
                    clearLastBooking();
                    openFeedbackModal(seat);
                  }}
                  className="min-h-[46px] px-4 bg-[#6D1528] hover:bg-[#A52A43] text-[#F4EFE7] font-semibold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Star className="w-4 h-4 text-[#D6B477]" aria-hidden="true" />
                  Rate Your Seat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
