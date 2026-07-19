
-- =========================================================
-- PHASE 1: Pure PV-based pair matching engine
-- =========================================================

-- 1. PV columns on mlm_members (idempotent)
ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS self_pv                numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_left_pv          numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_right_pv         numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_left_pv             numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_right_pv            numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS matched_pv_total       numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lifetime_pv            numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS today_pv               numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS week_pv                numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS month_pv               numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_pv_date           date,
  ADD COLUMN IF NOT EXISTS last_pv_week           text,
  ADD COLUMN IF NOT EXISTS last_pv_month          text;

-- 2. Binary PV history log
CREATE TABLE IF NOT EXISTS public.binary_pv_history (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL,          -- ancestor whose leg totals moved
  member_id         uuid NOT NULL,          -- ancestor mlm_members.id
  source_user_id    uuid,                   -- buyer / joiner
  source_member_id  uuid,
  package           text,
  pv_added          numeric NOT NULL,
  side              text NOT NULL CHECK (side IN ('left','right','self')),
  left_before       numeric NOT NULL DEFAULT 0,
  right_before      numeric NOT NULL DEFAULT 0,
  left_after        numeric NOT NULL DEFAULT 0,
  right_after       numeric NOT NULL DEFAULT 0,
  matched_pv        numeric NOT NULL DEFAULT 0,
  pairs             integer NOT NULL DEFAULT 0,
  cf_left_after     numeric NOT NULL DEFAULT 0,
  cf_right_after    numeric NOT NULL DEFAULT 0,
  event_type        text NOT NULL DEFAULT 'pv_credit',
  note              text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.binary_pv_history TO authenticated;
GRANT ALL    ON public.binary_pv_history TO service_role;

ALTER TABLE public.binary_pv_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users read own pv history"   ON public.binary_pv_history;
DROP POLICY IF EXISTS "admins read all pv history"  ON public.binary_pv_history;

CREATE POLICY "users read own pv history" ON public.binary_pv_history
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "admins read all pv history" ON public.binary_pv_history
  FOR SELECT TO authenticated USING (has_role(auth.uid(),'admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_pv_history_user_date ON public.binary_pv_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pv_history_source    ON public.binary_pv_history(source_user_id);

-- 3. Pair PV size setting (admin-configurable)
INSERT INTO public.mlm_settings(setting_key, setting_value, description)
VALUES ('pair_pv_size','30','PV required on both sides to form 1 pair')
ON CONFLICT (setting_key) DO NOTHING;

-- 4. Helper: current settings
CREATE OR REPLACE FUNCTION public.get_pair_pv_size()
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(NULLIF(setting_value,'')::numeric, 30)
    FROM mlm_settings WHERE setting_key='pair_pv_size' LIMIT 1
$$;

-- 5. Pure-PV pair matching for a single ancestor
CREATE OR REPLACE FUNCTION public.process_pv_matching(p_member_id uuid, p_source_user_id uuid DEFAULT NULL, p_source_member_id uuid DEFAULT NULL, p_package text DEFAULT NULL, p_pv_added numeric DEFAULT 0, p_side text DEFAULT 'self')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m mlm_members%ROWTYPE;
  s mlm_commission_settings%ROWTYPE;
  slab mlm_pair_matching_slabs%ROWTYPE;
  pair_pv numeric;
  left_pv numeric; right_pv numeric;
  matched numeric; pairs integer;
  per_pair numeric; gross numeric; ac numeric; td numeric; net numeric;
  cap numeric; used numeric; room numeric;
  today date := CURRENT_DATE;
  wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  left_before numeric; right_before numeric;
BEGIN
  SELECT * INTO m FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND OR m.status <> 'active' THEN
    RETURN jsonb_build_object('skipped','inactive');
  END IF;

  left_before  := m.total_left_pv;
  right_before := m.total_right_pv;
  left_pv  := m.total_left_pv  + m.cf_left_pv;
  right_pv := m.total_right_pv + m.cf_right_pv;

  pair_pv := get_pair_pv_size();
  IF pair_pv IS NULL OR pair_pv <= 0 THEN pair_pv := 30; END IF;

  matched := LEAST(left_pv, right_pv);
  pairs   := FLOOR(matched / pair_pv)::int;

  IF pairs <= 0 THEN
    -- still log the PV credit even if no pair formed
    IF p_pv_added > 0 THEN
      INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
        pv_added, side, left_before, right_before, left_after, right_after,
        matched_pv, pairs, cf_left_after, cf_right_after, event_type)
      VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
        p_pv_added, p_side, left_before, right_before, m.total_left_pv, m.total_right_pv,
        0, 0, m.cf_left_pv, m.cf_right_pv, 'pv_credit');
    END IF;
    RETURN jsonb_build_object('pairs',0,'left_pv',left_pv,'right_pv',right_pv);
  END IF;

  -- commission slab (existing rules)
  SELECT * INTO s FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;
  SELECT * INTO slab FROM mlm_pair_matching_slabs
    WHERE active = true AND matching_pv <= pair_pv
    ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;
  per_pair := COALESCE(slab.pair_income, 0);
  gross := pairs * per_pair;

  -- capping
  IF s.binary_capping_type = 'daily' THEN
    cap := COALESCE(s.daily_cap_amount, 0);
    used := CASE WHEN m.last_income_date = today THEN COALESCE(m.daily_income,0) ELSE 0 END;
  ELSIF s.binary_capping_type = 'weekly' THEN
    cap := COALESCE(s.weekly_cap_amount, 0);
    used := CASE WHEN m.last_income_week = wk THEN COALESCE(m.weekly_income,0) ELSE 0 END;
  ELSE
    cap := COALESCE(s.monthly_cap_amount, 0); used := 0;
  END IF;
  IF cap > 0 THEN
    room := GREATEST(cap - used, 0);
    IF gross > room THEN
      gross := room;
      IF per_pair > 0 THEN pairs := FLOOR(gross / per_pair)::int; gross := pairs * per_pair; END IF;
    END IF;
  END IF;

  ac := ROUND(gross * COALESCE(s.admin_charge_percent,0) / 100.0, 2);
  td := ROUND(gross * COALESCE(s.tds_percent,0) / 100.0, 2);
  net := gross - ac - td;

  -- consume matched PV from both sides, keep remainder as cf
  UPDATE mlm_members SET
    total_left_pv  = 0,
    total_right_pv = 0,
    cf_left_pv  = left_pv  - (pairs * pair_pv),
    cf_right_pv = right_pv - (pairs * pair_pv),
    matched_pv_total = matched_pv_total + (pairs * pair_pv),
    total_matched_pairs = COALESCE(total_matched_pairs,0) + pairs,
    today_matched_pairs = CASE WHEN last_pair_date = today THEN COALESCE(today_matched_pairs,0) ELSE 0 END + pairs,
    total_pair_commission = COALESCE(total_pair_commission,0) + net,
    today_pair_commission = CASE WHEN last_pair_date = today THEN COALESCE(today_pair_commission,0) ELSE 0 END + net,
    pending_commission = COALESCE(pending_commission,0) + net,
    daily_income = (CASE WHEN last_income_date = today THEN COALESCE(daily_income,0) ELSE 0 END) + gross,
    weekly_income = (CASE WHEN last_income_week = wk THEN COALESCE(weekly_income,0) ELSE 0 END) + gross,
    last_pair_date = today,
    last_income_date = today,
    last_income_week = wk,
    updated_at = now()
  WHERE id = p_member_id;

  -- log
  INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
    pv_added, side, left_before, right_before, left_after, right_after,
    matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
  VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
    p_pv_added, p_side, left_before, right_before, 0, 0,
    pairs * pair_pv, pairs, left_pv - (pairs * pair_pv), right_pv - (pairs * pair_pv),
    'pv_match', pairs || ' pair(s) @ ' || pair_pv || ' PV');

  IF net > 0 THEN
    INSERT INTO mlm_income(user_id, type, amount, description, status)
      VALUES (m.user_id, 'binary_matching', net,
              pairs || ' pair(s) @ ₹' || per_pair || ' (PV ' || pair_pv || ')', 'credited');
    INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE wallets SET balance = balance + net, total_earned = total_earned + net, updated_at = now()
      WHERE user_id = m.user_id;
  END IF;

  RETURN jsonb_build_object('pairs',pairs,'matched_pv',pairs*pair_pv,'gross',gross,'net',net,
    'cf_left',left_pv-(pairs*pair_pv),'cf_right',right_pv-(pairs*pair_pv));
END $$;

-- 6. Credit PV to a source member and walk up the tree
CREATE OR REPLACE FUNCTION public.credit_pv_to_tree(p_source_member_id uuid, p_pv numeric, p_package text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  src mlm_members%ROWTYPE;
  child mlm_members%ROWTYPE;
  cur uuid;
  side text;
  results jsonb := '[]'::jsonb;
  today date := CURRENT_DATE;
  wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  mo text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM');
BEGIN
  IF p_pv IS NULL OR p_pv <= 0 THEN RETURN jsonb_build_object('skipped','no_pv'); END IF;
  SELECT * INTO src FROM mlm_members WHERE id = p_source_member_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','source_not_found'); END IF;

  -- self PV counters
  UPDATE mlm_members SET
    self_pv = self_pv + p_pv,
    lifetime_pv = lifetime_pv + p_pv,
    today_pv = CASE WHEN last_pv_date = today THEN today_pv ELSE 0 END + p_pv,
    week_pv  = CASE WHEN last_pv_week = wk    THEN week_pv  ELSE 0 END + p_pv,
    month_pv = CASE WHEN last_pv_month = mo   THEN month_pv ELSE 0 END + p_pv,
    last_pv_date = today, last_pv_week = wk, last_pv_month = mo,
    updated_at = now()
  WHERE id = p_source_member_id;

  child := src;
  cur := src.placement_parent_id;
  WHILE cur IS NOT NULL LOOP
    side := child.position;
    IF side = 'left' THEN
      UPDATE mlm_members SET total_left_pv = total_left_pv + p_pv, updated_at = now() WHERE id = cur;
    ELSIF side = 'right' THEN
      UPDATE mlm_members SET total_right_pv = total_right_pv + p_pv, updated_at = now() WHERE id = cur;
    END IF;
    results := results || process_pv_matching(cur, src.user_id, src.id, p_package, p_pv, side);
    SELECT * INTO child FROM mlm_members WHERE id = cur;
    cur := child.placement_parent_id;
  END LOOP;

  RETURN jsonb_build_object('source', p_source_member_id, 'pv', p_pv, 'walk', results);
END $$;

-- 7. Trigger: on member activation, credit their package PV upward
CREATE OR REPLACE FUNCTION public.trg_credit_pv_on_activation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pv numeric;
BEGIN
  IF (TG_OP='INSERT' AND NEW.status='active')
     OR (TG_OP='UPDATE' AND NEW.status='active' AND COALESCE(OLD.status,'') <> 'active') THEN
    v_pv := get_package_pv(NEW.join_package);
    IF v_pv > 0 THEN
      PERFORM credit_pv_to_tree(NEW.id, v_pv, NEW.join_package);
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS mlm_members_pv_activation ON public.mlm_members;
CREATE TRIGGER mlm_members_pv_activation
AFTER INSERT OR UPDATE OF status ON public.mlm_members
FOR EACH ROW EXECUTE FUNCTION trg_credit_pv_on_activation();

-- 8. Admin: adjust PV manually
CREATE OR REPLACE FUNCTION public.admin_adjust_pv(p_user_id uuid, p_pv numeric, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m mlm_members%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO m FROM mlm_members WHERE user_id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
  RETURN credit_pv_to_tree(m.id, p_pv, COALESCE(p_note,'admin_adjustment'));
END $$;

-- 9. Dashboard RPC: user PV summary
CREATE OR REPLACE FUNCTION public.get_user_pv_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE m mlm_members%ROWTYPE; pair_pv numeric; next_eligible numeric;
BEGIN
  SELECT * INTO m FROM mlm_members WHERE user_id = auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('error','no_member'); END IF;
  pair_pv := get_pair_pv_size();
  next_eligible := GREATEST(pair_pv - LEAST(m.total_left_pv + m.cf_left_pv, m.total_right_pv + m.cf_right_pv), 0);
  RETURN jsonb_build_object(
    'self_pv', m.self_pv,
    'lifetime_pv', m.lifetime_pv,
    'today_pv', CASE WHEN m.last_pv_date = CURRENT_DATE THEN m.today_pv ELSE 0 END,
    'week_pv', CASE WHEN m.last_pv_week = to_char(now() AT TIME ZONE 'Asia/Kolkata','IYYY"-W"IW') THEN m.week_pv ELSE 0 END,
    'month_pv', CASE WHEN m.last_pv_month = to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYY-MM') THEN m.month_pv ELSE 0 END,
    'total_left_pv', m.total_left_pv,
    'total_right_pv', m.total_right_pv,
    'active_left_pv', m.total_left_pv,
    'active_right_pv', m.total_right_pv,
    'matched_pv', m.matched_pv_total,
    'matched_left_pv', m.matched_pv_total,
    'matched_right_pv', m.matched_pv_total,
    'cf_left_pv', m.cf_left_pv,
    'cf_right_pv', m.cf_right_pv,
    'total_matching_pv', m.matched_pv_total,
    'total_matching_pairs', m.total_matched_pairs,
    'matching_bonus_earned', m.total_pair_commission,
    'pending_matching_pv', LEAST(m.total_left_pv + m.cf_left_pv, m.total_right_pv + m.cf_right_pv),
    'pair_pv_size', pair_pv,
    'next_eligible_pv', next_eligible
  );
END $$;

-- 10. Admin PV dashboard totals
CREATE OR REPLACE FUNCTION public.admin_pv_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT jsonb_build_object(
    'total_company_pv', COALESCE(SUM(lifetime_pv),0),
    'total_left_pv',    COALESCE(SUM(total_left_pv),0),
    'total_right_pv',   COALESCE(SUM(total_right_pv),0),
    'total_matched_pv', COALESCE(SUM(matched_pv_total),0),
    'total_cf_pv',      COALESCE(SUM(cf_left_pv + cf_right_pv),0),
    'total_pairs',      COALESCE(SUM(total_matched_pairs),0),
    'total_commission', COALESCE(SUM(total_pair_commission),0)
  ) INTO r FROM mlm_members;
  RETURN r || jsonb_build_object(
    'daily_pv',   COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= CURRENT_DATE),0),
    'weekly_pv',  COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= date_trunc('week', now())),0),
    'monthly_pv', COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= date_trunc('month', now())),0)
  );
END $$;

-- 11. Admin: rebuild all PV & pair matching from scratch
CREATE OR REPLACE FUNCTION public.rebuild_all_pv_matching()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rec record; reversed numeric := 0; processed int := 0; pv numeric;
BEGIN
  IF NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;

  -- reverse prior binary_matching wallet credits
  FOR rec IN
    SELECT user_id, COALESCE(SUM(amount),0) amt FROM mlm_income
     WHERE type='binary_matching' AND status IN ('credited','pending')
     GROUP BY user_id
  LOOP
    UPDATE wallets SET
      balance = GREATEST(balance - rec.amt, 0),
      total_earned = GREATEST(total_earned - rec.amt, 0),
      updated_at = now()
    WHERE user_id = rec.user_id;
    reversed := reversed + rec.amt;
  END LOOP;

  DELETE FROM mlm_matching_income_logs WHERE id IS NOT NULL;
  DELETE FROM mlm_income WHERE type='binary_matching';
  DELETE FROM binary_pv_history WHERE id IS NOT NULL;

  -- reset counters
  UPDATE mlm_members SET
    self_pv=0, total_left_pv=0, total_right_pv=0, cf_left_pv=0, cf_right_pv=0,
    matched_pv_total=0, lifetime_pv=0, today_pv=0, week_pv=0, month_pv=0,
    last_pv_date=NULL, last_pv_week=NULL, last_pv_month=NULL,
    total_left_bv=0, total_right_bv=0, carry_forward_left_bv=0, carry_forward_right_bv=0,
    total_matched_pairs=0, today_matched_pairs=0,
    today_pair_commission=0, total_pair_commission=0,
    pending_commission=0, paid_commission=0,
    daily_income=0, weekly_income=0,
    last_pair_date=NULL, last_income_date=NULL, last_income_week=NULL,
    left_active_count=0, right_active_count=0, cf_left_count=0, cf_right_count=0,
    updated_at=now()
  WHERE id IS NOT NULL;

  -- Replay: for each active member (in join order), credit their package PV
  FOR rec IN
    SELECT id, join_package FROM mlm_members
     WHERE status='active' ORDER BY created_at ASC
  LOOP
    pv := get_package_pv(rec.join_package);
    IF pv > 0 THEN
      PERFORM credit_pv_to_tree(rec.id, pv, rec.join_package);
      processed := processed + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('ok',true,'reversed',reversed,'members_replayed',processed);
END $$;

-- 12. Replace old count-based matching trigger with a no-op (PV trigger takes over)
DROP TRIGGER IF EXISTS mlm_members_pair_matching_v2 ON public.mlm_members;

-- 13. Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.binary_pv_history;
DO $$ BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mlm_members; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

ALTER TABLE public.mlm_members REPLICA IDENTITY FULL;
ALTER TABLE public.binary_pv_history REPLICA IDENTITY FULL;
