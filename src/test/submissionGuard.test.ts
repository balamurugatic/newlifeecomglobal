import { describe, expect, it } from "vitest";
import { finishSubmission, tryStartSubmission } from "@/lib/submissionGuard";

describe("submission guard", () => {
  it("blocks a second submission until the first request finishes", () => {
    const state = { current: false };

    expect(tryStartSubmission(state)).toBe(true);
    expect(tryStartSubmission(state)).toBe(false);

    finishSubmission(state);
    expect(tryStartSubmission(state)).toBe(true);
  });
});
