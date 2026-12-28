import {
  AC_VENTS,
  INITIAL_BOOKED,
  PILLARS,
  SEATS,
  SEAT_MAP,
  SPEAKERS,
  TALL_VISITORS,
  getSeatPrice,
  type FeedbackTag,
  type NeedKey,
  type RankingMode,
  type SeatDef,
  type Vec3,
} from "./hall.ts";

const RAD2DEG = 180 / Math.PI;

export function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

export function roundHalfUp1(v: number): number {
  return Math.floor(v * 10 + 0.5 + 1e-9) / 10;
}

function dist3(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function minDist(point: Vec3, targets: readonly Vec3[]): number {
  let best = Infinity;
  for (const t of targets) {
    const d = dist3(point, t);
    if (d < best) best = d;
  }
  return best;
}

const SCREEN_XS = [-5.6, -2.8, 0, 2.8, 5.6] as const;
const SCREEN_YS = [2.1, 4.5, 6.9] as const;

interface BookedHead {
  x: number;
  y: number;
  z: number;
}

const INITIAL_BOOKED_HEADS: readonly BookedHead[] = INITIAL_BOOKED.map((id) => {
  const s = SEAT_MAP.get(id)!;
  return {
    x: s.x,
    y: s.floorY + (TALL_VISITORS.has(id) ? 1.29 : 1.17),
    z: s.z,
  };
});

export interface SeatBaseMetrics {
  seatId: string;
  width: number;
  side: number;
  up: number;
  distance: number;
  angle: number;
  visiblePoints: number;
  visible: number;
  blockedByPillar: boolean;
  blockedByHead: boolean;
  acoustic: number;
  view: number;
  base: number;
  dSpeakers: number;
  dVents: number;
  needLevels: Record<NeedKey, number>;
}

function computeBaseMetrics(seat: SeatDef): SeatBaseMetrics {
  const eye: Vec3 = { x: seat.x, y: seat.eyeY, z: seat.z };
  const width = 2 * Math.atan(7 / seat.z) * RAD2DEG;
  const side = Math.atan(Math.abs(seat.x) / seat.z) * RAD2DEG;
  const up = Math.max(0, Math.atan((4.5 - seat.eyeY) / seat.z) * RAD2DEG);

  const distance = clamp(100 - Math.abs(width - 50));
  const angle = clamp(100 - side - 1.5 * Math.max(0, up - 15));

  let visiblePoints = 0;
  let blockedByPillar = false;
  let blockedByHead = false;

  for (const sx of SCREEN_XS) {
    for (const sy of SCREEN_YS) {
      let blocked = false;
      for (const p of PILLARS) {
        if (eye.z - p.z < 0.5) continue;
        const t = (eye.z - p.z) / eye.z;
        const lx = eye.x + t * (sx - eye.x);
        if (Math.abs(lx - p.x) < p.radius) {
          blocked = true;
          blockedByPillar = true;
          break;
        }
      }
      if (!blocked) {
        for (const h of INITIAL_BOOKED_HEADS) {
          if (eye.z - h.z < 0.5) continue;
          const t = (eye.z - h.z) / eye.z;
          const lx = eye.x + t * (sx - eye.x);
          const ly = eye.y + t * (sy - eye.y);
          if (Math.hypot(lx - h.x, ly - h.y) < 0.13) {
            blocked = true;
            blockedByHead = true;
            break;
          }
        }
      }
      if (!blocked) visiblePoints++;
    }
  }

  const visible = (100 * visiblePoints) / 15;
  const dSpeakers = minDist(eye, SPEAKERS);
  const dVents = minDist(eye, AC_VENTS);

  const acoustic = clamp(
    100 -
      4 * Math.abs(seat.x) -
      3 * Math.abs(seat.z - 13) -
      15 * Math.max(0, 3 - dSpeakers)
  );
  const view = clamp(distance + angle - 100 - 0.5 * (100 - visible));
  const base = 0.9 * view + 0.1 * acoustic;

  const needLevels: Record<NeedKey, number> = {
    centre: clamp((100 * Math.abs(seat.x)) / 7.05),
    cold: clamp(120 - 15 * dVents),
    loud: clamp(100 - 8 * dSpeakers),
    neck: clamp(4 * up),
    aisle: Math.min(100, 50 * seat.seatsToPass),
    exit: clamp(5 * seat.steps + 15 * seat.seatsToPass),
    fewerSteps: 12.5 * seat.steps,
    avoidFront: Math.max(0, (100 * (3 - seat.rowIndex)) / 3),
  };

  return {
    seatId: seat.id,
    width,
    side,
    up,
    distance,
    angle,
    visiblePoints,
    visible,
    blockedByPillar,
    blockedByHead,
    acoustic,
    view,
    base,
    dSpeakers,
    dVents,
    needLevels,
  };
}

export const BASE_METRICS: ReadonlyMap<string, SeatBaseMetrics> = new Map(
  SEATS.map((s) => [s.id, computeBaseMetrics(s)])
);

export interface SeatFeedbackTotals {
  count: number;
  sumStars: number;
  tags: Record<FeedbackTag, number>;
}

export type FeedbackMap = Record<string, SeatFeedbackTotals>;

export function emptyFeedbackTotals(): SeatFeedbackTotals {
  return {
    count: 0,
    sumStars: 0,
    tags: { cold: 0, loud: 0, blocked_view: 0, broken_seat: 0 },
  };
}

export interface RatingPrefs {
  needs?: readonly NeedKey[];
  stepFree?: boolean;
  wheelchair?: boolean;
}

export interface SeatEvaluation {
  seat: SeatDef;
  metrics: SeatBaseMetrics;
  visible: number;
  view: number;
  acoustic: number;
  base: number;
  calculated: number;
  rating: number;
  displayRating: number;
  feedbackCount: number;
  brokenWarning: boolean;
  price: number;
  exitLevel: number;
  needLevels: Record<NeedKey, number>;
}

export function evaluateSeat(
  seatId: string,
  prefs: RatingPrefs = {},
  feedbackMap: FeedbackMap = {}
): SeatEvaluation {
  const seat = SEAT_MAP.get(seatId);
  if (!seat) throw new Error(`Unknown seat: ${seatId}`);
  const metrics = BASE_METRICS.get(seatId)!;
  const fb = feedbackMap[seatId];
  const ratingsCount = fb?.count ?? 0;
  const sumStars = fb?.sumStars ?? 0;
  const coldReports = fb?.tags.cold ?? 0;
  const loudReports = fb?.tags.loud ?? 0;
  const blockedReports = fb?.tags.blocked_view ?? 0;
  const brokenReports = fb?.tags.broken_seat ?? 0;

  let visible = metrics.visible;
  let view = metrics.view;
  let base = metrics.base;
  if (blockedReports > 0) {
    visible = (5 * visible) / (5 + blockedReports);
    view = clamp(metrics.distance + metrics.angle - 100 - 0.5 * (100 - visible));
    base = 0.9 * view + 0.1 * metrics.acoustic;
  }

  const needLevels: Record<NeedKey, number> = { ...metrics.needLevels };
  if (ratingsCount > 0) {
    if (coldReports > 0) {
      needLevels.cold = (5 * needLevels.cold + 100 * coldReports) / (5 + ratingsCount);
    }
    if (loudReports > 0) {
      needLevels.loud = (5 * needLevels.loud + 100 * loudReports) / (5 + ratingsCount);
    }
  }

  const chosenNeeds = prefs.needs ? Array.from(new Set(prefs.needs)) : [];
  const count = chosenNeeds.length;
  let sumLevels = 0;
  for (const n of chosenNeeds) {
    sumLevels += needLevels[n];
  }

  const personal = 100 - ((100 - base) + 3 * sumLevels) / (1 + 3 * count);
  const calculated = Math.max(1, personal / 20);
  const rating =
    ratingsCount > 0
      ? (5 * calculated + sumStars) / (5 + ratingsCount)
      : calculated;

  return {
    seat,
    metrics,
    visible,
    view,
    acoustic: metrics.acoustic,
    base,
    calculated,
    rating,
    displayRating: roundHalfUp1(rating),
    feedbackCount: ratingsCount,
    brokenWarning: brokenReports >= 2,
    price: getSeatPrice(seat, prefs),
    exitLevel: needLevels.exit,
    needLevels,
  };
}

export interface RankRequest {
  seatCount: number;
  mode?: RankingMode;
  needs?: readonly NeedKey[];
  stepFree?: boolean;
  wheelchair?: boolean;
  maxTotal?: number | null;
  unavailableIds?: ReadonlySet<string>;
  feedbackMap?: FeedbackMap;
}

export interface SeatGroupOption {
  seatIds: string[];
  seats: SeatDef[];
  row: string;
  rowIndex: number;
  startNumber: number;
  totalPrice: number;
  avgRating: number;
  displayRating: number;
  avgView: number;
  avgAcoustic: number;
  avgBase: number;
  avgZ: number;
  avgAbsX: number;
  avgExit: number;
  poorView: boolean;
}

export interface RankResult {
  options: SeatGroupOption[];
  reason: string | null;
  suggestion: string | null;
}

function buildAdjacentGroups(
  seatCount: number,
  unavailable: ReadonlySet<string>,
  feedbackMap: FeedbackMap,
  prefs: RatingPrefs
): SeatGroupOption[] {
  const groups: SeatGroupOption[] = [];
  const byRowBlock = new Map<string, SeatDef[]>();

  for (const s of SEATS) {
    const key = `${s.rowIndex}:${s.block}`;
    let arr = byRowBlock.get(key);
    if (!arr) {
      arr = [];
      byRowBlock.set(key, arr);
    }
    arr.push(s);
  }

  const evals = new Map<string, SeatEvaluation>();
  for (const s of SEATS) {
    evals.set(s.id, evaluateSeat(s.id, prefs, feedbackMap));
  }

  for (const seats of byRowBlock.values()) {
    seats.sort((a, b) => a.number - b.number);
    for (let start = 0; start <= seats.length - seatCount; start++) {
      const slice = seats.slice(start, start + seatCount);
      // Verify strictly consecutive seat numbers (pillars create gaps like D1 -> D3)
      let valid = true;
      for (let k = 0; k < slice.length; k++) {
        const s = slice[k];
        if (k > 0 && s.number !== slice[k - 1].number + 1) {
          valid = false;
          break;
        }
        if (unavailable.has(s.id)) {
          valid = false;
          break;
        }
        const ev = evals.get(s.id)!;
        if (ev.brokenWarning) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      let totalPrice = 0;
      let sumRating = 0;
      let sumView = 0;
      let sumAcoustic = 0;
      let sumBase = 0;
      let sumZ = 0;
      let sumAbsX = 0;
      let sumExit = 0;

      for (const s of slice) {
        const ev = evals.get(s.id)!;
        totalPrice += ev.price;
        sumRating += ev.rating;
        sumView += ev.view;
        sumAcoustic += ev.acoustic;
        sumBase += ev.base;
        sumZ += s.z;
        sumAbsX += Math.abs(s.x);
        sumExit += ev.exitLevel;
      }

      const n = slice.length;
      const avgRating = sumRating / n;
      groups.push({
        seatIds: slice.map((s) => s.id),
        seats: slice,
        row: slice[0].row,
        rowIndex: slice[0].rowIndex,
        startNumber: slice[0].number,
        totalPrice,
        avgRating,
        displayRating: roundHalfUp1(avgRating),
        avgView: sumView / n,
        avgAcoustic: sumAcoustic / n,
        avgBase: sumBase / n,
        avgZ: sumZ / n,
        avgAbsX: sumAbsX / n,
        avgExit: sumExit / n,
        poorView: sumBase / n < 50,
      });
    }
  }
  return groups;
}

const EPS = 1e-9;

function cmpDesc(a: number, b: number): number {
  if (Math.abs(a - b) <= EPS) return 0;
  return b - a;
}

function cmpAsc(a: number, b: number): number {
  if (Math.abs(a - b) <= EPS) return 0;
  return a - b;
}

function tieBreak(a: SeatGroupOption, b: SeatGroupOption): number {
  // Rear row first, then lower seat number
  if (a.rowIndex !== b.rowIndex) return b.rowIndex - a.rowIndex;
  return a.startNumber - b.startNumber;
}

export function rankSeats(req: RankRequest): RankResult {
  const seatCount = Math.max(1, Math.min(6, Math.floor(req.seatCount || 1)));
  const mode: RankingMode = req.mode ?? "match";
  const unavailable = req.unavailableIds ?? new Set<string>(INITIAL_BOOKED);
  const feedbackMap = req.feedbackMap ?? {};
  const prefs: RatingPrefs = {
    needs: req.needs,
    stepFree: req.stepFree,
    wheelchair: req.wheelchair,
  };

  const allGroups = buildAdjacentGroups(seatCount, unavailable, feedbackMap, prefs);

  if (allGroups.length === 0) {
    return {
      options: [],
      reason: `No ${seatCount} side-by-side seat${seatCount > 1 ? "s" : ""} available in one block.`,
      suggestion: seatCount > 1 ? "Try fewer seats or a different show." : "Try another show time.",
    };
  }

  // Step 3: wheelchair filter
  let filtered = allGroups.filter((g) => {
    const wcCount = g.seats.filter((s) => s.isWheelchair).length;
    if (req.wheelchair) {
      return wcCount === 1 && g.seats.every((s) => s.steps === 0);
    }
    return wcCount === 0;
  });

  if (filtered.length === 0 && req.wheelchair) {
    return {
      options: [],
      reason: `No ${seatCount}-seat wheelchair group is currently available.`,
      suggestion: "Wheelchair spaces are J4 and J11 in Row J. Try 1 or 2 seats.",
    };
  }

  // Step 2a: stepFree mandatory need
  if (req.stepFree) {
    filtered = filtered.filter((g) => g.seats.every((s) => s.steps === 0));
    if (filtered.length === 0) {
      return {
        options: [],
        reason: `No ${seatCount} adjacent step-free seats are available.`,
        suggestion: "Try fewer seats or check the other show time.",
      };
    }
  }

  // Step 2b: maxTotal budget
  if (req.maxTotal !== undefined && req.maxTotal !== null) {
    const underBudget = filtered.filter((g) => g.totalPrice <= req.maxTotal!);
    if (underBudget.length === 0) {
      const cheapest = filtered.reduce((best, g) =>
        g.totalPrice < best.totalPrice ? g : best
      );
      const label = seatCount === 1 ? "seat" : seatCount === 2 ? "pair" : `group of ${seatCount}`;
      return {
        options: [],
        reason: `No ${seatCount === 1 ? "seat" : `${seatCount} seats`} under Rs ${req.maxTotal}.`,
        suggestion: `The cheapest ${label} is Rs ${cheapest.totalPrice}.`,
      };
    }
    filtered = underBudget;
  }

  // Step 4: in Best match only, leave out groups whose avg base < 50 unless nothing else fits
  if (mode === "match") {
    const good = filtered.filter((g) => g.avgBase >= 50);
    if (good.length > 0) {
      filtered = good;
    }
  }

  // Step 5: sort by active mode
  filtered.sort((a, b) => {
    let diff = 0;
    switch (mode) {
      case "match":
        diff = cmpDesc(a.avgRating, b.avgRating);
        break;
      case "view":
        diff = cmpDesc(a.avgView, b.avgView);
        break;
      case "sound":
        diff = cmpDesc(a.avgAcoustic, b.avgAcoustic);
        break;
      case "closest":
        diff = cmpAsc(a.avgZ, b.avgZ) || cmpAsc(a.avgAbsX, b.avgAbsX);
        break;
      case "cheapest":
        diff = cmpAsc(a.totalPrice, b.totalPrice) || cmpDesc(a.avgRating, b.avgRating);
        break;
      case "exit":
        diff = cmpAsc(a.avgExit, b.avgExit) || cmpDesc(a.avgRating, b.avgRating);
        break;
    }
    return diff !== 0 ? diff : tieBreak(a, b);
  });

  return {
    options: filtered,
    reason: null,
    suggestion: null,
  };
}

export function describeSeatText(
  ev: SeatEvaluation
): string {
  const { seat, metrics, displayRating, feedbackCount, price, brokenWarning } = ev;
  const ratingText =
    feedbackCount > 0
      ? `Rated ${displayRating.toFixed(1)} out of 5, from ${feedbackCount} visitor${feedbackCount === 1 ? "" : "s"}.`
      : `Rated ${displayRating.toFixed(1)} out of 5, estimated.`;

  const anglePhrase =
    Math.abs(seat.x) <= 2.5
      ? "Screen straight ahead"
      : seat.x < 0
      ? "Screen slightly to your right"
      : "Screen slightly to your left";

  const viewPhrase = metrics.blockedByPillar
    ? "partly blocked by a pillar"
    : ev.visible < 95
    ? "partially obstructed view"
    : "clear view";

  const stepPhrase =
    seat.steps === 0
      ? "Step-free from the nearest entrance."
      : `${seat.steps} steps from the nearest entrance.`;

  const aislePhrase =
    seat.seatsToPass === 0
      ? "Right on the aisle."
      : `${seat.seatsToPass} seat${seat.seatsToPass === 1 ? "" : "s"} to pass from the aisle.`;

  const brokenPhrase = brokenWarning ? " Warning: visitors reported a broken seat." : "";

  return `Seat ${seat.id}. ${ratingText} ${anglePhrase}, ${viewPhrase}. ${stepPhrase} ${aislePhrase} ${price} rupees.${brokenPhrase}`;
}

export type CaptionAssessment =
  | "Excellent"
  | "Good"
  | "Limited"
  | "Potential Obstruction";

export interface CaptionVisibilityEvaluation {
  seatId: string;
  assessment: CaptionAssessment;
  explanation: string;
  angleDeg: number;
  upDeg: number;
  distanceM: number;
  visiblePercent: number;
}

export function evaluateCaptionVisibility(
  seatId: string,
  feedbackMap: FeedbackMap = {}
): CaptionVisibilityEvaluation {
  const ev = evaluateSeat(seatId, {}, feedbackMap);
  const { seat, metrics, visible } = ev;
  const angleDeg = Math.round(metrics.side);
  const upDeg = Math.round(metrics.up);
  const distanceM = Math.round(Math.hypot(seat.x, seat.z) * 10) / 10;
  const visiblePercent = Math.round(visible);

  if (metrics.blockedByPillar || visible < 85) {
    return {
      seatId,
      assessment: "Potential Obstruction",
      explanation: metrics.blockedByPillar
        ? `Estimated from hall geometry: the front pillar partially blocks the lower screen edge (${visiblePercent}% visible), which can obscure captions.`
        : `Estimated from hall geometry: seated visitors ahead partially obstruct the screen (${visiblePercent}% visible), which may obscure lower captions.`,
      angleDeg,
      upDeg,
      distanceM,
      visiblePercent,
    };
  }

  if (seat.rowIndex <= 1 || upDeg >= 18 || angleDeg >= 30) {
    return {
      seatId,
      assessment: "Limited",
      explanation:
        seat.rowIndex <= 1 || upDeg >= 18
          ? `Estimated from hall geometry: Row ${seat.row} is very close (${distanceM} m, ${upDeg}° upward tilt), requiring frequent eye movement between captions and action.`
          : `Estimated from hall geometry: steep ${angleDeg}° side angle from the screen centre makes wide caption lines harder to scan.`,
      angleDeg,
      upDeg,
      distanceM,
      visiblePercent,
    };
  }

  if (angleDeg <= 12 && upDeg <= 12 && seat.rowIndex >= 4 && seat.rowIndex <= 8) {
    return {
      seatId,
      assessment: "Excellent",
      explanation: `Estimated from hall geometry: centred sightline (${angleDeg}° side angle, ${distanceM} m away) with 100% clear view of the lower caption bar.`,
      angleDeg,
      upDeg,
      distanceM,
      visiblePercent,
    };
  }

  return {
    seatId,
    assessment: "Good",
    explanation: `Estimated from hall geometry: clear unobstructed view (${angleDeg}° side angle, ${distanceM} m away) with comfortable caption readability.`,
    angleDeg,
    upDeg,
    distanceM,
    visiblePercent,
  };
}
