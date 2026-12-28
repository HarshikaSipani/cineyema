import { create } from 'zustand';
import {
  ALL_SEATS,
  AVAILABLE_SEATS,
  DEFAULT_HERO_SEAT_ID,
  FanpitZoneId,
  SEATS_BY_ID,
  WALKTHROUGH_BY_ID,
} from '../shared/hall';

export type CameraMode = 'orbit' | 'walk' | 'seat' | 'fanpit';
export type SeatColorMode = 'sections' | 'realistic';

interface VenueState {
  mode: CameraMode;
  previousMode: 'orbit' | 'walk';
  activeSpotId: string;
  walkFromSpotId: string | null;
  walkViaArrow: boolean;
  walkTransitionCounter: number;
  orbitResetCounter: number;

  seatColorMode: SeatColorMode;

  hoveredSeatId: string | null;
  hoveredFanpitId: FanpitZoneId | null;
  hoveredWalkLabel: string | null;
  activeSeatId: string;
  activeFanpitId: FanpitZoneId;

  cartSeatIds: string[];
  fanpitPasses: Record<FanpitZoneId, number>;

  setMode: (mode: 'orbit' | 'walk') => void;
  resetOrbitView: () => void;
  goToSpot: (spotId: string, viaArrow?: boolean) => void;
  exitWalkthrough: () => void;
  enterSeatView: (seatId: string) => void;
  exitSeatView: () => void;
  enterFanpitView: (fanpitId: FanpitZoneId) => void;
  exitFanpitView: () => void;
  setHoveredSeat: (seatId: string | null) => void;
  setHoveredFanpit: (fanpitId: FanpitZoneId | null) => void;
  setHoveredWalkLabel: (label: string | null) => void;
  stepSeat: (direction: 1 | -1) => void;
  stepRow: (direction: 1 | -1) => void;
  toggleCartSeat: (seatId: string) => void;
  adjustFanpitPass: (fanpitId: FanpitZoneId, delta: number) => void;
  clearCart: () => void;
  setSeatColorMode: (m: SeatColorMode) => void;
}

export const useVenueStore = create<VenueState>((set, get) => ({
  mode: 'orbit',
  previousMode: 'orbit',
  activeSpotId: 'arr-fanpit',
  walkFromSpotId: null,
  walkViaArrow: false,
  walkTransitionCounter: 0,
  orbitResetCounter: 0,

  seatColorMode: 'realistic',

  hoveredSeatId: null,
  hoveredFanpitId: null,
  hoveredWalkLabel: null,
  activeSeatId: DEFAULT_HERO_SEAT_ID,
  activeFanpitId: 'vip-fanpit',

  cartSeatIds: [],
  fanpitPasses: {
    'vip-fanpit': 0,
    'arr-fanpit': 0,
  },

  setMode: (nextMode) =>
    set((state) => ({
      mode: nextMode,
      previousMode: nextMode,
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
      walkViaArrow: false,
      walkFromSpotId: null,
      walkTransitionCounter:
        nextMode === 'walk' ? state.walkTransitionCounter + 1 : state.walkTransitionCounter,
      orbitResetCounter:
        nextMode === 'orbit' ? state.orbitResetCounter + 1 : state.orbitResetCounter,
    })),

  resetOrbitView: () =>
    set((state) => ({
      mode: 'orbit',
      previousMode: 'orbit',
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
      orbitResetCounter: state.orbitResetCounter + 1,
    })),

  goToSpot: (spotId, viaArrow = false) => {
    if (!WALKTHROUGH_BY_ID[spotId]) return;
    set((state) => ({
      mode: 'walk',
      previousMode: 'walk',
      walkFromSpotId: state.mode === 'walk' ? state.activeSpotId : null,
      walkViaArrow: viaArrow,
      activeSpotId: spotId,
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
      walkTransitionCounter: state.walkTransitionCounter + 1,
    }));
  },

  exitWalkthrough: () =>
    set((state) => ({
      mode: 'orbit',
      previousMode: 'orbit',
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
      orbitResetCounter: state.orbitResetCounter + 1,
    })),

  enterSeatView: (seatId) => {
    const seat = SEATS_BY_ID[seatId];
    if (!seat || seat.isBooked) return;
    set((state) => ({
      previousMode:
        state.mode === 'seat' || state.mode === 'fanpit' ? state.previousMode : state.mode,
      mode: 'seat',
      activeSeatId: seatId,
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
    }));
  },

  exitSeatView: () =>
    set((state) => ({
      mode: state.previousMode,
      hoveredWalkLabel: null,
    })),

  enterFanpitView: (fanpitId) =>
    set((state) => ({
      previousMode:
        state.mode === 'seat' || state.mode === 'fanpit' ? state.previousMode : state.mode,
      mode: 'fanpit',
      activeFanpitId: fanpitId,
      hoveredWalkLabel: null,
      hoveredFanpitId: null,
    })),

  exitFanpitView: () =>
    set((state) => ({
      mode: state.previousMode,
      hoveredFanpitId: null,
    })),

  setHoveredSeat: (seatId) => set({ hoveredSeatId: seatId }),
  setHoveredFanpit: (hoveredFanpitId) => set({ hoveredFanpitId }),
  setHoveredWalkLabel: (hoveredWalkLabel) => set({ hoveredWalkLabel }),

  stepSeat: (direction) => {
    const { activeSeatId } = get();
    const current = SEATS_BY_ID[activeSeatId];
    if (!current) return;

    const sectionSeats = AVAILABLE_SEATS.filter((s) => s.sectionId === current.sectionId);
    const list = sectionSeats.length > 0 ? sectionSeats : AVAILABLE_SEATS;
    const idx = list.findIndex((s) => s.id === activeSeatId);
    const nextIdx = (idx + direction + list.length) % list.length;

    set({
      activeSeatId: list[nextIdx].id,
      mode: 'seat',
    });
  },

  stepRow: (direction) => {
    const { activeSeatId } = get();
    const current = SEATS_BY_ID[activeSeatId];
    if (!current) return;

    const targetRowIdx = current.rowIndex + direction;
    const candidates = ALL_SEATS.filter(
      (s) => s.sectionId === current.sectionId && s.rowIndex === targetRowIdx && !s.isBooked
    );
    if (candidates.length === 0) return;

    let best = candidates[0];
    let bestDiff = Math.abs(best.number - current.number);
    for (const c of candidates) {
      const diff = Math.abs(c.number - current.number);
      if (diff < bestDiff) {
        best = c;
        bestDiff = diff;
      }
    }

    set({
      activeSeatId: best.id,
      mode: 'seat',
    });
  },

  toggleCartSeat: (seatId) => {
    const seat = SEATS_BY_ID[seatId];
    if (!seat || seat.isBooked) return;
    set((state) => {
      const exists = state.cartSeatIds.includes(seatId);
      if (exists) {
        return { cartSeatIds: state.cartSeatIds.filter((id) => id !== seatId) };
      }
      if (state.cartSeatIds.length >= 6) return state;
      return { cartSeatIds: [...state.cartSeatIds, seatId] };
    });
  },

  adjustFanpitPass: (fanpitId, delta) =>
    set((state) => {
      const next = Math.max(0, Math.min(6, (state.fanpitPasses[fanpitId] ?? 0) + delta));
      return {
        fanpitPasses: {
          ...state.fanpitPasses,
          [fanpitId]: next,
        },
      };
    }),

  clearCart: () =>
    set({
      cartSeatIds: [],
      fanpitPasses: { 'vip-fanpit': 0, 'arr-fanpit': 0 },
    }),

  setSeatColorMode: (seatColorMode) => set({ seatColorMode }),
}));
