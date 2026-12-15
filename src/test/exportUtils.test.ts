import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/exportUtils";

describe("csvCell", () => {
  it("stops a member name that starts with a formula character from running as a formula", () => {
    for (const name of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)"]) {
      const cell = csvCell(name);
      expect(cell.startsWith("\"'")).toBe(true);
    }
  });

  it("leaves ordinary names unchanged and escapes quotes", () => {
    expect(csvCell("Bala Murugan")).toBe("Bala Murugan");
    expect(csvCell('He said "hi", ok')).toBe('"He said ""hi"", ok"');
  });
});
