import { describe, expect, it } from "vitest";
import { nextPairNumbers } from "@/lib/pairMatching";

describe("pair record numbering", () => {
  it("continues after stored records when the counter was reset to zero", () => {
    // NL596363161126 on 24 Dec 2026: counter 0, records #1 and #2 already stored.
    expect(nextPairNumbers(0, 2, 1)).toEqual([3]);
  });

  it("numbers a member's very first pair as 1", () => {
    expect(nextPairNumbers(0, 0, 1)).toEqual([1]);
  });

  it("never reuses a stored number when several pairs are created at once", () => {
    expect(nextPairNumbers(1, 5, 3)).toEqual([6, 7, 8]);
    expect(nextPairNumbers(4, 4, 2)).toEqual([5, 6]);
  });
});
