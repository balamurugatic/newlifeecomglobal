import { describe, expect, it } from "vitest";
import { transferQuantityError } from "@/lib/epinTransferQuantity";

describe("member E-PIN transfer quantity", () => {
  it.each([1, 10, 20, 100])("allows %i E-PINs for a member when available", (count) => {
    expect(transferQuantityError(String(count), "member", 100)).toBeNull();
  });
  it("rejects more than 100 for a member", () => {
    expect(transferQuantityError("101", "member", 200)).toBe("Transfer up to 100 E-PINs per member at a time");
  });
  it.each(["", "0", "-1", "1.5", "abc"])("rejects invalid quantity %s", (value) => {
    expect(transferQuantityError(value, "member", 100)).toBe("Enter valid count");
  });
  it("still requires sufficient available E-PINs", () => {
    expect(transferQuantityError("20", "member", 10)).toBe("Only 10 available");
  });
  it("does not add the member cap to service centers", () => {
    expect(transferQuantityError("101", "center", 200)).toBeNull();
  });
});