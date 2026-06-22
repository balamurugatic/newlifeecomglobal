
-- ============================================================
-- BINARY MATCHING v2 — Member-count pairs, package-PV commission
-- ============================================================

-- 1) New counter columns on mlm_members
ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS left_active_count    integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS right_active_count   integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_left_count        integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_right_count       integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_matched_pairs  integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS today_matched_pairs  integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS today_pair_commission numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_pair_commission numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_commission       numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pending_commission    numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_pair_date        date;

-- 2) Reconfigure packages to canonical 30/50/70/100 PV tiers
UPDATE public.mlm_packages SET pv = 30, active = true WHERE amount = 2490;
UPDATE public.mlm_packages SET pv = 50, active = true WHERE amount = 4990;

INSERT INTO public.mlm_packages (name, amount, pv, active)
SELECT '70 PV Package', 6990, 70, true
WHERE NOT EXISTS (SELECT 1 FROM public.mlm_packages WHERE pv = 70);

INSERT INTO public.mlm_packages (name, amount, pv, active)
SELECT '100 PV Package', 9990, 100, true
WHERE NOT EXISTS (SELECT 1 FROM public.mlm_packages WHERE pv = 100);

-- Deactivate any package whose pv isn't one of the canonical tiers
UPDATE public.mlm_packages SET active = false WHERE pv NOT IN (30,50,70,100);

-- 3) Reseed pair-matching slabs
DELETE FROM public.mlm_pair_matching_slabs;
INSERT INTO public.mlm_pair_matching_slabs (matching_pv, pair_income, active, sort_order)
VALUES
  (30,  300,  true, 1),
  (50,  500,  true, 2),
  (70,  700,  true, 3),
  (100, 1000, true, 4);

-- 4) Helper: resolve a member's package code to PV
CREATE OR REPLACE FUNCTION public.get_package_pv(p_package text)
RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pv numeric; v_amount numeric;
BEGIN
  IF p_package IS NULL THEN RETURN 0; END IF;

  -- legacy aliases
  IF p_package IN ('Gold','9999') THEN RETURN 100; END IF;
  IF p_package IN ('Silver','4999','4990') THEN RETURN 50; END IF;
  IF p_package IN ('Starter','Starter2490','2490') THEN RETURN 30; END IF;

  -- numeric amount lookup
  BEGIN
    v_amount := p_package::numeric;
    SELECT pv INTO v_pv FROM mlm_packages WHERE amount = v_amount LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_pv := NULL;
  END;
  IF v_pv IS NULL THEN
    SELECT pv INTO v_pv FROM mlm_packages WHERE name = p_package LIMIT 1;
  END IF;

  RETURN COALESCE(v_pv, 0);
END $$;

-- 5) Core processor: recompute pair matching for one ancestor
CREATE OR REPLACE FUNCTION public.process_pair_matching_v2(
  p_member_id uuid,
  p_trigger_pv numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_left_count int := 0;
  v_right_count int := 0;
  v_target_pairs int;
  v_delta int;
  v_slab mlm_pair_matching_slabs%ROWTYPE;
  v_pv numeric;
  v_per_pair numeric;
  v_commission numeric;
  v_today date := CURRENT_DATE;
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND OR v_member.status <> 'active' THEN
    RETURN jsonb_build_object('skipped','inactive');
  END IF;

  -- Count all active members in left/right subtrees (recursive)
  WITH RECURSIVE leg(id, root_pos) AS (
    SELECT c.id, c.position
      FROM mlm_members c
     WHERE c.placement_parent_id = p_member_id
       AND c.position IN ('left','right')
    UNION ALL
    SELECT m.id, leg.root_pos
      FROM mlm_members m
      JOIN leg ON m.placement_parent_id = leg.id
  )
  SELECT
    COUNT(*) FILTER (WHERE leg.root_pos = 'left'  AND mm.status = 'active'),
    COUNT(*) FILTER (WHERE leg.root_pos = 'right' AND mm.status = 'active')
  INTO v_left_count, v_right_count
  FROM leg JOIN mlm_members mm ON mm.id = leg.id;

  v_target_pairs := LEAST(v_left_count, v_right_count);
  v_delta := v_target_pairs - COALESCE(v_member.total_matched_pairs, 0);

  -- Always update count snapshot + carry-forward (cheap, idempotent)
  UPDATE mlm_members SET
    left_active_count = v_left_count,
    right_active_count = v_right_count,
    cf_left_count  = GREATEST(v_left_count  - v_target_pairs, 0),
    cf_right_count = GREATEST(v_right_count - v_target_pairs, 0),
    updated_at = now()
  WHERE id = p_member_id;

  IF v_delta <= 0 THEN
    RETURN jsonb_build_object('left',v_left_count,'right',v_right_count,'pairs',0,'message','no_new_pair');
  END IF;

  -- Resolve commission per pair: prefer trigger PV (the new member's package),
  -- fallback to the ancestor's own package, fallback to smallest slab.
  v_pv := COALESCE(p_trigger_pv, get_package_pv(v_member.join_package));
  IF v_pv IS NULL OR v_pv <= 0 THEN v_pv := 30; END IF;

  SELECT * INTO v_slab FROM mlm_pair_matching_slabs
   WHERE active = true AND matching_pv <= v_pv
   ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO v_slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('skipped','no_slab');
  END IF;

  v_per_pair := v_slab.pair_income;
  v_commission := v_delta * v_per_pair;

  -- Update counters + commissions
  UPDATE mlm_members SET
    total_matched_pairs = COALESCE(total_matched_pairs,0) + v_delta,
    today_matched_pairs = CASE WHEN last_pair_date = v_today THEN COALESCE(today_matched_pairs,0) ELSE 0 END + v_delta,
    today_pair_commission = CASE WHEN last_pair_date = v_today THEN COALESCE(today_pair_commission,0) ELSE 0 END + v_commission,
    total_pair_commission = COALESCE(total_pair_commission,0) + v_commission,
    pending_commission = COALESCE(pending_commission,0) + v_commission,
    last_pair_date = v_today,
    total_pairs = COALESCE(total_pairs,0) + v_delta,
    today_pairs = CASE WHEN last_income_date = v_today THEN COALESCE(today_pairs,0) ELSE 0 END + v_delta,
    last_income_date = v_today,
    updated_at = now()
  WHERE id = p_member_id;

  -- Log
  INSERT INTO mlm_matching_income_logs(
    user_id, pairs_matched, matching_pv, slab_id,
    gross_amount, admin_charge, tds_amount, net_amount, description
  ) VALUES (
    v_member.user_id, v_delta, v_pv, v_slab.id,
    v_commission, 0, 0, v_commission,
    v_delta || ' new pair(s) @ ' || v_pv || ' PV slab (₹' || v_per_pair || '/pair)'
  );

  INSERT INTO mlm_income(user_id, type, amount, description, status)
  VALUES (v_member.user_id, 'binary_matching', v_commission,
          v_delta || ' pair(s) @ ₹' || v_per_pair, 'pending');

  -- Credit wallet
  INSERT INTO wallets(user_id) VALUES (v_member.user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET
    balance = balance + v_commission,
    total_earned = total_earned + v_commission,
    updated_at = now()
  WHERE user_id = v_member.user_id;

  RETURN jsonb_build_object(
    'left', v_left_count, 'right', v_right_count,
    'new_pairs', v_delta, 'per_pair', v_per_pair, 'commission', v_commission,
    'cf_left', GREATEST(v_left_count-v_target_pairs,0),
    'cf_right', GREATEST(v_right_count-v_target_pairs,0)
  );
END $$;

-- 6) Walker: climb the tree from a newly-activated member
CREATE OR REPLACE FUNCTION public.fire_pair_matching_for_new_member(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_new mlm_members%ROWTYPE;
  v_cur uuid;
  v_pv numeric;
  v_results jsonb := '[]'::jsonb;
  v_step jsonb;
BEGIN
  SELECT * INTO v_new FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','not_found'); END IF;

  v_pv := get_package_pv(v_new.join_package);
  v_cur := v_new.placement_parent_id;
  WHILE v_cur IS NOT NULL LOOP
    v_step := process_pair_matching_v2(v_cur, v_pv);
    v_results := v_results || jsonb_build_object('ancestor', v_cur, 'result', v_step);
    SELECT placement_parent_id INTO v_cur FROM mlm_members WHERE id = v_cur;
  END LOOP;
  RETURN jsonb_build_object('triggered_by', p_member_id, 'trigger_pv', v_pv, 'walk', v_results);
END $$;

-- 7) Trigger on mlm_members for automatic processing
CREATE OR REPLACE FUNCTION public.trg_mlm_pair_matching_v2()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.status = 'active')
     OR (TG_OP = 'UPDATE' AND NEW.status = 'active' AND COALESCE(OLD.status,'') <> 'active') THEN
    PERFORM public.fire_pair_matching_for_new_member(NEW.id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_mlm_pair_matching_v2_aiu ON public.mlm_members;
CREATE TRIGGER trg_mlm_pair_matching_v2_aiu
AFTER INSERT OR UPDATE OF status ON public.mlm_members
FOR EACH ROW EXECUTE FUNCTION public.trg_mlm_pair_matching_v2();

-- 8) Admin: rebuild all historic pair matching from scratch
CREATE OR REPLACE FUNCTION public.rebuild_all_pair_matching()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rec record;
  total_reversed numeric := 0;
  total_processed int := 0;
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Reverse all prior binary_matching credits from wallets
  FOR rec IN
    SELECT user_id, COALESCE(SUM(amount),0) AS amt
      FROM mlm_income
     WHERE type IN ('binary_matching','repurchase_matching')
       AND status IN ('credited','pending')
     GROUP BY user_id
  LOOP
    UPDATE wallets SET
      balance = GREATEST(balance - rec.amt, 0),
      total_earned = GREATEST(total_earned - rec.amt, 0),
      updated_at = now()
    WHERE user_id = rec.user_id;
    total_reversed := total_reversed + rec.amt;
  END LOOP;

  -- Wipe pair-matching artifacts
  DELETE FROM mlm_matching_income_logs;
  DELETE FROM mlm_income WHERE type IN ('binary_matching','repurchase_matching');

  -- Reset counters on every member
  UPDATE mlm_members SET
    left_active_count=0, right_active_count=0,
    cf_left_count=0, cf_right_count=0,
    total_matched_pairs=0, today_matched_pairs=0,
    today_pair_commission=0, total_pair_commission=0,
    pending_commission=0, paid_commission=0,
    last_pair_date=NULL,
    total_left_bv=0, total_right_bv=0,
    carry_forward_left_bv=0, carry_forward_right_bv=0,
    daily_income=0, weekly_income=0,
    total_pairs=0, today_pairs=0,
    last_income_date=NULL, last_income_week=NULL,
    updated_at=now();

  -- Replay matching for every active member in creation order
  FOR rec IN
    SELECT id FROM mlm_members WHERE status='active'
      AND placement_parent_id IS NOT NULL
    ORDER BY created_at ASC
  LOOP
    PERFORM public.fire_pair_matching_for_new_member(rec.id);
    total_processed := total_processed + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'reversed_credits', total_reversed,
    'members_replayed', total_processed
  );
END $$;

-- 9) Admin dashboard data
CREATE OR REPLACE FUNCTION public.admin_binary_dashboard()
RETURNS TABLE(
  member_id uuid,
  user_id uuid,
  member_code text,
  full_name text,
  package text,
  package_pv numeric,
  left_members int,
  right_members int,
  matched_pairs int,
  cf_left int,
  cf_right int,
  today_pairs int,
  today_commission numeric,
  total_pairs int,
  total_commission numeric,
  paid_commission numeric,
  pending_commission numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    m.id, m.user_id, m.member_code,
    COALESCE(p.full_name,'Member'),
    m.join_package,
    public.get_package_pv(m.join_package),
    m.left_active_count, m.right_active_count,
    m.total_matched_pairs, m.cf_left_count, m.cf_right_count,
    m.today_matched_pairs, m.today_pair_commission,
    m.total_matched_pairs, m.total_pair_commission,
    m.paid_commission, m.pending_commission
  FROM public.mlm_members m
  LEFT JOIN public.profiles p ON p.user_id = m.user_id
  WHERE has_role(auth.uid(),'admin'::app_role)
  ORDER BY m.total_pair_commission DESC, m.created_at ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_package_pv(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.process_pair_matching_v2(uuid, numeric) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fire_pair_matching_for_new_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_all_pair_matching() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_binary_dashboard() TO authenticated, service_role;
