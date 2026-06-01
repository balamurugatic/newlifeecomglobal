import { useEffect } from "react";

const KEY = "newlife_affiliate_ref";

type Stored = { code: string; ts: number; days: number };

const DEFAULT_DAYS = 30;

/** Captures ?aff=<member_code> from URL into localStorage with TTL. Call on any public page. */
export function useAffiliateCapture() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("aff");
      if (code && /^[A-Za-z0-9_-]{2,32}$/.test(code)) {
        const payload: Stored = { code, ts: Date.now(), days: DEFAULT_DAYS };
        localStorage.setItem(KEY, JSON.stringify(payload));
      }
    } catch {}
  }, []);
}

/** Returns current valid affiliate ref code, or null. */
export function getAffiliateRef(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Stored;
    const ageDays = (Date.now() - p.ts) / 86400000;
    if (ageDays > (p.days || DEFAULT_DAYS)) {
      localStorage.removeItem(KEY);
      return null;
    }
    return p.code || null;
  } catch {
    return null;
  }
}

export function clearAffiliateRef() {
  try { localStorage.removeItem(KEY); } catch {}
}
