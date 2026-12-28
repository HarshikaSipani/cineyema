export type ArenaSectionId =
  | 'vip-lounge'
  | 'vip-family'
  | 'vip-deck'
  | 'platinum'
  | 'stand-e'
  | 'stand-d'
  | 'stand-c'
  | 'stand-b'
  | 'stand-a-right'
  | 'stand-a-left';

export type FanpitZoneId = 'vip-fanpit' | 'arr-fanpit';

export type TierColorBand = 'green' | 'blue' | 'yellow' | 'red' | 'platinum' | 'vip' | 'charcoal';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FanpitZone {
  id: FanpitZoneId;
  name: string;
  shortName: string;
  subtitle: string;
  price: number;
  accessible: boolean;
  viewPos: Vec3; // standing eye position inside the fanpit
  lookAt: Vec3;
  center: Vec3;
  width: number;
  depth: number;
}

export interface SeatData {
  id: string;
  sectionId: ArenaSectionId;
  sectionName: string;
  tierBand: TierColorBand;
  row: string;
  rowIndex: number;
  number: number;
  x: number;
  y: number;
  z: number;
  eyeY: number;
  yaw: number;
  price: number;
  isVip: boolean;
  isBooked: boolean;
  distanceToStage: number;
  sightlineSummary: string;
}

export interface WalkthroughConnection {
  targetId: string;
  label: string;
}

export interface WalkthroughNode {
  id: string;
  name: string;
  shortName: string;
  zone: 'lobby' | 'fanpit' | 'vip' | 'stands';
  badge?: string;
  position: Vec3;
  eyeHeight: number;
  lookAt: Vec3;
  description: string;
  connections: WalkthroughConnection[];
}

export const STAGE_CENTER: Vec3 = { x: 0, y: 4.8, z: -18.5 };
export const STAGE_FOCUS: Vec3 = { x: 0, y: 3.6, z: -13.5 };

export const FANPIT_ZONES: FanpitZone[] = [
  {
    id: 'vip-fanpit',
    name: 'VIP Fanpit',
    shortName: 'VIP Fanpit',
    subtitle: 'Open Standing · Catwalk Front · Accessible',
    price: 1200,
    accessible: true,
    viewPos: { x: -3.6, y: 1.65, z: -8.6 },
    lookAt: { x: 0, y: 3.6, z: -17.5 },
    center: { x: 0, y: 0.012, z: -9.0 },
    width: 13.4,
    depth: 9.2,
  },
  {
    id: 'arr-fanpit',
    name: 'ARR Fanpit',
    shortName: 'ARR Fanpit',
    subtitle: 'Open Standing · Center Arena Floor',
    price: 850,
    accessible: false,
    viewPos: { x: 0, y: 1.65, z: 0.2 },
    lookAt: { x: 0, y: 3.8, z: -17.5 },
    center: { x: 0, y: 0.012, z: 0.4 },
    width: 13.4,
    depth: 7.6,
  },
];

export const FANPIT_BY_ID: Record<FanpitZoneId, FanpitZone> = {
  'vip-fanpit': FANPIT_ZONES[0],
  'arr-fanpit': FANPIT_ZONES[1],
};

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Tightly packed, authentic concert stadium seat density (~0.66m-0.70m seat pitch,
 * ~0.85m row pitch) matching the uploaded concert floor plan.
 * Zero seats inside VIP FANPIT and ARR FANPIT (open standing zones).
 */
function buildPlanArenaSeats(): SeatData[] {
  const rand = seeded(77);
  const seats: SeatData[] = [];

  const pushSeat = (
    sectionId: ArenaSectionId,
    sectionName: string,
    tierBand: TierColorBand,
    row: string,
    rowIndex: number,
    number: number,
    x: number,
    y: number,
    z: number,
    price: number,
    isVip: boolean,
    forceAvailable = false
  ) => {
    const dx = STAGE_FOCUS.x - x;
    const dz = STAGE_FOCUS.z - z;
    const yaw = Math.atan2(-dx, -dz);

    const prefixMap: Record<ArenaSectionId, string> = {
      'vip-lounge': 'VL',
      'vip-family': 'VF',
      'vip-deck': 'VD',
      platinum: 'PL',
      'stand-e': 'E',
      'stand-d': 'D',
      'stand-c': 'C',
      'stand-b': 'B',
      'stand-a-right': 'AR',
      'stand-a-left': 'AL',
    };

    const id = `${prefixMap[sectionId]}-${row}${number}`;
    const dist = Math.hypot(x - STAGE_CENTER.x, z - STAGE_CENTER.z);
    const isBooked = forceAvailable ? false : rand() < 0.24;

    let sightlineSummary = 'Elevated stadium sightline overlooking the fanpits and T-catwalk stage';
    if (sectionId === 'vip-deck') {
      sightlineSummary = 'Dead-center elevated VIP Deck straight down the catwalk runway';
    } else if (sectionId === 'vip-lounge' || sectionId === 'vip-family') {
      sightlineSummary = 'Intimate side VIP lounge terrace right beside the standing fanpits';
    } else if (sectionId === 'platinum') {
      sightlineSummary = 'Premier Platinum inner terrace with close-up angled stage perspective';
    } else if (sectionId === 'stand-c') {
      sightlineSummary = 'Panoramic curved rear bowl framing the entire stage and lightshow';
    }

    seats.push({
      id,
      sectionId,
      sectionName,
      tierBand,
      row,
      rowIndex,
      number,
      x,
      y,
      z,
      eyeY: y + 1.18,
      yaw,
      price,
      isVip,
      isBooked,
      distanceToStage: dist,
      sightlineSummary,
    });
  };

  // 1. VIP DECK (D-shaped raised terrace behind ARR Fanpit: dense ~0.68m seat pitch, 4 tight rows)
  const deckRows = [
    { row: 'A', rIdx: 0, z: 5.7, y: 1.24, count: 14, pitch: 0.7 },
    { row: 'B', rIdx: 1, z: 6.62, y: 1.56, count: 12, pitch: 0.7 },
    { row: 'C', rIdx: 2, z: 7.54, y: 1.88, count: 10, pitch: 0.7 },
    { row: 'D', rIdx: 3, z: 8.46, y: 2.2, count: 8, pitch: 0.7 },
  ];
  for (const dr of deckRows) {
    const span = (dr.count - 1) * dr.pitch;
    for (let n = 1; n <= dr.count; n++) {
      const frac = dr.count > 1 ? (n - 1) / (dr.count - 1) - 0.5 : 0;
      const x = frac * span;
      const z = dr.z + (1 - Math.abs(frac) * 1.4) * 0.28;
      const isHero = dr.rIdx === 0 && (n === 7 || n === 8);
      pushSeat('vip-deck', 'VIP Deck', 'vip', dr.row, dr.rIdx, n, x, dr.y, z, 950, true, isHero);
    }
  }

  // 2. VIP LOUNGE (West) & VIP FAMILY LOUNGE (East): tight 0.70m pitch, 18 seats x 2 rows
  for (const side of [-1, 1] as const) {
    const secId: ArenaSectionId = side === -1 ? 'vip-lounge' : 'vip-family';
    const secName = side === -1 ? 'VIP Lounge' : 'VIP Family Lounge';
    for (let r = 0; r < 2; r++) {
      const row = r === 0 ? 'A' : 'B';
      const x = side * (8.65 + r * 0.88);
      const y = 1.15 + r * 0.42;
      for (let n = 1; n <= 18; n++) {
        const z = -9.9 + (n - 1) * 0.71;
        const isHero = side === -1 && r === 0 && (n === 9 || n === 10);
        pushSeat(secId, secName, 'vip', row, r, n, x, y, z, 880, true, isHero);
      }
    }
  }

  // 4 Concentric Stand Bands (3 tight rows per band, 0.82m row pitch, 0.68m seat pitch!)
  const sideBands: Array<{ band: TierColorBand; price: number; baseX: number; baseY: number }> = [
    { band: 'green', price: 520, baseX: 11.4, baseY: 2.0 },
    { band: 'blue', price: 420, baseX: 14.0, baseY: 3.35 },
    { band: 'yellow', price: 320, baseX: 16.6, baseY: 4.7 },
    { band: 'red', price: 240, baseX: 19.2, baseY: 6.05 },
  ];

  // 3. STAND E (West straight: 4 tiers x 3 tight rows = 12 rows A-L, 19 seats per row @ 0.68m!)
  sideBands.forEach((tier, tIdx) => {
    for (let sub = 0; sub < 3; sub++) {
      const rIdx = tIdx * 3 + sub;
      const row = String.fromCharCode(65 + rIdx);
      const x = -(tier.baseX + sub * 0.82);
      const y = tier.baseY + sub * 0.42;
      for (let n = 1; n <= 19; n++) {
        const z = -13.7 + (n - 1) * 0.68;
        const isHero = tIdx === 0 && sub === 0 && n === 10;
        pushSeat('stand-e', 'Stand E', tier.band, row, rIdx, n, x, y, z, tier.price, false, isHero);
      }
    }
  });

  // 4. PLATINUM (East inner straight: 3 tight rows A-C, 21 seats per row @ 0.68m!)
  for (let sub = 0; sub < 3; sub++) {
    const row = String.fromCharCode(65 + sub);
    const x = 11.4 + sub * 0.82;
    const y = 2.0 + sub * 0.42;
    for (let n = 1; n <= 21; n++) {
      const z = -13.7 + (n - 1) * 0.68;
      const isHero = sub === 0 && n === 10;
      pushSeat('platinum', 'Platinum', 'platinum', row, sub, n, x, y, z, 680, false, isHero);
    }
  }

  // 5. STAND A-RIGHT & A-LEFT (split by East Entry Vomitory Tunnel between z=-7.8 and z=-4.7)
  const eastOuterBands = sideBands.slice(1);
  eastOuterBands.forEach((tier, tIdx) => {
    for (let sub = 0; sub < 3; sub++) {
      const rIdx = tIdx * 3 + sub;
      const row = String.fromCharCode(65 + rIdx);
      const x = tier.baseX + sub * 0.82;
      const y = tier.baseY + sub * 0.42;

      // A-RIGHT (9 tight seats @ 0.68m)
      for (let n = 1; n <= 9; n++) {
        const z = -13.7 + (n - 1) * 0.68;
        pushSeat('stand-a-right', 'Stand A-Right', tier.band, row, rIdx, n, x, y, z, tier.price, false);
      }
      // A-LEFT (9 tight seats @ 0.68m)
      for (let n = 1; n <= 9; n++) {
        const z = -4.4 + (n - 1) * 0.68;
        pushSeat('stand-a-left', 'Stand A-Left', tier.band, row, rIdx, n, x, y, z, tier.price, false);
      }
    }
  });

  // 6. CURVED U-BOWL STANDS: D (SW), C (Rear), B (SE) — tightly packed ~0.68m arc spacing!
  const bowlCenterZ = 4.5;
  const curvedBands: Array<{
    sideBand: TierColorBand;
    rearBand: TierColorBand;
    price: number;
    baseR: number;
    baseY: number;
  }> = [
    { sideBand: 'green', rearBand: 'green', price: 480, baseR: 11.4, baseY: 2.0 },
    { sideBand: 'blue', rearBand: 'charcoal', price: 380, baseR: 14.0, baseY: 3.35 },
    { sideBand: 'yellow', rearBand: 'charcoal', price: 290, baseR: 16.6, baseY: 4.7 },
    { sideBand: 'red', rearBand: 'red', price: 220, baseR: 19.2, baseY: 6.05 },
  ];

  curvedBands.forEach((tier, tIdx) => {
    for (let sub = 0; sub < 3; sub++) {
      const rIdx = tIdx * 3 + sub;
      const row = String.fromCharCode(65 + rIdx);
      const radius = tier.baseR + sub * 0.82;
      const y = tier.baseY + sub * 0.42;

      // Compute authentic seat count from arc length / 0.69m target seat pitch
      const dArcLen = radius * ((50 * Math.PI) / 180);
      const dCount = Math.max(12, Math.round(dArcLen / 0.69));
      for (let n = 1; n <= dCount; n++) {
        const frac = (n - 0.5) / dCount;
        const ang = ((-84 + frac * 50) * Math.PI) / 180;
        const x = Math.sin(ang) * radius;
        const z = bowlCenterZ + Math.cos(ang) * radius;
        pushSeat('stand-d', 'Stand D', tier.sideBand, row, rIdx, n, x, y, z, tier.price, false);
      }

      const cArcLen = radius * ((58 * Math.PI) / 180);
      const cCount = Math.max(14, Math.round(cArcLen / 0.69));
      for (let n = 1; n <= cCount; n++) {
        const frac = (n - 0.5) / cCount;
        const ang = ((-29 + frac * 58) * Math.PI) / 180;
        const x = Math.sin(ang) * radius;
        const z = bowlCenterZ + Math.cos(ang) * radius;
        const isHero = tIdx === 0 && sub === 0 && (n === Math.floor(cCount / 2) || n === Math.floor(cCount / 2) + 1);
        pushSeat('stand-c', 'Stand C', tier.rearBand, row, rIdx, n, x, y, z, tier.price, false, isHero);
      }

      const bCount = dCount;
      for (let n = 1; n <= bCount; n++) {
        const frac = (n - 0.5) / bCount;
        const ang = ((34 + frac * 50) * Math.PI) / 180;
        const x = Math.sin(ang) * radius;
        const z = bowlCenterZ + Math.cos(ang) * radius;
        pushSeat('stand-b', 'Stand B', tier.sideBand, row, rIdx, n, x, y, z, tier.price, false);
      }
    }
  });

  return seats;
}

export const ALL_SEATS: SeatData[] = buildPlanArenaSeats();
export const SEATS_BY_ID: Record<string, SeatData> = Object.fromEntries(
  ALL_SEATS.map((s) => [s.id, s])
);
export const AVAILABLE_SEATS: SeatData[] = ALL_SEATS.filter((s) => !s.isBooked);

export const DEFAULT_HERO_SEAT_ID =
  ALL_SEATS.find((s) => s.sectionId === 'vip-deck' && s.row === 'A' && !s.isBooked && Math.abs(s.x) < 1.0)?.id ??
  AVAILABLE_SEATS[0].id;

export const WALKTHROUGH_NODES: WalkthroughNode[] = [
  {
    id: 'lobby',
    name: 'Main Lobby & Entrance',
    shortName: 'Lobby',
    zone: 'lobby',
    position: { x: -25.8, y: 0, z: -1.5 },
    eyeHeight: 1.65,
    lookAt: { x: -25.8, y: 1.4, z: -13.5 },
    description: 'Grand West concourse entrance hall leading to concessions, exits, and Stand E.',
    connections: [
      { targetId: 'food-counter', label: 'Food Counter' },
      { targetId: 'exit-front', label: 'Front Exit' },
      { targetId: 'stand-e', label: 'Stand E Tiers' },
    ],
  },
  {
    id: 'food-counter',
    name: 'Food Counter & Concessions',
    shortName: 'Food Counter',
    zone: 'lobby',
    position: { x: -25.8, y: 0, z: -11.6 },
    eyeHeight: 1.65,
    lookAt: { x: -25.8, y: 1.65, z: -16.8 },
    description: 'Refreshments, espresso bar, and artisan snacks along the West arena concourse.',
    connections: [
      { targetId: 'lobby', label: 'Main Lobby' },
      { targetId: 'exit-front', label: 'Enter Arena' },
    ],
  },
  {
    id: 'exit-front',
    name: 'Front Exit & Arena Portal',
    shortName: 'Front Exit',
    zone: 'lobby',
    badge: 'Step-Free',
    position: { x: -9.8, y: 0, z: -15.6 },
    eyeHeight: 1.65,
    lookAt: { x: -1.5, y: 1.6, z: -9.2 },
    description: 'Step-free ground portal opening directly beside the concert stage and VIP Fanpit.',
    connections: [
      { targetId: 'vip-fanpit', label: 'VIP Fanpit' },
      { targetId: 'food-counter', label: 'Food Counter' },
      { targetId: 'lobby', label: 'Main Lobby' },
    ],
  },
  {
    id: 'vip-fanpit',
    name: 'VIP Fanpit (Standing)',
    shortName: 'VIP Fanpit',
    zone: 'fanpit',
    badge: 'Standing · Accessible',
    position: { x: -4.2, y: 0, z: -8.6 },
    eyeHeight: 1.65,
    lookAt: { x: 0.5, y: 1.8, z: -15.5 },
    description: 'Open standing VIP Fanpit wrapping around the glowing T-shaped catwalk runway.',
    connections: [
      { targetId: 'stage-catwalk', label: 'Catwalk B-Stage' },
      { targetId: 'arr-fanpit', label: 'ARR Fanpit' },
      { targetId: 'vip-lounge', label: 'VIP Lounge' },
      { targetId: 'vip-family', label: 'VIP Family Lounge' },
      { targetId: 'exit-front', label: 'Front Exit' },
    ],
  },
  {
    id: 'stage-catwalk',
    name: 'T-Catwalk & Stage Front',
    shortName: 'Stage & Catwalk',
    zone: 'fanpit',
    position: { x: 4.0, y: 0, z: -9.4 },
    eyeHeight: 1.65,
    lookAt: { x: -1.5, y: 1.9, z: -15.5 },
    description: 'Standing right beside the extended T-shaped runway and main proscenium stage deck.',
    connections: [
      { targetId: 'vip-fanpit', label: 'VIP Fanpit' },
      { targetId: 'vip-family', label: 'VIP Family Lounge' },
      { targetId: 'arr-fanpit', label: 'ARR Fanpit' },
    ],
  },
  {
    id: 'arr-fanpit',
    name: 'ARR Fanpit (Standing)',
    shortName: 'ARR Fanpit',
    zone: 'fanpit',
    badge: 'Standing',
    position: { x: 0, y: 0, z: 0.4 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 2.0, z: -14.5 },
    description: 'Central standing arena floor with direct sightline straight down the T-catwalk.',
    connections: [
      { targetId: 'vip-fanpit', label: 'VIP Fanpit' },
      { targetId: 'vip-deck', label: 'VIP Deck' },
      { targetId: 'vip-lounge', label: 'VIP Lounge' },
      { targetId: 'vip-family', label: 'VIP Family Lounge' },
    ],
  },
  {
    id: 'vip-lounge',
    name: 'VIP Lounge (West)',
    shortName: 'VIP Lounge',
    zone: 'vip',
    badge: 'VIP',
    position: { x: -8.3, y: 1.15, z: -4.2 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.4, z: -16.0 },
    description: 'Elevated West hospitality lounge overlooking both standing fanpits and the catwalk.',
    connections: [
      { targetId: 'vip-fanpit', label: 'VIP Fanpit' },
      { targetId: 'arr-fanpit', label: 'ARR Fanpit' },
      { targetId: 'stand-e', label: 'Stand E' },
      { targetId: 'stand-d', label: 'Stand D' },
    ],
  },
  {
    id: 'vip-family',
    name: 'VIP Family Lounge (East)',
    shortName: 'VIP Family',
    zone: 'vip',
    badge: 'VIP',
    position: { x: 8.3, y: 1.15, z: -4.2 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.4, z: -16.0 },
    description: 'Elevated East VIP Family Lounge with direct sightlines and quick tunnel access.',
    connections: [
      { targetId: 'vip-fanpit', label: 'VIP Fanpit' },
      { targetId: 'stage-catwalk', label: 'Catwalk Front' },
      { targetId: 'arr-fanpit', label: 'ARR Fanpit' },
      { targetId: 'platinum', label: 'Platinum Terrace' },
      { targetId: 'exit-east', label: 'East Exit Tunnel' },
    ],
  },
  {
    id: 'vip-deck',
    name: 'VIP Deck (Center Terrace)',
    shortName: 'VIP Deck',
    zone: 'vip',
    badge: 'VIP',
    position: { x: 0, y: 1.25, z: 4.9 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.6, z: -18.0 },
    description: 'Raised semicircular VIP Deck at the heart of the arena looking straight down the runway.',
    connections: [
      { targetId: 'arr-fanpit', label: 'ARR Fanpit' },
      { targetId: 'stand-c', label: 'Stand C Bowl' },
      { targetId: 'stand-d', label: 'Stand D' },
      { targetId: 'stand-b', label: 'Stand B' },
    ],
  },
  {
    id: 'stand-e',
    name: 'Stand E — West Tiers',
    shortName: 'Stand E',
    zone: 'stands',
    position: { x: -13.6, y: 2.8, z: -6.5 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.2, z: -15.5 },
    description: 'Elevated West stadium tiers with sweeping angled perspectives over the fanpits.',
    connections: [
      { targetId: 'vip-lounge', label: 'VIP Lounge' },
      { targetId: 'stand-d', label: 'Stand D Curve' },
      { targetId: 'lobby', label: 'Main Lobby' },
    ],
  },
  {
    id: 'stand-d',
    name: 'Stand D — South-West Curve',
    shortName: 'Stand D',
    zone: 'stands',
    position: { x: -11.4, y: 2.8, z: 12.2 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.5, z: -16.5 },
    description: 'Sweeping South-West curved amphitheatre stand with elevated panoramic sightlines.',
    connections: [
      { targetId: 'stand-e', label: 'Stand E' },
      { targetId: 'vip-lounge', label: 'VIP Lounge' },
      { targetId: 'vip-deck', label: 'VIP Deck' },
      { targetId: 'stand-c', label: 'Stand C Rear' },
    ],
  },
  {
    id: 'stand-c',
    name: 'Stand C — Rear Bowl',
    shortName: 'Stand C',
    zone: 'stands',
    position: { x: 0, y: 2.8, z: 17.8 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.8, z: -18.0 },
    description: 'Centered rear U-bowl overlooking the VIP Deck, standing fanpits, and curved screen.',
    connections: [
      { targetId: 'vip-deck', label: 'VIP Deck' },
      { targetId: 'stand-d', label: 'Stand D' },
      { targetId: 'stand-b', label: 'Stand B' },
      { targetId: 'balcony', label: 'Upper Balcony' },
    ],
  },
  {
    id: 'stand-b',
    name: 'Stand B — South-East Curve',
    shortName: 'Stand B',
    zone: 'stands',
    position: { x: 11.4, y: 2.8, z: 12.2 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.5, z: -16.5 },
    description: 'Sweeping South-East curved stand connecting the rear bowl to Platinum and Stand A.',
    connections: [
      { targetId: 'stand-c', label: 'Stand C Rear' },
      { targetId: 'vip-deck', label: 'VIP Deck' },
      { targetId: 'platinum', label: 'Platinum' },
      { targetId: 'exit-east', label: 'East Exit Tunnel' },
    ],
  },
  {
    id: 'platinum',
    name: 'Platinum & Stand A Terrace',
    shortName: 'Platinum',
    zone: 'stands',
    badge: 'Platinum',
    position: { x: 13.4, y: 2.8, z: -5.8 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.2, z: -15.5 },
    description: 'Prime East Platinum terrace right beside the East entry tunnel.',
    connections: [
      { targetId: 'vip-family', label: 'VIP Family Lounge' },
      { targetId: 'stand-b', label: 'Stand B Curve' },
      { targetId: 'exit-east', label: 'East Exit Tunnel' },
    ],
  },
  {
    id: 'exit-east',
    name: 'East Entry & Exit Tunnel',
    shortName: 'East Exit',
    zone: 'lobby',
    badge: 'Step-Free',
    position: { x: 18.2, y: 2.8, z: -6.2 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 3.2, z: -9.5 },
    description: 'Wide East vomitory tunnel separating Stand A-Right and A-Left with step-free access.',
    connections: [
      { targetId: 'platinum', label: 'Platinum' },
      { targetId: 'vip-family', label: 'VIP Family Lounge' },
      { targetId: 'stand-b', label: 'Stand B' },
    ],
  },
  {
    id: 'balcony',
    name: 'Upper Sky Balcony (View Only)',
    shortName: 'Balcony',
    zone: 'stands',
    badge: 'View Only',
    position: { x: 0, y: 9.8, z: 24.4 },
    eyeHeight: 1.65,
    lookAt: { x: 0, y: 2.6, z: -11.5 },
    description: 'High cantilevered observation gallery overlooking the full arena, catwalk, and fanpits.',
    connections: [
      { targetId: 'stand-c', label: 'Stand C Bowl' },
      { targetId: 'stand-d', label: 'Stand D' },
      { targetId: 'stand-b', label: 'Stand B' },
    ],
  },
];

export const WALKTHROUGH_BY_ID: Record<string, WalkthroughNode> = Object.fromEntries(
  WALKTHROUGH_NODES.map((n) => [n.id, n])
);
