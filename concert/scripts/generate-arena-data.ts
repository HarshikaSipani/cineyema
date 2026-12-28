import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_SEATS,
  FANPIT_ZONES,
  STAGE_CENTER,
  WALKTHROUGH_NODES,
  type SeatData,
  type Vec3,
} from '../shared/hall.ts';

// ---------------------------------------------------------------------------
// Acoustic & Environmental Infrastructure (exact 3D metres matching scene)
// ---------------------------------------------------------------------------

const SPEAKERS: Array<{ id: string; role: 'main_pa' | 'subwoofer' | 'delay_fill'; pos: Vec3 }> = [
  { id: 'PA_LEFT', role: 'main_pa', pos: { x: -8.8, y: 6.4, z: -14.4 } },
  { id: 'PA_RIGHT', role: 'main_pa', pos: { x: 8.8, y: 6.4, z: -14.4 } },
  { id: 'STAGE_CENTER', role: 'main_pa', pos: { x: 0, y: 4.8, z: -16.4 } },
  { id: 'SUB_LEFT', role: 'subwoofer', pos: { x: -9.5, y: 0.75, z: -12.9 } },
  { id: 'SUB_RIGHT', role: 'subwoofer', pos: { x: 9.5, y: 0.75, z: -12.9 } },
  { id: 'DELAY_WEST', role: 'delay_fill', pos: { x: -16.5, y: 9.5, z: 4.5 } },
  { id: 'DELAY_EAST', role: 'delay_fill', pos: { x: 16.5, y: 9.5, z: 4.5 } },
  { id: 'DELAY_REAR', role: 'delay_fill', pos: { x: 0, y: 10.2, z: 16.5 } },
];

const EXITS: Array<{ id: string; name: string; stepFree: boolean; pos: Vec3 }> = [
  { id: 'EXIT_FRONT_NW', name: 'North-West Front Exit Portal', stepFree: true, pos: { x: -9.8, y: 0, z: -15.6 } },
  { id: 'EXIT_EAST_TUNNEL', name: 'East Entry & Exit Vomitory Tunnel', stepFree: true, pos: { x: 18.2, y: 2.8, z: -6.2 } },
  { id: 'EXIT_WEST_CONCOURSE', name: 'West Concourse Lobby Portal', stepFree: true, pos: { x: -24.5, y: 0, z: -2.0 } },
  { id: 'EXIT_REAR_BALCONY', name: 'Rear Upper Concourse Lift Portal', stepFree: true, pos: { x: 0, y: 6.5, z: 22.5 } },
];

const HVAC_VENTS: Array<{ id: string; pos: Vec3 }> = [
  { id: 'HVAC_WEST_NORTH', pos: { x: -15.0, y: 14.5, z: -8.0 } },
  { id: 'HVAC_EAST_NORTH', pos: { x: 15.0, y: 14.5, z: -8.0 } },
  { id: 'HVAC_CENTER', pos: { x: 0, y: 14.5, z: 2.0 } },
  { id: 'HVAC_REAR', pos: { x: 0, y: 14.5, z: 16.0 } },
];

const SPEED_OF_SOUND = 343; // m/s at ~20°C indoor arena

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number) {
  return Math.round(v * 10) / 10;
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}

function dist3(a: Vec3, b: Vec3) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// Precompute row min/max seat numbers per section+row so aisle & wheelchair/companion flags are exact
const rowBounds = new Map<string, { min: number; max: number }>();
for (const s of ALL_SEATS) {
  const key = `${s.sectionId}:${s.row}`;
  const cur = rowBounds.get(key);
  if (!cur) {
    rowBounds.set(key, { min: s.number, max: s.number });
  } else {
    cur.min = Math.min(cur.min, s.number);
    cur.max = Math.max(cur.max, s.number);
  }
}

// Designate authentic step-free wheelchair spaces (front row aisle ends of VIP Deck, VIP Lounges, Platinum, Stand E, Stand C)
const wheelchairSet = new Set<string>();
const companionSet = new Set<string>();

const wheelchairCandidates = ALL_SEATS.filter((s) => {
  const bounds = rowBounds.get(`${s.sectionId}:${s.row}`)!;
  const isEnd = s.number === bounds.min || s.number === bounds.max;
  if (!isEnd) return false;
  if (s.sectionId === 'vip-deck' && s.row === 'A') return true;
  if ((s.sectionId === 'vip-lounge' || s.sectionId === 'vip-family') && s.row === 'A') return true;
  if (s.sectionId === 'platinum' && s.row === 'A') return true;
  if (s.sectionId === 'stand-e' && s.row === 'A') return true;
  if (s.sectionId === 'stand-c' && s.row === 'A') return true;
  return false;
});

for (const w of wheelchairCandidates) {
  wheelchairSet.add(w.id);
}

// Companion seat is immediately adjacent (number +/- 1 in same section & row) to any wheelchair space
for (const s of ALL_SEATS) {
  if (wheelchairSet.has(s.id)) continue;
  const bounds = rowBounds.get(`${s.sectionId}:${s.row}`)!;
  const leftAdj = s.number > bounds.min && wheelchairSet.has(s.id.replace(/\d+$/, String(s.number - 1)));
  const rightAdj = s.number < bounds.max && wheelchairSet.has(s.id.replace(/\d+$/, String(s.number + 1)));
  if (leftAdj || rightAdj) {
    companionSet.add(s.id);
  }
}

function computeAcousticDsp(eye: Vec3, distanceFromScreen: number) {
  const paLeft = SPEAKERS[0].pos;
  const paRight = SPEAKERS[1].pos;
  const subLeft = SPEAKERS[3].pos;
  const subRight = SPEAKERS[4].pos;

  const dLeft = dist3(eye, paLeft);
  const dRight = dist3(eye, paRight);
  const dMinPa = Math.min(dLeft, dRight);
  const dMinSub = Math.min(dist3(eye, subLeft), dist3(eye, subRight));

  // Stereo balance (-1 full left, 0 dead center, +1 full right)
  // If viewer is on the left (-x), PA_LEFT is closer -> slight negative pan
  const stereoPan = round2(clamp((dLeft - dRight) / 10, -0.75, 0.75));

  // Direct acoustic arrival delay in ms (Speed of sound = 343 m/s)
  const directDelayMs = round1((dMinPa / SPEED_OF_SOUND) * 1000);

  // Inter-aural / L-R PA arrival offset in ms (for realistic comb/spatial width)
  const lrDelayDiffMs = round1(((dLeft - dRight) / SPEED_OF_SOUND) * 1000);

  // Air absorption high-frequency rolloff (closer = 18kHz crisp, far rear = ~9.5kHz warm)
  const lowPassHz = Math.round(clamp(18500 - distanceFromScreen * 240, 8500, 18500));

  // Direct-to-reverberant wet mix (0.14 dry up front -> 0.52 lush arena reverb in back/upper tiers)
  const reverbWetMix = round2(clamp(0.12 + distanceFromScreen * 0.011 + eye.y * 0.012, 0.14, 0.58));

  // Distance attenuation gain (dB relative to sweet spot at ~16m)
  const directGainDb = round1(clamp(-20 * Math.log10(Math.max(8, dMinPa) / 14), -9.5, 3.0));

  // Sub-bass proximity boost (strongest near stage subs / fanpit / VIP lounges)
  const bassGainDb = round1(clamp(4.5 - dMinSub * 0.22, -2.5, 4.5));

  // Overall acoustic capability percentage (0–100)
  // Sweet spot: centered horizontally (small |x|), balanced distance (~16–24m from screen),
  // clear direct PA coverage without extreme near-speaker harshness or far rear muddiness.
  const horizPenalty = Math.abs(eye.x) * 1.45;
  const distPenalty = Math.abs(distanceFromScreen - 21) * 1.35;
  const nearSpeakerPenalty = Math.max(0, 7 - dMinPa) * 3.5;
  const heightBonus = eye.y >= 1.2 && eye.y <= 5.0 ? 4 : 0;
  const soundScore = Math.round(
    clamp(100 - horizPenalty - distPenalty - nearSpeakerPenalty + heightBonus, 42, 99)
  );

  return {
    soundScore,
    acoustics: {
      directDelayMs,
      lrDelayDiffMs,
      stereoPan,
      directGainDb,
      bassGainDb,
      lowPassHz,
      reverbWetMix,
      nearestPaDistanceM: round2(dMinPa),
      nearestSubDistanceM: round2(dMinSub),
    },
  };
}

interface ExportedSeat {
  // All 18 user-requested core fields
  id: string;
  row: string;
  number: number;
  x: number;
  z: number;
  price: number;
  available: boolean;
  viewingAngle: number;
  distanceFromScreen: number;
  soundScore: number;
  stepsRequired: number;
  nearExit: boolean;
  nearAisle: boolean;
  wheelchairSpace: boolean;
  companionSeat: boolean;
  captionVisibility: number;
  temperatureScore: number;
  rating: number;
  // Additional spatial & audio DSP metadata for backend acoustic engine
  y: number;
  eyeY: number;
  sectionId: string;
  sectionName: string;
  tierBand: string;
  isVip: boolean;
  verticalAngleDeg: number;
  acoustics: {
    directDelayMs: number;
    lrDelayDiffMs: number;
    stereoPan: number;
    directGainDb: number;
    bassGainDb: number;
    lowPassHz: number;
    reverbWetMix: number;
    nearestPaDistanceM: number;
    nearestSubDistanceM: number;
  };
}

function buildSeatExport(seat: SeatData): ExportedSeat {
  const eye: Vec3 = { x: seat.x, y: seat.eyeY, z: seat.z };
  const dx = Math.abs(eye.x - STAGE_CENTER.x);
  const dz = Math.max(0.5, eye.z - STAGE_CENTER.z);
  const distanceFromScreen = round2(dist3(eye, STAGE_CENTER));

  // Horizontal viewing angle off the stage center axis (degrees, 0° = dead center)
  const viewingAngle = round1((Math.atan2(dx, dz) * 180) / Math.PI);
  // Vertical elevation angle looking at curved screen center (positive = looking up, negative = looking down)
  const verticalAngleDeg = round1(
    (Math.atan2(STAGE_CENTER.y - eye.y, Math.hypot(dx, dz)) * 180) / Math.PI
  );

  const { soundScore, acoustics } = computeAcousticDsp(eye, distanceFromScreen);

  // Steps required from nearest step-free entry / concourse tier
  const isWheelchair = wheelchairSet.has(seat.id);
  const isCompanion = companionSet.has(seat.id);
  const stepsRequired = isWheelchair || isCompanion ? 0 : Math.max(0, seat.rowIndex * 2);

  // Near exit: within 9.5m of any arena exit portal
  const minExitDist = Math.min(...EXITS.map((ex) => dist3(eye, ex.pos)));
  const nearExit = minExitDist <= 9.5;

  // Near aisle: end seats of each section row (or within 1 seat of aisle)
  const bounds = rowBounds.get(`${seat.sectionId}:${seat.row}`)!;
  const seatsToEdge = Math.min(seat.number - bounds.min, bounds.max - seat.number);
  const nearAisle = seatsToEdge <= 1;

  // Caption visibility (0–100%): legibility of live LED stage captions based on distance & off-axis slant
  const distCaptionPenalty = Math.max(0, distanceFromScreen - 18) * 1.15;
  const angleCaptionPenalty = Math.max(0, viewingAngle - 18) * 1.25;
  const captionVisibility = Math.round(
    clamp(100 - distCaptionPenalty - angleCaptionPenalty, 45, 100)
  );

  // Temperature comfort score (0–100%): higher = more comfortable (penalizes directly under HVAC blasts or deep upper-tier heat)
  const minVentDist = Math.min(...HVAC_VENTS.map((v) => dist3(eye, v.pos)));
  const draftPenalty = Math.max(0, 11.5 - minVentDist) * 3.8;
  const upperWarmthPenalty = Math.max(0, seat.y - 5.2) * 3.5;
  const temperatureScore = Math.round(clamp(96 - draftPenalty - upperWarmthPenalty, 58, 98));

  // View quality subscore (0–100)
  const viewScore = clamp(
    100 - viewingAngle * 0.9 - Math.abs(distanceFromScreen - 22) * 1.1 - Math.max(0, Math.abs(verticalAngleDeg) - 12) * 1.2,
    35,
    100
  );

  // Overall calculated 5-star seat rating (weighted blend of view, acoustics, captions, comfort)
  const composite = 0.45 * viewScore + 0.35 * soundScore + 0.1 * captionVisibility + 0.1 * temperatureScore;
  const rating = round1(clamp(composite / 20, 1.0, 5.0));

  return {
    id: seat.id,
    row: seat.row,
    number: seat.number,
    x: round2(seat.x),
    z: round2(seat.z),
    price: seat.price,
    available: !seat.isBooked,
    viewingAngle,
    distanceFromScreen,
    soundScore,
    stepsRequired,
    nearExit,
    nearAisle,
    wheelchairSpace: isWheelchair,
    companionSeat: isCompanion,
    captionVisibility,
    temperatureScore,
    rating,
    y: round2(seat.y),
    eyeY: round2(seat.eyeY),
    sectionId: seat.sectionId,
    sectionName: seat.sectionName,
    tierBand: seat.tierBand,
    isVip: seat.isVip,
    verticalAngleDeg,
    acoustics,
  };
}

const exportedSeats: ExportedSeat[] = ALL_SEATS.map(buildSeatExport);

const exportedFanpits = FANPIT_ZONES.map((fp) => {
  const eye: Vec3 = { ...fp.viewPos };
  const dx = Math.abs(eye.x - STAGE_CENTER.x);
  const dz = Math.max(0.5, eye.z - STAGE_CENTER.z);
  const distanceFromScreen = round2(dist3(eye, STAGE_CENTER));
  const viewingAngle = round1((Math.atan2(dx, dz) * 180) / Math.PI);
  const verticalAngleDeg = round1(
    (Math.atan2(STAGE_CENTER.y - eye.y, Math.hypot(dx, dz)) * 180) / Math.PI
  );
  const { soundScore, acoustics } = computeAcousticDsp(eye, distanceFromScreen);
  return {
    id: fp.id,
    name: fp.name,
    type: 'standing_open_area',
    hasSeats: false,
    x: fp.center.x,
    z: fp.center.z,
    width: fp.width,
    depth: fp.depth,
    price: fp.price,
    available: true,
    viewingAngle,
    verticalAngleDeg,
    distanceFromScreen,
    soundScore,
    stepsRequired: 0,
    nearExit: fp.id === 'vip-fanpit',
    nearAisle: true,
    wheelchairSpace: fp.accessible,
    companionSeat: fp.accessible,
    captionVisibility: fp.id === 'vip-fanpit' ? 88 : 96,
    temperatureScore: 76,
    rating: fp.id === 'vip-fanpit' ? 4.7 : 4.5,
    acoustics,
  };
});

// Build section summaries for documentation
interface SectionSummary {
  sectionId: string;
  sectionName: string;
  totalSeats: number;
  availableSeats: number;
  priceRange: string;
  avgDistanceM: number;
  avgViewingAngleDeg: number;
  avgSoundScore: number;
  avgCaptionVisibility: number;
  avgTempScore: number;
  avgRating: number;
  wheelchairSpaces: number;
  companionSeats: number;
  avgDelayMs: number;
  avgLowPassHz: number;
  avgReverbWetMix: number;
}

const bySection = new Map<string, ExportedSeat[]>();
for (const s of exportedSeats) {
  const arr = bySection.get(s.sectionId) ?? [];
  arr.push(s);
  bySection.set(s.sectionId, arr);
}

const sectionSummaries: SectionSummary[] = Array.from(bySection.entries()).map(([sectionId, list]) => {
  const prices = list.map((s) => s.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const avg = (fn: (s: ExportedSeat) => number) => list.reduce((a, s) => a + fn(s), 0) / list.length;

  return {
    sectionId,
    sectionName: list[0].sectionName,
    totalSeats: list.length,
    availableSeats: list.filter((s) => s.available).length,
    priceRange: minP === maxP ? `₹${minP}` : `₹${minP}–₹${maxP}`,
    avgDistanceM: round1(avg((s) => s.distanceFromScreen)),
    avgViewingAngleDeg: round1(avg((s) => s.viewingAngle)),
    avgSoundScore: Math.round(avg((s) => s.soundScore)),
    avgCaptionVisibility: Math.round(avg((s) => s.captionVisibility)),
    avgTempScore: Math.round(avg((s) => s.temperatureScore)),
    avgRating: round1(avg((s) => s.rating)),
    wheelchairSpaces: list.filter((s) => s.wheelchairSpace).length,
    companionSeats: list.filter((s) => s.companionSeat).length,
    avgDelayMs: round1(avg((s) => s.acoustics.directDelayMs)),
    avgLowPassHz: Math.round(avg((s) => s.acoustics.lowPassHz)),
    avgReverbWetMix: round2(avg((s) => s.acoustics.reverbWetMix)),
  };
});

// Write machine-readable JSON dataset
const outDataDir = path.resolve('data');
const outDocsDir = path.resolve('docs');
fs.mkdirSync(outDataDir, { recursive: true });
fs.mkdirSync(outDocsDir, { recursive: true });

const fullPayload = {
  schemaVersion: '1.0.0',
  venue: {
    name: 'Grand Concert Arena',
    units: 'metres',
    coordinateSystem: 'Right-handed Y-up; stage centered at (0, 4.8, -18.5), audience faces -Z',
    stage: {
      mainDeck: { xRange: [-8.2, 8.2], zRange: [-19.6, -13.2], heightY: 1.45 },
      catwalkStem: { xRange: [-1.05, 1.05], zRange: [-13.2, -9.5], heightY: 1.45 },
      catwalkBStage: { xRange: [-2.2, 2.2], zRange: [-9.5, -6.5], heightY: 1.45 },
      curvedScreen: { widthM: 17.6, heightM: 7.4, center: STAGE_CENTER, radiusM: 30 },
    },
    acousticProfile: {
      speedOfSoundMps: SPEED_OF_SOUND,
      arenaRt60Seconds: 1.85,
      speakers: SPEAKERS,
    },
    exits: EXITS,
    hvacVents: HVAC_VENTS,
    walkthroughNodes: WALKTHROUGH_NODES,
  },
  summary: {
    totalSeats: exportedSeats.length,
    availableSeats: exportedSeats.filter((s) => s.available).length,
    wheelchairSpaces: exportedSeats.filter((s) => s.wheelchairSpace).length,
    companionSeats: exportedSeats.filter((s) => s.companionSeat).length,
    standingFanpitZones: exportedFanpits.length,
    sections: sectionSummaries,
  },
  standingZones: exportedFanpits,
  seats: exportedSeats,
};

const jsonPath = path.join(outDataDir, 'arena-seats.json');
fs.writeFileSync(jsonPath, JSON.stringify(fullPayload, null, 2), 'utf8');

// Write comprehensive Backend Handoff Markdown Specification
const sampleSeat1 = exportedSeats.find((s) => s.sectionId === 'vip-deck' && s.available && !s.wheelchairSpace) ?? exportedSeats[0];
const sampleSeat2 = exportedSeats.find((s) => s.wheelchairSpace) ?? exportedSeats[1];
const sampleSeat3 = exportedSeats.find((s) => s.sectionId === 'stand-c' && s.row === 'J' && s.available) ?? exportedSeats[exportedSeats.length - 1];

const md = `# Grand Concert Arena — Venue Plan, Seat Dataset & Spatial Acoustic Spec

This document and its accompanying dataset ([arena-seats.json](../data/arena-seats.json)) contain the complete 3D concert hall plan, all **${exportedSeats.length} seats**, both **open standing fanpit zones** (zero seats), and the exact per-seat **viewing angle, acoustic capability %, and spatial audio DSP parameters** needed to build the backend booking API and **per-seat acoustic listening preview**.

---

## 1. Arena Spatial Plan & Coordinate System

- **Units:** Metres (\`m\`)
- **Axes:** Right-handed \`Y\`-up; **Stage & Curved LED Screen** sit at the North end (\`z = -18.5\`); audience generally faces \`-Z\` (curved bowl & side stands rotate smoothly inward toward the stage/T-catwalk).
- **Standing Fanpits:** \`VIP FANPIT\` and \`ARR FANPIT\` are **open standing floor zones with zero seats**.

\`\`\`text
                        ┌─────────────────────────────┐
                        │  CURVED LED SCREEN (17.6×7.4)│
                        │        MAIN STAGE           │
                        └─────────────┬┬──────────────┘
    [Food Counter]      [Front Exit]  ││
    (West Lobby)   ┌───┬───┬───┬───┐  ││  ┌───┬───┬───┬───┐
                   │   │   │   │   │┌─┴┴─┐│   │   │   │   │
                   │   │   │   │ V ││B-ST││ V │ P │ A │ A │
                   │   │   │   │ I │└──┬─┘│ I │ L │ - │ - │
                   │ E │ E │ E │ P │VIP│  │ P │ A │ R │ R │
                   │   │   │   │ L │FAN│  │ F │ T │   │   │
                   │   │   │   │ O │PIT│  │ A │ I │═══╧═══╡ ← East Entry Tunnel
                   │   │   │   │ U │═══│  │ M │ N │ A │ A │
                   │   │   │   │ N │ARR│  │ I │ U │ - │ - │
                   │   │   │   │ G │FAN│  │ L │ M │ L │ L │
                   │   │   │   │ E │PIT│  │ Y │   │   │   │
                   └───┴───┴───┴───┘───┴──┴───┴───┴───┴───┘
                    ╲   D (SW)    ╱ ╭────────╮ ╲   B (SE)   ╱
                     ╲  4 Tiers  ╱  │VIP DECK│  ╲  4 Tiers ╱
                      ╲         ╱   ╰────────╯   ╲        ╱
                       ╲───────╱  C (Rear U-Bowl) ╲──────╱
                              ╰────────────────────╯
                              [ Upper Sky Balcony ]
                                   (View Only)
\`\`\`

### Key Architectural Bounds
| Zone | Coordinates (metres) | Elevation \`y\` | Notes |
|---|---|---|---|
| **Curved LED Screen** | Center \`(0, 4.8, -18.5)\`, \`17.6m × 7.4m\`, radius \`30m\` | \`y = 1.1 – 8.5\` | Concave toward audience |
| **Main Stage + T-Catwalk** | Main \`x: -8.2..8.2, z: -19.6..-13.2\`; Stem \`x: -1.05..1.05, z: -13.2..-9.5\`; B-Stage \`x: -2.2..2.2, z: -9.5..-6.5\` | \`y = 1.45\` | Extends into VIP Fanpit |
| **VIP Fanpit (Standing)** | \`x: -6.7..6.7, z: -13.6..-4.4\` | \`y = 0.0\` | **Standing only (0 seats)**, wheelchair accessible |
| **ARR Fanpit (Standing)** | \`x: -6.7..6.7, z: -3.4..+4.2\` | \`y = 0.0\` | **Standing only (0 seats)** |
| **VIP Deck** | D-shaped deck \`x: -6.2..6.2, z: 5.0..10.0\` | \`y = 1.24 – 2.20\` | 4 elevated rows (A–D) |
| **VIP Lounge / VIP Family** | \`x: ±8.65..±9.53, z: -9.9..+2.2\` | \`y = 1.15 – 1.57\` | 2 elevated rows each |
| **Stand E / Platinum / A** | Straight side stands \`|x|: 11.4..20.8\` | \`y = 2.00 – 6.89\` | East Tunnel gap \`z: -7.8..-4.7\` |
| **Stands D / C / B** | Curved U-bowl around \`(0, 4.5)\`, \`r = 11.4..20.8\` | \`y = 2.00 – 6.89\` | 4 concentric elevation tiers |
| **Upper Sky Balcony** | Curved deck \`r = 19.0..23.2\` above Stand C | \`y = 9.80\` | View-only panoramic deck |

---

## 2. Speaker Array, Exits & HVAC Infrastructure

Use these exact 3D coordinates for acoustic simulation, exit routing, and thermal scoring:

### Sound System (Speed of Sound = \`343 m/s\`, Arena \`RT60 ≈ 1.85 s\`)
| ID | Role | Position \`(x, y, z)\` |
|---|---|---|
${SPEAKERS.map((s) => `| \`${s.id}\` | \`${s.role}\` | \`(${s.pos.x}, ${s.pos.y}, ${s.pos.z})\` |`).join('\n')}

### Step-Free Exits
| ID | Name | Position \`(x, y, z)\` | Step-Free |
|---|---|---|---|
${EXITS.map((e) => `| \`${e.id}\` | ${e.name} | \`(${e.pos.x}, ${e.pos.y}, ${e.pos.z})\` | ${e.stepFree ? 'Yes' : 'No'} |`).join('\n')}

### Overhead HVAC Vents
| ID | Position \`(x, y, z)\` |
|---|---|
${HVAC_VENTS.map((v) => `| \`${v.id}\` | \`(${v.pos.x}, ${v.pos.y}, ${v.pos.z})\` |`).join('\n')}

---

## 3. Section-by-Section Summary (Viewing Angles & Acoustic Capability)

### Seated Sections (${exportedSeats.length} Total Seats · ${exportedSeats.filter((s) => s.available).length} Available)
| Section | Seats (Avail) | Price | Avg Dist | Avg View Angle | Avg Sound % | Avg Captions % | Avg Temp % | Avg Rating | Wheelchair / Companion | Avg Delay | Avg LPF | Reverb Wet |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${sectionSummaries
  .map(
    (s) =>
      `| **${s.sectionName}** (\`${s.sectionId}\`) | ${s.totalSeats} (${s.availableSeats}) | ${s.priceRange} | ${s.avgDistanceM}m | ${s.avgViewingAngleDeg}° | **${s.avgSoundScore}%** | ${s.avgCaptionVisibility}% | ${s.avgTempScore}% | ★ ${s.avgRating} | ${s.wheelchairSpaces} / ${s.companionSeats} | ${s.avgDelayMs} ms | ${s.avgLowPassHz} Hz | ${Math.round(s.avgReverbWetMix * 100)}% |`
  )
  .join('\n')}

### Open Standing Fanpit Zones (Zero Seats)
| Zone | Price | Dist to Screen | View Angle | Sound % | Captions % | Accessible | Direct Delay | LPF Cutoff | Reverb Wet | Bass Boost |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
${exportedFanpits
  .map(
    (f) =>
      `| **${f.name}** (\`${f.id}\`) | ₹${f.price} | ${f.distanceFromScreen}m | ${f.viewingAngle}° | **${f.soundScore}%** | ${f.captionVisibility}% | ${f.wheelchairSpace ? 'Yes' : 'No'} | ${f.acoustics.directDelayMs} ms | ${f.acoustics.lowPassHz} Hz | ${Math.round(f.acoustics.reverbWetMix * 100)}% | +${f.acoustics.bassGainDb} dB |`
  )
  .join('\n')}

---

## 4. Seat Schema (All 18 Required Fields + Spatial Audio DSP)

Every record inside \`seats[]\` in [arena-seats.json](../data/arena-seats.json) contains:

| Field | Type | Description |
|---|---|---|
| \`id\` | \`string\` | Unique seat identifier (e.g. \`VD-A7\`, \`C-A10\`, \`PL-B5\`) |
| \`row\` | \`string\` | Row letter within the section (\`A\`–\`L\`) |
| \`number\` | \`number\` | 1-based seat number within the row |
| \`x\` | \`number\` | Horizontal 3D coordinate in metres (\`-x\` West, \`+x\` East) |
| \`z\` | \`number\` | Depth 3D coordinate in metres (\`-z\` toward Stage, \`+z\` toward Rear Bowl) |
| \`price\` | \`number\` | Ticket price in INR (\`₹220\`–\`₹950\`) |
| \`available\` | \`boolean\` | \`true\` if bookable, \`false\` if already occupied |
| \`viewingAngle\` | \`number\` | Horizontal off-axis angle to stage center in degrees (\`0°\` = dead center) |
| \`distanceFromScreen\` | \`number\` | 3D Euclidean distance in metres from seated eye to curved LED screen center |
| \`soundScore\` | \`number\` | Acoustic capability percentage (\`0\`–\`100\`), factoring PA alignment, sweet-spot distance, and balance |
| \`stepsRequired\` | \`number\` | Number of steps from nearest step-free entry (\`0\` for wheelchair/companion & front step-free rows) |
| \`nearExit\` | \`boolean\` | \`true\` if within \`9.5m\` of any arena exit portal |
| \`nearAisle\` | \`boolean\` | \`true\` if on an aisle end or within 1 seat of the aisle |
| \`wheelchairSpace\` | \`boolean\` | \`true\` for designated step-free wheelchair spaces |
| \`companionSeat\` | \`boolean\` | \`true\` for seats immediately adjacent to a wheelchair space |
| \`captionVisibility\` | \`number\` | Live stage caption legibility percentage (\`0\`–\`100\`) based on distance and viewing slant |
| \`temperatureScore\` | \`number\` | Thermal comfort percentage (\`0\`–\`100\`) factoring HVAC draft distance and upper-tier warmth |
| \`rating\` | \`number\` | Overall calculated seat quality rating (\`1.0\`–\`5.0\`, 1 decimal) |

### Extra Spatial Audio DSP Fields (\`acoustics\`) for Per-Seat Listening Preview
Each seat also includes an \`acoustics\` object so the backend / Web Audio engine can synthesize realistic seat-specific concert acoustics from a single dry concert audio track:

- **\`directDelayMs\`**: Sound travel time from nearest main PA stack (\`d / 343 * 1000\`).
- **\`lrDelayDiffMs\`**: Arrival time difference between Left PA and Right PA (for Haas/stereo width).
- **\`stereoPan\`**: \`-0.75\` to \`+0.75\` stereo balance based on Left vs Right PA distance.
- **\`directGainDb\`**: Distance loudness attenuation relative to the \`14m\` reference sweet spot.
- **\`bassGainDb\`**: Sub-bass proximity boost (\`-2.5 dB\` in rear stands up to \`+4.5 dB\` near stage subs/fanpits).
- **\`lowPassHz\`**: High-frequency air-absorption cutoff (\`18,500 Hz\` up close down to \`8,500 Hz\` in outer rear stands).
- **\`reverbWetMix\`**: \`0.14\` (crisp, direct front-row punch) to \`0.58\` (spacious reverberant upper rear bowl).

### Recommended Backend / Web Audio Signal Chain
\`\`\`text
Dry Concert Audio Track
  ├──► LowShelf Filter (85 Hz, gain = bassGainDb)
  ├──► LowPass Filter (freq = lowPassHz, Q = 0.7)
  ├──► StereoPanner (pan = stereoPan)
  ├──► Gain (directGainDb)
  │      ├──► Dry Bus (gain = 1 - reverbWetMix) ──┐
  │      └──► Convolver (Arena IR, RT60 1.85s)    ├──► Master Output (Seat Acoustic Preview)
  │             └──► Wet Bus (gain = reverbWetMix)┘
  └──► Optional DelayNode (directDelayMs / 1000) when A/B switching seats live
\`\`\`

---

## 5. Sample Records from \`arena-seats.json\`

\`\`\`json
${JSON.stringify([sampleSeat1, sampleSeat2, sampleSeat3], null, 2)}
\`\`\`
`;

const mdPath = path.join(outDocsDir, 'ARENA_DATA_SPEC.md');
fs.writeFileSync(mdPath, md, 'utf8');

console.log(`Generated ${jsonPath} (${exportedSeats.length} seats, ${exportedFanpits.length} standing fanpits)`);
console.log(`Generated ${mdPath}`);
