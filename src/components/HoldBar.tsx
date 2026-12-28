import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Download, Star, X } from "lucide-react";
import { SEAT_MAP, SHOWS } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

function formatMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Deterministic crisp SVG barcode for the retro movie ticket */
function TicketBarcode({ code }: { code: string }) {
  const bars = useMemo(() => {
    let seed = 42;
    for (let i = 0; i < code.length; i++) {
      seed = (seed * 31 + code.charCodeAt(i)) % 100000;
    }
    const list: Array<{ x: number; w: number }> = [];
    let x = 2;
    for (let i = 0; i < 42; i++) {
      seed = (seed * 16807) % 2147483647;
      const w = (seed % 3) + 1;
      const gap = ((seed >> 2) % 2) + 1.4;
      if (x + w < 176) list.push({ x, w });
      x += w + gap;
    }
    return list;
  }, [code]);

  return (
    <svg
      viewBox="0 0 180 42"
      className="w-full max-w-[200px] h-10"
      aria-label={`Barcode for ${code}`}
    >
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={42} fill="#141414" />
      ))}
    </svg>
  );
}

function computeBill(seatIds: string[], netTotal: number) {
  let baseTotal = 0;
  for (const id of seatIds) {
    const s = SEAT_MAP.get(id);
    baseTotal += s ? s.basePrice : 0;
  }
  const discount = Math.max(0, baseTotal - netTotal);
  const tax = Math.round(netTotal * 0.12);
  const grandTotal = netTotal + tax;
  return { baseTotal: baseTotal || netTotal, discount, net: netTotal, tax, grandTotal };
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
  const selectSeat = useStore((s) => s.selectSeat);
  const setCameraMode = useStore((s) => s.setCameraMode);
  const fetchState = useStore((s) => s.fetchState);

  const [viewerName, setViewerName] = useState("");
  const [viewerPhone, setViewerPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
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
    const nameTrim = viewerName.trim();
    const phoneTrim = viewerPhone.trim();
    if (!nameTrim) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!/^[0-9+\-\s()]{7,18}$/.test(phoneTrim)) {
      setFormError("Please enter a valid phone number.");
      return;
    }
    setFormError(null);
    setConfirming(true);
    await confirmHold();
    setConfirming(false);
    setCheckoutOpen(false);
  };

  const todayFormatted = useMemo(() => {
    const d = new Date();
    const day = d.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const yyyy = d.getFullYear();
    return { full: `${day}, ${mm}/${dd}/${yyyy}`, short: `${mm}/${dd}/${yyyy}` };
  }, []);

  const handleDownloadTicket = () => {
    if (!lastBooking) return;
    const bill = computeBill(lastBooking.seatIds, lastBooking.total);
    const firstSeat = SEAT_MAP.get(lastBooking.seatIds[0]);
    const rowLetter = firstSeat?.row ?? lastBooking.seatIds[0]?.[0] ?? "H";
    const seatNums = lastBooking.seatIds.map((id) => id.slice(1)).join(", ");
    const admitLabel =
      lastBooking.seatIds.length === 1
        ? "ADMIT ONE"
        : `ADMIT ${lastBooking.seatIds.length}`;

    const ticketHtml = `<!doctype html>
<html><head><meta charset="utf-8"><title>CinEyeMa Ticket ${lastBooking.bookingId}</title>
<style>
  body{margin:0;padding:40px;background:#111113;display:flex;justify-content:center;font-family:'Courier New',monospace;color:#141414}
  .ticket{display:flex;background:#faf7f0;border:3px solid #141414;max-width:760px;width:100%;box-shadow:0 18px 40px rgba(0,0,0,0.45)}
  .main{flex:1;padding:20px 22px;border-right:2px dashed #6D1528}
  .stub{width:200px;padding:18px 16px;display:flex;flex-direction:column;justify-content:space-between}
  .title{font-size:28px;font-weight:900;letter-spacing:3px;text-align:center;border-bottom:2px dashed #141414;padding-bottom:10px;margin-bottom:14px}
  .grid{display:flex;justify-content:space-between;gap:16px;font-size:13px;line-height:1.6}
  .bottom{margin-top:16px;padding-top:10px;border-top:2px dashed #141414;display:flex;justify-content:space-between;align-items:center;font-weight:700}
  .box{background:#141414;color:#faf7f0;padding:3px 10px}
  .row{display:flex;justify-content:space-between;font-size:12px;margin:4px 0}
  .screen{text-align:center;margin-top:12px}
  .screen-badge{background:#141414;color:#faf7f0;padding:3px 10px;letter-spacing:3px;font-size:12px;display:inline-block}
  .screen-num{font-size:52px;font-weight:900;line-height:1;margin-top:4px}
</style></head>
<body><div class="ticket">
  <div class="main">
    <div class="title">JAILER 2</div>
    <div class="grid">
      <div>
        <div><strong>${todayFormatted.full}</strong></div>
        <div><strong>${lastBooking.show.toUpperCase()}</strong></div>
        <div>CIN-EYE-MA LUXURY HALL</div>
        <div style="margin-top:10px;font-size:11px">TICKET OWNER: ${viewerName.trim().toUpperCase()}</div>
        <div style="font-size:11px">PHONE: ${viewerPhone.trim()}</div>
        <div style="font-size:11px">TICKET NO: ${lastBooking.bookingId}</div>
      </div>
      <div style="text-align:right">
        <div><strong>RATED UA</strong> • PREMIUM</div>
        <div style="margin-top:12px;font-size:11px">ENJOY THE FILM!</div>
        <div style="margin-top:10px;letter-spacing:2px;font-size:10px">*IT'S MOVIE TIME*</div>
      </div>
    </div>
    <div class="bottom">
      <span>ROW <span class="box">${rowLetter}</span></span>
      <span>SEAT NO <span class="box">${seatNums}</span></span>
      <span class="box">${admitLabel}</span>
    </div>
  </div>
  <div class="stub">
    <div>
      <div style="font-size:10px;display:flex;justify-content:space-between;margin-bottom:8px"><span>${lastBooking.bookingId}</span><span>${todayFormatted.short}</span></div>
      <div class="row"><span>NET:</span><span>Rs ${bill.baseTotal}</span></div>
      <div class="row"><span>DISC:</span><span>-Rs ${bill.discount}</span></div>
      <div class="row"><span>TAX (12%):</span><span>Rs ${bill.tax}</span></div>
      <div class="row" style="border-top:1px solid #141414;padding-top:4px;font-weight:900;font-size:14px"><span>TOTAL:</span><span>Rs ${bill.grandTotal}</span></div>
    </div>
    <div class="screen">
      <div class="screen-badge">CINEMA</div>
      <div class="screen-num">1</div>
    </div>
  </div>
</div></body></html>`;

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
  const holdBill = activeHold
    ? computeBill(activeHold.seatIds, activeHold.total)
    : null;
  const ticketBill = lastBooking
    ? computeBill(lastBooking.seatIds, lastBooking.total)
    : null;

  const ticketRow = lastBooking
    ? SEAT_MAP.get(lastBooking.seatIds[0])?.row ?? lastBooking.seatIds[0]?.[0] ?? "H"
    : "";
  const ticketSeatNums = lastBooking
    ? lastBooking.seatIds.map((id) => id.slice(1)).join(", ")
    : "";
  const admitText = lastBooking
    ? lastBooking.seatIds.length === 1
      ? "ADMIT ONE"
      : `ADMIT ${lastBooking.seatIds.length}`
    : "";

  return (
    <>
      {/* Slim floating status bar when error or collapsed active hold */}
      {(holdError || (activeHold && !checkoutOpen)) && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-24px)] max-w-md space-y-2">
          {holdError && (
            <div
              role="alert"
              className="bg-[#36141d] border border-[#A52A43] px-4 py-3 text-sm text-[#F4EFE7]"
            >
              {holdError}
            </div>
          )}

          {activeHold && !checkoutOpen && holdBill && (
            <div className="bg-[#111113]/95 border border-[#D6B477] px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="text-xs sm:text-sm">
                <span className="text-[#D6B477] font-semibold">
                  Held: {activeHold.seatIds.join(", ")}
                </span>{" "}
                • Rs {holdBill.grandTotal} •{" "}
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
      )}

      {/* Sharp-Edged Midnight Burgundy Hold & Bill Checkout Modal */}
      {activeHold && checkoutOpen && holdBill && (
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
                  Seat Hold Active • Billing Summary
                </p>
                <h2 id="checkout-title" className="text-xl font-bold mt-0.5">
                  Jailer 2 • {activeHold.show}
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
                    Fair Access VIP Discount Applied
                  </span>
                )}
              </div>
            )}

            {/* Detailed Itemized Bill */}
            <div className="bg-[#17161A] border border-[#2b262f] p-4 space-y-2 text-sm font-mono">
              <div className="flex justify-between">
                <span className="text-[#89858A]">SEATS ({activeHold.seatIds.length})</span>
                <strong className="text-[#F4EFE7]">{activeHold.seatIds.join(", ")}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">NET SUBTOTAL</span>
                <span>Rs {holdBill.baseTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">FAIR ACCESS DISCOUNT</span>
                <span className={holdBill.discount > 0 ? "text-[#86efac]" : "text-[#89858A]"}>
                  -Rs {holdBill.discount.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#89858A]">GST / TAX (12%)</span>
                <span>Rs {holdBill.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-[#D6B477]/30 pt-2.5 text-base">
                <span className="text-[#D6B477] font-bold">GRAND TOTAL</span>
                <strong className="text-[#D6B477]">Rs {holdBill.grandTotal.toFixed(2)}</strong>
              </div>
            </div>

            {/* Required Guest Name & Phone Number */}
            <form onSubmit={handleConfirm} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block text-xs text-[#e8d6c9] space-y-1">
                  <span>Full Name *</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={viewerName}
                    onChange={(e) => {
                      setFormError(null);
                      setViewerName(e.target.value);
                    }}
                    placeholder="Enter your name"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#D6B477]/35 px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
                <label className="block text-xs text-[#e8d6c9] space-y-1">
                  <span>Phone Number *</span>
                  <input
                    type="tel"
                    required
                    maxLength={18}
                    value={viewerPhone}
                    onChange={(e) => {
                      setFormError(null);
                      setViewerPhone(e.target.value);
                    }}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full min-h-[42px] bg-[#17161A] border border-[#D6B477]/35 px-3 text-sm text-[#F4EFE7] placeholder:text-[#6e6a70]"
                  />
                </label>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-[#fca5a5]">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={confirming || remainingMs <= 0}
                  className="min-h-[48px] flex-1 px-5 bg-[#6D1528] hover:bg-[#A52A43] border border-[#D6B477]/50 text-[#F4EFE7] font-semibold text-sm uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  {confirming ? "Generating Ticket…" : "Confirm & Generate Ticket"}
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

      {/* Retro Classic Movie Ticket Modal (Matching Uploaded Ticket Template) */}
      {lastBooking && ticketBill && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-title"
        >
          <div className="w-full max-w-3xl space-y-4">
            {/* The Retro Horizontal Paper Ticket */}
            <div className="relative bg-[#faf7f0] text-[#141414] border-4 border-[#141414] shadow-[0_24px_70px_rgba(0,0,0,0.75)] font-mono flex flex-col md:flex-row overflow-hidden">
              {/* Left Main Ticket Section */}
              <div className="relative flex-1 p-5 sm:p-6 border-b-2 md:border-b-0 md:border-r-2 border-dashed border-[#6D1528]/50">
                {/* Inner classic frame */}
                <div className="border-2 border-[#141414] p-4 space-y-3 relative">
                  {/* Subtle vintage watermark */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.07] -rotate-6"
                  >
                    <span className="text-6xl font-black tracking-[0.2em] text-[#6D1528]">
                      CINEMA
                    </span>
                  </div>

                  {/* Movie Title Header */}
                  <div className="border-b-2 border-dashed border-[#141414] pb-2.5 text-center relative z-10">
                    <h2
                      id="ticket-title"
                      className="text-2xl sm:text-3xl font-black tracking-[0.18em] uppercase text-[#141414]"
                    >
                      JAILER 2
                    </h2>
                  </div>

                  {/* Middle Info Grid + Barcode */}
                  <div className="grid sm:grid-cols-2 gap-4 pt-1 relative z-10 text-xs sm:text-sm">
                    <div className="space-y-1">
                      <p className="font-bold tracking-wide">{todayFormatted.full}</p>
                      <p className="font-bold text-base">{lastBooking.show.toUpperCase()}</p>
                      <p className="font-semibold text-[#333]">CIN-EYE-MA LUXURY HALL</p>

                      <div className="pt-3 text-[11px] space-y-0.5 text-[#2a2a2a]">
                        <p>
                          TICKET OWNER:{" "}
                          <strong className="uppercase">{viewerName.trim()}</strong>
                        </p>
                        <p>
                          PHONE: <strong>{viewerPhone.trim()}</strong>
                        </p>
                        <p>
                          TICKET NO: <strong>{lastBooking.bookingId}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-start sm:items-end justify-between gap-2">
                      <div className="text-right">
                        <span className="font-bold text-xs tracking-wider">RATED UA</span>
                        <span className="text-[11px] ml-2 text-[#444]">
                          {fairAccessActive ? "FAIR ACCESS" : "REGULAR"}
                        </span>
                        <p className="text-[11px] mt-2 text-[#333]">
                          MESSAGE: ENJOY THE FILM!
                        </p>
                      </div>
                      <div className="w-full flex flex-col items-start sm:items-end">
                        <TicketBarcode code={lastBooking.bookingId} />
                        <span className="text-[10px] tracking-[0.26em] font-bold mt-1">
                          *IT&apos;S MOVIE TIME*
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row / Seat / Admit Bar */}
                  <div className="border-t-2 border-dashed border-[#141414] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold relative z-10">
                    <div className="flex items-center gap-2">
                      <span>ROW</span>
                      <span className="bg-[#141414] text-[#faf7f0] px-2.5 py-0.5">
                        {ticketRow}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>SEAT NO</span>
                      <span className="bg-[#141414] text-[#faf7f0] px-2.5 py-0.5">
                        {ticketSeatNums}
                      </span>
                    </div>
                    <span className="bg-[#141414] text-[#faf7f0] px-3 py-0.5 tracking-widest">
                      {admitText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Vertical CINEMA Divider Strip */}
              <div
                aria-hidden="true"
                className="hidden md:flex items-center justify-center w-6 bg-[#faf7f0] text-[#A52A43]/45 text-[10px] font-black tracking-[0.35em] select-none"
                style={{ writingMode: "vertical-rl" }}
              >
                CINEMA CINEMA CINEMA
              </div>

              {/* Right Tear-Off Bill Stub */}
              <div className="md:w-52 p-5 flex flex-col justify-between gap-4 bg-[#faf7f0]">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[10px] text-[#555] pb-1 border-b border-[#141414]/20">
                    <span>{lastBooking.bookingId}</span>
                    <span>{todayFormatted.short}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>NET:</span>
                    <span>Rs {ticketBill.baseTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>DISC:</span>
                    <span>-Rs {ticketBill.discount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>TAX:</span>
                    <span>Rs {ticketBill.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm pt-1.5 border-t border-[#141414]">
                    <span>TOTAL:</span>
                    <span>Rs {ticketBill.grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="text-center pt-2">
                  <span className="inline-block bg-[#141414] text-[#faf7f0] px-3 py-0.5 text-xs font-bold tracking-[0.28em]">
                    CINEMA
                  </span>
                  <div className="text-6xl font-black leading-none mt-1 text-[#141414]">
                    1
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons Below Ticket */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadTicket}
                className="min-h-[46px] px-6 bg-[#D6B477] hover:bg-[#F4EFE7] text-[#111113] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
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
                className="min-h-[46px] px-5 bg-[#6D1528] hover:bg-[#A52A43] text-[#F4EFE7] font-semibold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Star className="w-4 h-4 text-[#D6B477]" aria-hidden="true" />
                Rate Your Seat
              </button>
              <button
                type="button"
                onClick={() => {
                  clearLastBooking();
                  selectSeat(null, false);
                  setCameraMode("orbit");
                }}
                className="min-h-[46px] px-5 bg-[#18161B] hover:bg-[#25212a] border border-[#D6B477]/45 text-[#F4EFE7] font-semibold text-xs uppercase tracking-wider cursor-pointer"
              >
                Book Another Seat
              </button>
              <button
                type="button"
                onClick={clearLastBooking}
                aria-label="Close ticket"
                className="min-h-[46px] px-4 bg-[#111113] hover:bg-[#241e26] border border-white/20 text-xs text-[#F4EFE7] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
