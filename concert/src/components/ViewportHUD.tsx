import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Eye,
  Footprints,
  Layers,
  MapPin,
  Orbit,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  FANPIT_BY_ID,
  SEATS_BY_ID,
  WALKTHROUGH_BY_ID,
  WALKTHROUGH_NODES,
} from '../../shared/hall';
import { useVenueStore } from '../store';
import { SeatRowDock } from './SeatRowDock';
import { FanpitDock } from './FanpitDock';

const ZONE_GROUPS: Array<{
  zone: 'lobby' | 'fanpit' | 'vip' | 'stands';
  title: string;
}> = [
  { zone: 'lobby', title: 'Lobby, Food & Exits' },
  { zone: 'fanpit', title: 'Standing Fanpits & Stage' },
  { zone: 'vip', title: 'VIP Lounges & Deck' },
  { zone: 'stands', title: 'Stadium Stands & Balcony' },
];

export function ViewportHUD() {
  const mode = useVenueStore((s) => s.mode);
  const seatColorMode = useVenueStore((s) => s.seatColorMode);
  const activeSeatId = useVenueStore((s) => s.activeSeatId);
  const activeFanpitId = useVenueStore((s) => s.activeFanpitId);
  const hoveredSeatId = useVenueStore((s) => s.hoveredSeatId);
  const hoveredFanpitId = useVenueStore((s) => s.hoveredFanpitId);
  const hoveredWalkLabel = useVenueStore((s) => s.hoveredWalkLabel);
  const activeSpotId = useVenueStore((s) => s.activeSpotId);
  const fanpitPasses = useVenueStore((s) => s.fanpitPasses);

  const setMode = useVenueStore((s) => s.setMode);
  const resetOrbitView = useVenueStore((s) => s.resetOrbitView);
  const goToSpot = useVenueStore((s) => s.goToSpot);
  const exitWalkthrough = useVenueStore((s) => s.exitWalkthrough);
  const enterSeatView = useVenueStore((s) => s.enterSeatView);
  const enterFanpitView = useVenueStore((s) => s.enterFanpitView);
  const setSeatColorMode = useVenueStore((s) => s.setSeatColorMode);

  const [menuOpen, setMenuOpen] = useState(false);

  const activeSeat = SEATS_BY_ID[activeSeatId];
  const activeFanpit = FANPIT_BY_ID[activeFanpitId];
  const hoveredSeat = hoveredSeatId ? SEATS_BY_ID[hoveredSeatId] : null;
  const hoveredFanpit = hoveredFanpitId ? FANPIT_BY_ID[hoveredFanpitId] : null;
  const activeNode = WALKTHROUGH_BY_ID[activeSpotId] ?? WALKTHROUGH_NODES[0];
  const totalFanpitPasses =
    (fanpitPasses['vip-fanpit'] ?? 0) + (fanpitPasses['arr-fanpit'] ?? 0);

  const handleJumpLocation = (id: string) => {
    goToSpot(id, false);
    setMenuOpen(false);
  };

  return (
    <>
      {(mode === 'seat' || mode === 'fanpit') && (
        <div className="seat-view-vignette pointer-events-none absolute inset-0 z-10" />
      )}

      {/* Accessible live announcements */}
      <div className="sr-only" aria-live="polite">
        {mode === 'walk'
          ? `Walkthrough location: ${activeNode.name}. ${activeNode.description}`
          : mode === 'seat' && activeSeat
            ? `Seat View: ${activeSeat.sectionName}, Row ${activeSeat.row} Seat ${activeSeat.number}`
            : mode === 'fanpit'
              ? `Standing Fanpit View: ${activeFanpit.name}, ${activeFanpit.price} rupees`
              : 'Arena overview'}
      </div>

      {/* Minimal Top Floating Bar */}
      <header className="pointer-events-none fixed top-3.5 right-4 left-4 z-30 flex items-center justify-between gap-2">
        {/* Top-Left: Live Location Indicator (shown only in Walkthrough) */}
        <div className="pointer-events-auto hidden min-w-[140px] items-center sm:flex">
          {mode === 'walk' && (
            <div className="flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#080a10]/76 px-3.5 py-1.5 backdrop-blur-xl">
              <span className="h-2 w-2 rounded-full bg-[#e8b86b] shadow-[0_0_8px_#e8b86b]" />
              <span className="text-xs font-semibold text-white">{activeNode.shortName}</span>
              {activeNode.badge && (
                <span className="rounded bg-[#7d1532]/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#f7d89c]">
                  {activeNode.badge}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Clean Mode Pill */}
        <div
          className="pointer-events-auto mx-auto flex items-center rounded-full border border-white/[0.13] bg-[#080a10]/82 p-1 shadow-xl backdrop-blur-xl sm:mx-0"
          role="tablist"
          aria-label="3D Arena View Mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'orbit'}
            onClick={() => {
              setMenuOpen(false);
              setMode('orbit');
            }}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              mode === 'orbit'
                ? 'bg-white text-[#0b0d14] shadow'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <Orbit className="h-3.5 w-3.5" />
            <span>Orbit</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'walk'}
            onClick={() => setMode('walk')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              mode === 'walk'
                ? 'bg-gradient-to-r from-[#8f1b38] to-[#b02546] text-white shadow'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            <span>Walkthrough</span>
          </button>
          {mode === 'seat' && activeSeat && (
            <div className="flex items-center gap-1.5 rounded-full bg-[#1fa860] px-3 py-1.5 text-xs font-semibold text-white">
              <Eye className="h-3.5 w-3.5" />
              <span>
                {activeSeat.row}
                {activeSeat.number}
              </span>
            </div>
          )}
          {mode === 'fanpit' && (
            <div className="flex items-center gap-1.5 rounded-full bg-[#1fa860] px-3 py-1.5 text-xs font-semibold text-white">
              <Users className="h-3.5 w-3.5" />
              <span>{activeFanpit.shortName}</span>
            </div>
          )}
        </div>

        {/* Top-Right: Context Controls */}
        <div className="pointer-events-auto flex min-w-[140px] items-center justify-end gap-1.5">
          {mode === 'orbit' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSeatColorMode(seatColorMode === 'sections' ? 'realistic' : 'sections')
                }
                className="flex h-8 items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#080a10]/76 px-3 text-[11px] font-medium text-white/85 backdrop-blur-xl transition hover:border-white/30 hover:text-white cursor-pointer"
                title="Switch between monochrome dark seating and subtle architectural tier shading"
              >
                <Layers className="h-3.5 w-3.5 text-white/75" />
                <span>{seatColorMode === 'sections' ? 'Tiers' : 'Dark'}</span>
              </button>

              <button
                type="button"
                onClick={resetOrbitView}
                aria-label="Reset camera view"
                title="Reset aerial view"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-[#080a10]/76 text-white/75 backdrop-blur-xl transition hover:border-white/30 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {mode === 'walk' && (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium backdrop-blur-xl transition cursor-pointer ${
                  menuOpen
                    ? 'border-[#e8b86b]/60 bg-[#2b101b]/90 text-[#fbe2ae]'
                    : 'border-white/[0.14] bg-[#080a10]/80 text-white/85 hover:border-white/30 hover:text-white'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 text-[#e8b86b]" />
                <span>Locations</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  exitWalkthrough();
                }}
                className="flex h-8 items-center gap-1.5 rounded-full border border-white/[0.14] bg-[#080a10]/80 px-3 text-[11px] font-semibold text-white/90 backdrop-blur-xl transition hover:border-white/35 hover:bg-white/15 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Exit Walkthrough</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Accessible Text-Based Location Jump Popover (Walkthrough) */}
      {mode === 'walk' && menuOpen && (
        <nav
          aria-label="Venue Walkthrough Locations"
          className="fixed top-14 right-4 z-30 w-[300px] max-h-[70vh] overflow-y-auto rounded-2xl border border-[#e8b86b]/25 bg-[#0b0c13]/94 p-3.5 shadow-2xl backdrop-blur-xl theatre-scroll"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Jump to Venue Area</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close locations menu"
              className="rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {ZONE_GROUPS.map((grp) => (
              <div key={grp.zone}>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#d8b068]">
                  {grp.title}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {WALKTHROUGH_NODES.filter((n) => n.zone === grp.zone).map((node) => {
                    const active = node.id === activeNode.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => handleJumpLocation(node.id)}
                        className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition cursor-pointer ${
                          active
                            ? 'border-[#e8b86b]/70 bg-[#6e152e]/70 text-[#fff3d6]'
                            : 'border-white/[0.08] bg-white/[0.03] text-white/80 hover:border-white/25 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {node.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>
      )}

      {/* Hover Seat Chip */}
      {hoveredSeat && mode !== 'seat' && mode !== 'fanpit' && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full border border-white/20 bg-[#080a10]/90 px-3.5 py-1.5 text-xs text-white shadow-xl backdrop-blur-xl">
          <span className="font-mono font-bold text-[#4ef2a4]">
            {hoveredSeat.row}
            {hoveredSeat.number}
          </span>
          <span className="text-white/25">·</span>
          <span>{hoveredSeat.sectionName}</span>
          <span className="text-white/25">·</span>
          <span className="font-mono text-[#e8c27a]">₹{hoveredSeat.price}</span>
        </div>
      )}

      {/* Hover Standing Fanpit Chip */}
      {hoveredFanpit && !hoveredSeat && mode === 'orbit' && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full border border-[#e8b86b]/40 bg-[#080a10]/92 px-3.5 py-1.5 text-xs text-white shadow-xl backdrop-blur-xl">
          <Users className="h-3.5 w-3.5 text-[#e8b86b]" />
          <span className="font-semibold">{hoveredFanpit.name}</span>
          <span className="text-white/25">·</span>
          <span className="text-white/75">Open Standing</span>
          <span className="text-white/25">·</span>
          <span className="font-mono text-[#e8c27a]">₹{hoveredFanpit.price}</span>
          <span className="hidden text-[10px] text-white/55 sm:inline">· Click to select</span>
        </div>
      )}

      {/* 3D Floor Arrow Hover Cue Pill */}
      {mode === 'walk' && hoveredWalkLabel && !hoveredSeat && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-[#e8b86b]/55 bg-[#1f0b14]/92 px-3.5 py-1.5 text-xs font-medium text-[#fff2d6] shadow-xl backdrop-blur-xl">
          <ArrowUpRight className="h-3.5 w-3.5 text-[#f2c879]" />
          <span>Move to {hoveredWalkLabel}</span>
        </div>
      )}

      {/* 1. Orbit Bottom Minimal Pill (now includes Fanpit Standing Option + Two-Finger Pan Hint!) */}
      {mode === 'orbit' && (
        <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-20 flex justify-center">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-[#080a10]/82 px-3.5 py-1.5 text-[11px] text-white/75 shadow-2xl backdrop-blur-xl">
            <span className="hidden md:inline">Two-finger pan · Click seat or fanpit</span>
            <span className="hidden text-white/25 md:inline">·</span>
            <button
              type="button"
              onClick={() => enterFanpitView(activeFanpitId)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] px-2.5 py-1 font-semibold text-white transition hover:bg-white/[0.2] cursor-pointer"
            >
              <Users className="h-3 w-3 text-[#e8b86b]" />
              <span>Fanpit Standing</span>
              {totalFanpitPasses > 0 && (
                <span className="rounded-full bg-[#1fa860] px-1.5 py-0.2 font-mono text-[10px] text-white">
                  {totalFanpitPasses}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => enterSeatView(activeSeatId)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] px-2.5 py-1 font-semibold text-white transition hover:bg-white/[0.2] cursor-pointer"
            >
              <Eye className="h-3 w-3 text-[#4ef2a4]" />
              <span>Seat View</span>
            </button>
            <button
              type="button"
              onClick={() => goToSpot('arr-fanpit', false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7d1532] to-[#9e1d3f] px-3 py-1 font-semibold text-[#fff3dc] shadow transition hover:brightness-110 cursor-pointer"
            >
              <Footprints className="h-3 w-3 text-[#f3cb7a]" />
              <span>Walkthrough</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Walkthrough Mode Bar */}
      {mode === 'walk' && (
        <div className="pointer-events-none fixed right-3 bottom-4 left-3 z-20 flex flex-col items-center gap-2">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-[#e8b86b]/20 bg-[#0a0b12]/80 px-2.5 py-1.5 shadow-xl backdrop-blur-xl">
            <span className="px-1 text-[10px] font-medium uppercase tracking-wider text-[#d9b26c]">
              Walk to
            </span>
            {activeNode.connections.map((conn) => (
              <button
                key={conn.targetId}
                type="button"
                onClick={() => goToSpot(conn.targetId, true)}
                className="inline-flex items-center gap-1 rounded-full border border-[#e8b86b]/30 bg-[#2a0e19]/80 px-2.5 py-1 text-[11px] font-medium text-[#fcebd0] transition hover:border-[#f5cb78] hover:bg-[#6e152e] cursor-pointer"
              >
                <ArrowUpRight className="h-3 w-3 text-[#e8b86b]" />
                <span>{conn.label}</span>
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-2xl border border-white/[0.12] bg-[#080a10]/84 px-4 py-2.5 shadow-2xl backdrop-blur-xl">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Compass className="h-3.5 w-3.5 shrink-0 text-[#e8b86b]" />
                <span className="truncate text-xs font-semibold text-white">
                  {activeNode.name}
                </span>
                {activeNode.badge && (
                  <span className="shrink-0 rounded bg-[#7d1532]/75 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#f7d89c]">
                    {activeNode.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                {activeNode.description}
              </p>
            </div>
            <span className="hidden shrink-0 font-mono text-[10px] text-white/45 sm:inline">
              Click 3D arrows · WASD / Drag
            </span>
          </div>
        </div>
      )}

      {/* 3. Seat View Floating Row Dock */}
      {mode === 'seat' && <SeatRowDock />}

      {/* 4. Standing Fanpit Floating Selector Dock */}
      {mode === 'fanpit' && <FanpitDock />}
    </>
  );
}
