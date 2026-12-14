import { describe, expect, it } from "vitest";
import { findMatchingEpinPackage } from "@/lib/epinPackage";

const basic = { id: "basic", name: "BASIC", total_pv: 0, total_dp: 100, invoice_amount: 0 };
const f27 = { id: "f27", name: "NEWLIFE F27 PACKAGE", total_pv: 100, total_dp: 0, invoice_amount: 5000 };
const alternate = { id: "alternate", name: "Alternate", total_pv: 100, total_dp: 5000, invoice_amount: 5000 };

describe("Service Entry E-PIN package matching", () => {
  it("assigns the active package with the E-PIN PV without changing its pricing", () => {
    const result = findMatchingEpinPackage([basic, f27], 100, null);
    expect(result).toBe(f27);
    expect(result?.invoice_amount).toBe(5000);
    expect(result?.total_dp).toBe(0);
  });

  it("supports a zero-PV E-PIN and package", () => {
    expect(findMatchingEpinPackage([basic, f27], 0, basic)).toBe(basic);
  });

  it("keeps the E-PIN-linked package when its PV matches another same-PV package", () => {
    expect(findMatchingEpinPackage([f27, alternate], 100, alternate)).toBe(alternate);
  });

  it("finds another active PV match when the preferred package PV differs", () => {
    expect(findMatchingEpinPackage([basic, f27], 100, basic)).toBe(f27);
  });

  it("does not substitute a package with a different or unknown PV", () => {
    expect(findMatchingEpinPackage([basic, f27], 150, null)).toBeNull();
    expect(findMatchingEpinPackage([basic, f27], null, null)).toBeNull();
  });
});
