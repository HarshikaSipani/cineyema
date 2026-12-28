export function Legend() {
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#e8d8cd] bg-[#140e16]/90 border border-[#3a2430] rounded-xl px-3.5 py-2"
      aria-label="Seat colour legend"
    >
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#22c55e] inline-block" aria-hidden="true" />
        Great (5)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#eab308] inline-block" aria-hidden="true" />
        Fair (3)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#dc2626] inline-block" aria-hidden="true" />
        Poor (1)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#f5b942] ring-2 ring-white/50 inline-block" aria-hidden="true" />
        Selected
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm border-2 border-white bg-transparent inline-block" aria-hidden="true" />
        Suggested
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#9333ea] inline-block" aria-hidden="true" />
        Held
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-sm bg-[#494452] inline-block" aria-hidden="true" />
        Booked
      </span>
    </div>
  );
}
