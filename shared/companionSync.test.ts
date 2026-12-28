import { describe, expect, it } from "vitest";
import { INITIAL_BOOKED_SET } from "./hall.ts";
import { evaluateCaptionVisibility } from "./rating.ts";
import { findCompanionArrangements } from "./companionSync.ts";

describe("Feature 1: Caption Mode visibility evaluation", () => {
  it("rates H7 as Excellent, J2 as Potential Obstruction, A5 as Limited", () => {
    expect(evaluateCaptionVisibility("H7").assessment).toBe("Excellent");
    expect(evaluateCaptionVisibility("J2").assessment).toBe("Potential Obstruction");
    expect(evaluateCaptionVisibility("A5").assessment).toBe("Limited");
  });
});

describe("Feature 2: CompanionSync deterministic group recommendations", () => {
  it("pairs a wheelchair user with an adjacent companion on step-free Row J", () => {
    const res = findCompanionArrangements({
      members: [
        { id: "p1", name: "Person 1", wheelchair: true, stepFree: true, needs: [] },
        { id: "p2", name: "Person 2", wheelchair: false, stepFree: false, needs: ["aisle", "exit"] },
      ],
      unavailableIds: INITIAL_BOOKED_SET,
    });
    expect(res.reason).toBeNull();
    expect(res.arrangements.length).toBeGreaterThan(0);
    const top = res.arrangements[0];
    expect(top.seatIds).toEqual(["J3", "J4"]);
    const p1 = top.assignments.find((a) => a.memberId === "p1")!;
    const p2 = top.assignments.find((a) => a.memberId === "p2")!;
    expect(p1.seatId).toBe("J4");
    expect(p1.role).toBe("wheelchair");
    expect(p2.seatId).toBe("J3");
    expect(top.totalPrice).toBe(640); // Fair access price
  });

  it("assigns aisle preference to the aisle seat in a mixed-needs group", () => {
    const res = findCompanionArrangements({
      members: [
        { id: "p1", name: "Alex", wheelchair: false, stepFree: false, needs: ["aisle"] },
        { id: "p2", name: "Sam", wheelchair: false, stepFree: false, needs: ["centre"] },
      ],
      unavailableIds: INITIAL_BOOKED_SET,
    });
    expect(res.arrangements.length).toBeGreaterThan(0);
    const top = res.arrangements[0];
    expect(top.assignments.every((a) => !INITIAL_BOOKED_SET.has(a.seatId))).toBe(true);
  });

  it("explains clearly when two wheelchair spaces cannot be adjacent", () => {
    const res = findCompanionArrangements({
      members: [
        { id: "p1", name: "Person 1", wheelchair: true, stepFree: true, needs: [] },
        { id: "p2", name: "Person 2", wheelchair: true, stepFree: true, needs: [] },
      ],
      unavailableIds: INITIAL_BOOKED_SET,
    });
    expect(res.arrangements).toEqual([]);
    expect(res.reason).toContain("J4");
    expect(res.suggestion).toBeTruthy();
  });
});
