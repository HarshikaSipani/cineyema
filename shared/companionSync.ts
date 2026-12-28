import {
  INITIAL_BOOKED_SET,
  SEATS,
  getSeatPrice,
  type NeedKey,
  type SeatDef,
} from "./hall.ts";
import {
  evaluateSeat,
  roundHalfUp1,
  type FeedbackMap,
} from "./rating.ts";

export interface CompanionMember {
  id: string;
  name: string;
  wheelchair: boolean;
  stepFree: boolean;
  needs: NeedKey[];
}

export interface CompanionSeatAssignment {
  memberId: string;
  memberName: string;
  seatId: string;
  seat: SeatDef;
  role: "wheelchair" | "companion";
  individualRating: number;
  price: number;
}

export interface CompanionArrangement {
  assignments: CompanionSeatAssignment[];
  seatIds: string[];
  row: string;
  block: string;
  totalPrice: number;
  compatibilityScore: number; // 1.0 - 5.0
  summary: string;
}

export interface CompanionSyncResult {
  arrangements: CompanionArrangement[];
  reason: string | null;
  suggestion: string | null;
}

function permute<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const p of permute(rest)) {
      out.push([arr[i], ...p]);
    }
  }
  return out;
}

/**
 * Deterministic CompanionSync recommendation algorithm.
 * Finds adjacent seat arrangements in one row & block that satisfy EVERY member's
 * mandatory accessibility constraints (wheelchair space, step-free) and maximizes
 * combined compatibility across individual preferences.
 */
export function findCompanionArrangements(params: {
  members: readonly CompanionMember[];
  unavailableIds?: ReadonlySet<string>;
  feedbackMap?: FeedbackMap;
}): CompanionSyncResult {
  const members = params.members.slice(0, 4);
  if (members.length === 0) {
    return {
      arrangements: [],
      reason: "Add at least one group member to run CompanionSync.",
      suggestion: null,
    };
  }

  const unavailable = params.unavailableIds ?? INITIAL_BOOKED_SET;
  const feedbackMap = params.feedbackMap ?? {};
  const groupSize = members.length;

  const wheelchairMembers = members.filter((m) => m.wheelchair);
  if (wheelchairMembers.length > 1) {
    return {
      arrangements: [],
      reason:
        "This auditorium has wheelchair spaces at J4 (left block) and J11 (right block), so two wheelchair spaces cannot be adjacent in the same block.",
      suggestion:
        "Split into two separate bookings (one around J4 and one around J11) so each wheelchair user has an adjacent companion seat.",
    };
  }

  const anyWheelchair = wheelchairMembers.length > 0;
  const anyStepFree = members.some((m) => m.stepFree || m.wheelchair);
  const anyFewerSteps = members.some((m) => m.needs.includes("fewerSteps"));

  // Group available, non-broken seats by (rowIndex, block)
  const byRowBlock = new Map<string, SeatDef[]>();
  for (const s of SEATS) {
    if (unavailable.has(s.id)) continue;
    if (s.isWheelchair && !anyWheelchair) continue;
    const ev = evaluateSeat(s.id, {}, feedbackMap);
    if (ev.brokenWarning) continue;

    const key = `${s.rowIndex}:${s.block}`;
    let list = byRowBlock.get(key);
    if (!list) {
      list = [];
      byRowBlock.set(key, list);
    }
    list.push(s);
  }

  const memberPerms = permute([...members]);
  const arrangements: CompanionArrangement[] = [];

  for (const seats of byRowBlock.values()) {
    seats.sort((a, b) => a.number - b.number);
    for (let start = 0; start <= seats.length - groupSize; start++) {
      const slice = seats.slice(start, start + groupSize);

      // Must be strictly consecutive seat numbers (no pillar or booked gap)
      let consecutive = true;
      for (let k = 1; k < slice.length; k++) {
        if (slice[k].number !== slice[k - 1].number + 1) {
          consecutive = false;
          break;
        }
      }
      if (!consecutive) continue;

      // Mandatory hard constraints on the row/group
      if (anyStepFree && !slice.every((s) => s.steps === 0)) continue;
      const wcInSlice = slice.filter((s) => s.isWheelchair).length;
      if (anyWheelchair && wcInSlice !== 1) continue;
      if (!anyWheelchair && wcInSlice > 0) continue;

      // Find the best deterministic assignment of members -> seats in this slice
      let bestAssignment: CompanionSeatAssignment[] | null = null;
      let bestScore = -1;

      for (const perm of memberPerms) {
        let valid = true;
        let sumScore = 0;
        const current: CompanionSeatAssignment[] = [];

        for (let idx = 0; idx < groupSize; idx++) {
          const m = perm[idx];
          const seat = slice[idx];

          // Hard per-member wheelchair & step-free checks
          if (m.wheelchair && !seat.isWheelchair) {
            valid = false;
            break;
          }
          if (!m.wheelchair && seat.isWheelchair) {
            valid = false;
            break;
          }
          if ((m.stepFree || m.wheelchair) && seat.steps !== 0) {
            valid = false;
            break;
          }

          const ev = evaluateSeat(
            seat.id,
            {
              needs: m.needs,
              stepFree: m.stepFree || anyStepFree,
              wheelchair: m.wheelchair || anyWheelchair,
            },
            feedbackMap
          );
          const price = getSeatPrice(seat, {
            stepFree: anyStepFree,
            wheelchair: anyWheelchair,
            needs: anyFewerSteps ? ["fewerSteps"] : m.needs,
          });

          sumScore += ev.rating;
          current.push({
            memberId: m.id,
            memberName: m.name,
            seatId: seat.id,
            seat,
            role: m.wheelchair ? "wheelchair" : "companion",
            individualRating: ev.displayRating,
            price,
          });
        }

        if (valid) {
          const avg = sumScore / groupSize;
          if (avg > bestScore + 1e-9) {
            bestScore = avg;
            bestAssignment = current;
          }
        }
      }

      if (!bestAssignment) continue;

      const totalPrice = bestAssignment.reduce((acc, a) => acc + a.price, 0);
      const summary = bestAssignment
        .map(
          (a) =>
            `${a.memberName}: ${a.seatId}${
              a.role === "wheelchair" ? " (Wheelchair)" : ""
            }`
        )
        .join(" • ");

      arrangements.push({
        assignments: bestAssignment,
        seatIds: slice.map((s) => s.id),
        row: slice[0].row,
        block: slice[0].block,
        totalPrice,
        compatibilityScore: roundHalfUp1(bestScore),
        summary,
      });
    }
  }

  if (arrangements.length === 0) {
    const reason = anyWheelchair
      ? `No ${groupSize}-seat adjacent arrangement with a wheelchair space is currently available.`
      : anyStepFree
      ? `No ${groupSize} adjacent step-free seats are currently available in one block.`
      : `No ${groupSize} adjacent available seats fit this group right now.`;
    const suggestion = anyWheelchair
      ? "Wheelchair spaces are J4 (Row J left block) and J11 (Row J right block). Try a smaller group or check the other show time."
      : "Try reducing group size or checking the other show time.";
    return { arrangements: [], reason, suggestion };
  }

  // Deterministic sort: highest compatibility score, then rear row first, then lower seat number
  arrangements.sort((a, b) => {
    if (Math.abs(b.compatibilityScore - a.compatibilityScore) > 1e-9) {
      return b.compatibilityScore - a.compatibilityScore;
    }
    const rowDiff = b.assignments[0].seat.rowIndex - a.assignments[0].seat.rowIndex;
    if (rowDiff !== 0) return rowDiff;
    return a.assignments[0].seat.number - b.assignments[0].seat.number;
  });

  return {
    arrangements: arrangements.slice(0, 5),
    reason: null,
    suggestion: null,
  };
}
