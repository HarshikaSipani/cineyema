import { describe, expect, it } from "vitest";
import { INITIAL_BOOKED_SET, SEATS, type NeedKey, type RankingMode } from "./hall.ts";
import {
  emptyFeedbackTotals,
  evaluateSeat,
  rankSeats,
  type FeedbackMap,
} from "./rating.ts";

describe("Section 14: Hall geometry", () => {
  it("has 138 seats (140 minus D2 and D13 pillars)", () => {
    expect(SEATS.length).toBe(138);
    expect(SEATS.find((s) => s.id === "D2")).toBeUndefined();
    expect(SEATS.find((s) => s.id === "D13")).toBeUndefined();
  });

  it("J2 is partly blocked by pillar, H7 is fully clear", () => {
    const j2 = evaluateSeat("J2");
    const h7 = evaluateSeat("H7");
    expect(j2.metrics.blockedByPillar).toBe(true);
    expect(j2.visible).toBeLessThan(100);
    expect(h7.metrics.blockedByPillar).toBe(false);
    expect(h7.visible).toBe(100);
  });
});

describe("Section 14: Seat values, no visitor feedback", () => {
  const cases: Array<{
    seat: string;
    viewOnly: number;
    centre: number;
    cold: number;
    aisleExit: number;
  }> = [
    { seat: "H7", viewOnly: 4.8, centre: 4.7, cold: 2.2, aisleExit: 1.8 },
    { seat: "J5", viewOnly: 4.2, centre: 3.6, cold: 3.0, aisleExit: 4.9 },
    { seat: "J2", viewOnly: 3.2, centre: 1.3, cold: 4.2, aisleExit: 2.0 },
    { seat: "A5", viewOnly: 1.5, centre: 2.9, cold: 3.1, aisleExit: 4.5 },
    { seat: "F7", viewOnly: 4.6, centre: 4.7, cold: 2.6, aisleExit: 1.3 },
  ];

  for (const c of cases) {
    it(`matches all columns for ${c.seat}`, () => {
      expect(evaluateSeat(c.seat).displayRating).toBe(c.viewOnly);
      expect(evaluateSeat(c.seat, { needs: ["centre"] }).displayRating).toBe(c.centre);
      expect(evaluateSeat(c.seat, { needs: ["cold"] }).displayRating).toBe(c.cold);
      expect(evaluateSeat(c.seat, { needs: ["aisle", "exit"] }).displayRating).toBe(c.aisleExit);
    });
  }
});

describe("Section 14: Best option ranking", () => {
  const cases: Array<{
    name: string;
    mode?: RankingMode;
    needs?: NeedKey[];
    stepFree?: boolean;
    wheelchair?: boolean;
    maxTotal?: number;
    expectedSeats: string[];
    expectedTotal: number;
    expectedRating: number;
  }> = [
    {
      name: "2 seats, Best match",
      mode: "match",
      expectedSeats: ["H7", "H8"],
      expectedTotal: 640,
      expectedRating: 4.8,
    },
    {
      name: "2 seats, Best View",
      mode: "view",
      expectedSeats: ["H7", "H8"],
      expectedTotal: 640,
      expectedRating: 4.8,
    },
    {
      name: "2 seats, Best Sound",
      mode: "sound",
      expectedSeats: ["F7", "F8"],
      expectedTotal: 500,
      expectedRating: 4.6,
    },
    {
      name: "2 seats, Closest",
      mode: "closest",
      expectedSeats: ["A8", "A9"],
      expectedTotal: 360,
      expectedRating: 2.0,
    },
    {
      name: "2 seats, Cheapest",
      mode: "cheapest",
      expectedSeats: ["C7", "C8"],
      expectedTotal: 360,
      expectedRating: 3.7,
    },
    {
      name: "2 seats, Near Exit",
      mode: "exit",
      expectedSeats: ["J5", "J6"],
      expectedTotal: 800,
      expectedRating: 4.3,
    },
    {
      name: "2 seats, exit need, total under Rs 700",
      mode: "match",
      needs: ["exit"],
      maxTotal: 700,
      expectedSeats: ["H5", "H6"],
      expectedTotal: 640,
      expectedRating: 3.9,
    },
    {
      name: "2 seats, centre, total under Rs 700",
      mode: "match",
      needs: ["centre"],
      maxTotal: 700,
      expectedSeats: ["H7", "H8"],
      expectedTotal: 640,
      expectedRating: 4.7,
    },
    {
      name: "2 seats, step-free",
      mode: "match",
      stepFree: true,
      expectedSeats: ["J7", "J8"],
      expectedTotal: 640,
      expectedRating: 4.5,
    },
    {
      name: "2 seats, step-free, cold",
      mode: "match",
      stepFree: true,
      needs: ["cold"],
      expectedSeats: ["J1", "J2"],
      expectedTotal: 640,
      expectedRating: 4.4,
    },
    {
      name: "2 seats, wheelchair",
      mode: "match",
      wheelchair: true,
      expectedSeats: ["J3", "J4"],
      expectedTotal: 640,
      expectedRating: 3.8,
    },
    {
      name: "2 seats, exit and loud (baby)",
      mode: "match",
      needs: ["exit", "loud"],
      expectedSeats: ["J5", "J6"],
      expectedTotal: 800,
      expectedRating: 3.8,
    },
    {
      name: "2 seats, aisle, exit, fewerSteps (blind)",
      mode: "match",
      needs: ["aisle", "exit", "fewerSteps"],
      expectedSeats: ["J5", "J6"],
      expectedTotal: 640,
      expectedRating: 4.4,
    },
  ];

  for (const c of cases) {
    it(c.name, () => {
      const res = rankSeats({
        seatCount: 2,
        mode: c.mode,
        needs: c.needs,
        stepFree: c.stepFree,
        wheelchair: c.wheelchair,
        maxTotal: c.maxTotal,
        unavailableIds: INITIAL_BOOKED_SET,
      });
      expect(res.options.length).toBeGreaterThan(0);
      const first = res.options[0];
      expect(first.seatIds).toEqual(c.expectedSeats);
      expect(first.totalPrice).toBe(c.expectedTotal);
      expect(first.displayRating).toBe(c.expectedRating);
    });
  }

  it("2 seats, budget Rs 300 returns no result with reason and suggestion", () => {
    const res = rankSeats({
      seatCount: 2,
      maxTotal: 300,
      unavailableIds: INITIAL_BOOKED_SET,
    });
    expect(res.options).toEqual([]);
    expect(res.reason).toContain("300");
    expect(res.suggestion).toContain("360");
  });
});

describe("Section 14: Feedback on H7", () => {
  it("matches none, one 1-star, four 1-star, ten averaging 3.5", () => {
    expect(evaluateSeat("H7").displayRating).toBe(4.8);

    const fb1: FeedbackMap = {
      H7: { ...emptyFeedbackTotals(), count: 1, sumStars: 1 },
    };
    expect(evaluateSeat("H7", {}, fb1).displayRating).toBe(4.2);

    const fb4: FeedbackMap = {
      H7: { ...emptyFeedbackTotals(), count: 4, sumStars: 4 },
    };
    expect(evaluateSeat("H7", {}, fb4).displayRating).toBe(3.1);

    const fb10: FeedbackMap = {
      H7: { ...emptyFeedbackTotals(), count: 10, sumStars: 35 },
    };
    expect(evaluateSeat("H7", {}, fb10).displayRating).toBe(3.9);
  });
});
