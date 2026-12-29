// Shared period helpers for admin financial reports.
// All boundaries are computed in the browser's local timezone and sent as ISO
// instants, so every report page uses identical windows (single source of truth).

import { businessWeekBounds } from "./weeklyVoucher";

export type PeriodKey =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "custom";

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "this_week", label: "This Week" },
  { key: "last_week", label: "Last Week" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "custom", label: "Custom Range" },
];

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** Start of the business week (Sunday-Saturday from 3 Jan 2027; see weekRangeOf). */
export const startOfWeek = (d: Date) => businessWeekBounds(d).start;

export type Range = { start: Date; end: Date; label: string };

export const resolvePeriod = (
  key: PeriodKey,
  fromStr?: string,
  toStr?: string,
): Range => {
  const now = new Date();
  const today = startOfDay(now);

  switch (key) {
    case "today":
      return { start: today, end: addDays(today, 1), label: "Today" };
    case "yesterday":
      return { start: addDays(today, -1), end: today, label: "Yesterday" };
    case "last_week": {
      const w = businessWeekBounds(now, -1);
      return { start: w.start, end: w.end, label: "Last Week" };
    }
    case "this_month": {
      const s = new Date(today.getFullYear(), today.getMonth(), 1);
      return {
        start: s,
        end: new Date(today.getFullYear(), today.getMonth() + 1, 1),
        label: "This Month",
      };
    }
    case "last_month": {
      const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      return {
        start: s,
        end: new Date(today.getFullYear(), today.getMonth(), 1),
        label: "Last Month",
      };
    }
    case "custom": {
      const s = fromStr ? startOfDay(new Date(fromStr)) : startOfWeek(now);
      const e = toStr ? addDays(startOfDay(new Date(toStr)), 1) : addDays(today, 1);
      return { start: s, end: e, label: "Custom Range" };
    }
    case "this_week":
    default: {
      const w = businessWeekBounds(now);
      return { start: w.start, end: w.end, label: "This Week" };
    }
  }
};

export const fmtDateInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const rangeLabel = (r: Range) =>
  `${r.start.toLocaleDateString()} → ${new Date(r.end.getTime() - 1).toLocaleDateString()}`;

export const inr = (n: any) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const num = (n: any) => Number(n || 0);
