import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  PeriodKey,
  fmtDateInput,
  resolvePeriod,
  startOfWeek,
} from "@/lib/reportPeriod";

/**
 * Period state + server-side report loader.
 * All totals are computed by the database RPC — never on the client.
 */
export const useReportPeriod = (rpcName: string) => {
  const now = new Date();
  const [period, setPeriod] = useState<PeriodKey>("this_week");
  const [from, setFrom] = useState(fmtDateInput(startOfWeek(now)));
  const [to, setTo] = useState(fmtDateInput(now));
  const [data, setData] = useState<{ summary: any; rows: any[] }>({ summary: {}, rows: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(() => resolvePeriod(period, from, to), [period, from, to]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: res, error: err } = await (supabase as any).rpc(rpcName, {
      p_start: range.start.toISOString(),
      p_end: range.end.toISOString(),
    });
    if (err) {
      setError(err.message);
      setData({ summary: {}, rows: [] });
    } else {
      setData({ summary: res?.summary ?? {}, rows: res?.rows ?? [] });
    }
    setLoading(false);
  }, [rpcName, range.start, range.end]);

  useEffect(() => { load(); }, [load]);

  return {
    period, setPeriod, from, setFrom, to, setTo, range,
    summary: data.summary, rows: data.rows, loading, error, reload: load,
  };
};
