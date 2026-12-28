export type Block = "L" | "M" | "R";
export type ShowTime = "4:00 pm" | "7:00 pm";
export type NeedKey =
  | "centre"
  | "cold"
  | "loud"
  | "neck"
  | "aisle"
  | "exit"
  | "fewerSteps"
  | "avoidFront";

export type FeedbackTag = "cold" | "loud" | "blocked_view" | "broken_seat";

export type RankingMode =
  | "match"
  | "view"
  | "sound"
  | "closest"
  | "cheapest"
  | "exit";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SeatDef {
  id: string;
  row: string;
  rowIndex: number; // 0..9 (A..J)
  number: number; // 1..14
  block: Block;
  x: number;
  z: number;
  floorY: number;
  eyeY: number;
  steps: number;
  seatsToPass: number;
  basePrice: number;
  isVip: boolean;
  isWheelchair: boolean;
}

export interface PillarDef {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface ShowInfo {
  time: ShowTime;
  movie: string;
  audioDescription: boolean;
  captions: boolean;
}

export interface WalkSpot {
  id: string;
  name: string;
  position: Vec3;
  lookAt: Vec3;
  description: string;
}

export const ROW_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;
export const SEATS_PER_ROW = 14;

export const SCREEN = {
  width: 14,
  height: 6,
  center: { x: 0, y: 4.5, z: 0 } as Vec3,
};

export const AISLE_XS = [-3.3, 3.3] as const;

export const DOORS = {
  front: { x: -8.5, y: 0, z: 5.8 } as Vec3,
  rear: { x: -8.5, y: 3.15, z: 19.2 } as Vec3,
};

export const SPEAKERS: readonly Vec3[] = [
  { x: -7, y: 3, z: 0.5 },
  { x: 7, y: 3, z: 0.5 },
  { x: 0, y: 4.5, z: 0 },
  { x: -8.3, y: 4, z: 11 },
  { x: 8.3, y: 4, z: 11 },
  { x: -8.3, y: 4, z: 16 },
  { x: 8.3, y: 4, z: 16 },
];

export const AC_VENTS: readonly Vec3[] = [
  { x: 0, y: 6.5, z: 14.2 },
  { x: 0, y: 6.5, z: 9 },
];

export const PILLAR_IDS = new Set(["D2", "D13"]);
export const WHEELCHAIR_IDS = new Set(["J4", "J11"]);

export const INITIAL_BOOKED: readonly string[] = [
  "A6", "A7", "B3", "B8", "C5", "C6", "C12", "D7", "D8", "D9",
  "E2", "E6", "E7", "E8", "F5", "F6", "F9", "F10", "F13", "G1",
  "G7", "G8", "G9", "G10", "H3", "H11", "H12", "I6", "I7", "I13",
  "J9", "J10",
];

export const INITIAL_BOOKED_SET = new Set<string>(INITIAL_BOOKED);

export const TALL_VISITORS = new Set<string>(["C5", "E7", "F9", "I13"]);

export const SHOWS: readonly ShowInfo[] = [
  {
    time: "4:00 pm",
    movie: "Raat Ki Rail",
    audioDescription: false,
    captions: true,
  },
  {
    time: "7:00 pm",
    movie: "Raat Ki Rail",
    audioDescription: true,
    captions: true,
  },
];

export const DEFAULT_SHOW: ShowTime = "7:00 pm";

export function seatX(n: number): number {
  return (n - 1) * 0.9 + (n > 4 ? 1.2 : 0) + (n > 10 ? 1.2 : 0) - 7.05;
}

export function rowZ(i: number): number {
  return 7 + 1.2 * i;
}

export function rowFloorY(i: number): number {
  return 0.35 * i;
}

export function blockOf(n: number): Block {
  if (n <= 4) return "L";
  if (n <= 10) return "M";
  return "R";
}

export function seatsToPassOf(n: number): number {
  if (n <= 4) return 4 - n;
  if (n <= 10) return Math.min(n - 5, 10 - n);
  return n - 11;
}

export function basePriceOfRow(i: number): number {
  if (i <= 2) return 180; // A-C
  if (i <= 6) return 250; // D-G
  if (i === 7) return 320; // H
  return 400; // I-J (VIP)
}

export const PILLARS: readonly PillarDef[] = [
  { id: "D2", x: seatX(2), z: rowZ(3), radius: 0.3 },
  { id: "D13", x: seatX(13), z: rowZ(3), radius: 0.3 },
];

export const SEATS: readonly SeatDef[] = (() => {
  const list: SeatDef[] = [];
  for (let i = 0; i < ROW_LETTERS.length; i++) {
    const row = ROW_LETTERS[i];
    const z = rowZ(i);
    const floorY = rowFloorY(i);
    const eyeY = floorY + 1.15;
    const steps = Math.min(2 * i, 2 * (9 - i));
    const basePrice = basePriceOfRow(i);
    const isVip = i >= 8;

    for (let n = 1; n <= SEATS_PER_ROW; n++) {
      const id = `${row}${n}`;
      if (PILLAR_IDS.has(id)) continue;
      list.push({
        id,
        row,
        rowIndex: i,
        number: n,
        block: blockOf(n),
        x: seatX(n),
        z,
        floorY,
        eyeY,
        steps,
        seatsToPass: seatsToPassOf(n),
        basePrice,
        isVip,
        isWheelchair: WHEELCHAIR_IDS.has(id),
      });
    }
  }
  return list;
})();

export const SEAT_MAP: ReadonlyMap<string, SeatDef> = new Map(
  SEATS.map((s) => [s.id, s])
);

export function getSeatPrice(
  seat: SeatDef,
  options: {
    stepFree?: boolean;
    wheelchair?: boolean;
    needs?: readonly NeedKey[];
  }
): number {
  const fairAccess = Boolean(
    options.stepFree ||
      options.wheelchair ||
      options.needs?.includes("fewerSteps")
  );
  if (seat.isVip && fairAccess) {
    return 320;
  }
  return seat.basePrice;
}

export interface SeatComfortSpecs {
  legroomCm: number;
  comfortScore: number;
  distanceFromExitM: number;
  distanceFromEntranceM: number;
  nearestDoor: "Front door (Row A)" | "Rear door (Row J)";
}

export function getSeatComfortSpecs(seat: SeatDef): SeatComfortSpecs {
  // Hardcoded physical legroom & comfort tiers per row
  const legroomCm =
    seat.rowIndex >= 8
      ? 118 // VIP rows I-J
      : seat.rowIndex === 0
      ? 112 // Front row A (no seat in front)
      : seat.rowIndex === 7
      ? 98 // Prime row H
      : 92; // Standard rows B-G

  const comfortScore =
    seat.rowIndex >= 8
      ? 95
      : seat.rowIndex === 7
      ? 90
      : seat.rowIndex >= 4
      ? 84
      : 72;

  const dFront = Math.hypot(
    seat.x - DOORS.front.x,
    seat.floorY - DOORS.front.y,
    seat.z - DOORS.front.z
  );
  const dRear = Math.hypot(
    seat.x - DOORS.rear.x,
    seat.floorY - DOORS.rear.y,
    seat.z - DOORS.rear.z
  );
  const minDoor = Math.round(Math.min(dFront, dRear) * 10) / 10;
  const nearestDoor =
    dFront <= dRear ? "Front door (Row A)" : "Rear door (Row J)";

  return {
    legroomCm,
    comfortScore,
    distanceFromExitM: minDoor,
    distanceFromEntranceM: minDoor,
    nearestDoor,
  };
}

export const HARDCODED_HIGHLIGHTS = {
  bestView: {
    label: "Best View",
    seats: ["H7", "H8"],
    score: 98,
    rating: 4.8,
    totalRs: 640,
    legroomCm: 98,
    distanceFromExitM: 9.2,
    distanceFromEntranceM: 9.2,
    note: "Dead-centre sightline, 0% obstruction, ideal 50° screen width.",
  },
  bestAudio: {
    label: "Best Audio",
    seats: ["F7", "F8"],
    score: 96,
    rating: 4.6,
    totalRs: 500,
    legroomCm: 92,
    distanceFromExitM: 10.6,
    distanceFromEntranceM: 10.6,
    note: "Acoustic sweet spot (z=13m), balanced surround from all 7 speakers.",
  },
  bestComfort: {
    label: "Best Comfort",
    seats: ["I7", "I8"],
    score: 95,
    rating: 4.7,
    totalRs: 800,
    legroomCm: 118,
    distanceFromExitM: 8.4,
    distanceFromEntranceM: 8.4,
    note: "VIP plush recline row with 118 cm legroom, away from AC draft.",
  },
  bestLegroom: {
    label: "Best Legroom",
    seats: ["J5", "J6"],
    score: 99,
    rating: 4.3,
    totalRs: 800,
    legroomCm: 118,
    distanceFromExitM: 6.4,
    distanceFromEntranceM: 6.4,
    note: "Extra-wide VIP step-free row (118 cm legroom) right on the aisle.",
  },
  closestToExitAndEntrance: {
    label: "Closest to Exit & Entrance",
    seats: ["A1", "A2"],
    score: 97,
    rating: 1.5,
    totalRs: 360,
    legroomCm: 112,
    distanceFromExitM: 1.9,
    distanceFromEntranceM: 1.9,
    note: "1.9 m from the front step-free EXIT sign & entrance beside Row A (0 steps).",
  },
} as const;

export const WALK_SPOTS: readonly WalkSpot[] = [
  {
    id: "entrance",
    name: "Entrance",
    position: { x: -18, y: 0, z: 12 },
    lookAt: { x: -15, y: 1.4, z: 5 },
    description: "Main theatre lobby entrance, level floor leading to the food counter and lift.",
  },
  {
    id: "food_counter",
    name: "Food counter",
    position: { x: -15, y: 0, z: 5 },
    lookAt: { x: -15, y: 1.4, z: 1.5 },
    description: "Concessions counter in the lobby with clear step-free floor space.",
  },
  {
    id: "lift_ground",
    name: "Lift, ground",
    position: { x: -12, y: 0, z: 19.2 },
    lookAt: { x: -12, y: 1.6, z: 21.5 },
    description: "Ground-floor lift connecting directly to the step-free rear exit (Row J) and balcony.",
  },
  {
    id: "front_exit",
    name: "Front exit",
    position: { x: -9.3, y: 0, z: 5.8 },
    lookAt: { x: 0, y: 2.2, z: 11 },
    description: "Step-free front entrance on the left wall, opening directly onto Row A.",
  },
  {
    id: "screen_area",
    name: "Screen area",
    position: { x: 0, y: 0, z: 4 },
    lookAt: { x: 0, y: 2.8, z: 14 },
    description: "In front of the 14-metre curved screen, looking back up the ten tiered rows.",
  },
  {
    id: "front_aisle",
    name: "Front aisle",
    position: { x: -3.3, y: 0, z: 5.8 },
    lookAt: { x: 0, y: 4.5, z: 0 },
    description: "Bottom of the left aisle beside Row A, with illuminated step lights rising behind.",
  },
  {
    id: "middle_aisle",
    name: "Middle aisle, row F",
    position: { x: -3.3, y: 1.75, z: 13 },
    lookAt: { x: 0, y: 4.5, z: 0 },
    description: "Midway up the left aisle at Row F, balanced height for both view and surround sound.",
  },
  {
    id: "vip_rows",
    name: "VIP rows",
    position: { x: -3.3, y: 3.15, z: 19.2 },
    lookAt: { x: 0, y: 4.5, z: 0 },
    description: "Step-free VIP Row J landing at the top of the aisle, right beside wheelchair spaces J4 and J11.",
  },
  {
    id: "rear_exit",
    name: "Rear exit",
    position: { x: -9.3, y: 3.15, z: 19.2 },
    lookAt: { x: 0, y: 3.5, z: 12 },
    description: "Step-free rear entrance reached by lift, level with Row J and wheelchair spaces.",
  },
  {
    id: "balcony",
    name: "Balcony, view only",
    position: { x: 0, y: 6.6, z: 20.5 },
    lookAt: { x: 0, y: 4.5, z: 0 },
    description: "Elevated viewing balcony reached by lift, overlooking the entire auditorium and screen.",
  },
];
