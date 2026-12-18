export const MAX_MEMBER_TRANSFER = 100;

export function transferQuantityError(value: string, mode: "center" | "member", available: number): string | null {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 1) return "Enter valid count";
  if (mode === "member" && count > MAX_MEMBER_TRANSFER) return "Transfer up to 100 E-PINs per member at a time";
  if (count > available) return `Only ${available} available`;
  return null;
}