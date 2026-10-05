ALTER TABLE public.mlm_income DROP CONSTRAINT mlm_income_type_check;
ALTER TABLE public.mlm_income ADD CONSTRAINT mlm_income_type_check CHECK (type = ANY (ARRAY['direct_referral','binary_matching','repurchase','rising_star_bonus','shining_star_bonus']));

CREATE TABLE public.star_bonus_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  join_at timestamptz NOT NULL,
  week1_close timestamptz NOT NULL,
  week2_close timestamptz NOT NULL,
  rising_status text NOT NULL DEFAULT 'in_progress',
  rising_amount numeric NOT NULL DEFAULT 0,
  rising_qualified_at timestamptz,
  rising_credited_at timestamptz,
  rising_txn_id uuid UNIQUE,
  left_star_member_id uuid,
  right_star_member_id uuid,
  shining_status text NOT NULL DEFAULT 'in_progress',
  shining_amount numeric NOT NULL DEFAULT 0,
  shining_qualified_at timestamptz,
  shining_credited_at timestamptz,
  shining_txn_id uuid UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_star_bonus_user ON public.star_bonus_status(user_id);
GRANT SELECT ON public.star_bonus_status TO authenticated;
GRANT ALL ON public.star_bonus_status TO service_role;
ALTER TABLE public.star_bonus_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own star bonus" ON public.star_bonus_status FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view star bonus" ON public.star_bonus_status FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE OR REPLACE FUNCTION public.star_setting(p_key text, p_default text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT NULLIF(trim(setting_value),'') FROM mlm_settings WHERE setting_key = p_key ORDER BY updated_at DESC LIMIT 1), p_default)
$$;

-- First Saturday weekly closing (IST) at or after the given moment
CREATE OR REPLACE FUNCTION public.star_week_close(p_at timestamptz)
RETURNS timestamptz LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t time; local_ts timestamp; d date; c timestamptz;
BEGIN
  BEGIN t := star_setting('weekly_closing_time','23:59')::time; EXCEPTION WHEN OTHERS THEN t := '23:59'; END;
  local_ts := p_at AT TIME ZONE 'Asia/Kolkata';
  d := local_ts::date + ((6 - EXTRACT(DOW FROM local_ts)::int + 7) % 7);
  c := (d + t) AT TIME ZONE 'Asia/Kolkata';
  IF c < p_at THEN c := c + interval '7 days'; END IF;
  RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.evaluate_star_bonus(p_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m mlm_members%ROWTYPE; st star_bonus_status%ROWTYPE;
  start_at timestamptz; first_pair_at timestamptz;
  r_amt numeric; s_amt numeric; lstar uuid; rstar uuid; txn uuid;
BEGIN
  IF star_setting('star_bonus_enabled','true') <> 'true' THEN RETURN jsonb_build_object('skipped','disabled'); END IF;
  SELECT * INTO m FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('skipped','no_member'); END IF;
  BEGIN start_at := star_setting('star_bonus_start_date','2026-10-05')::date::timestamp AT TIME ZONE 'Asia/Kolkata';
  EXCEPTION WHEN OTHERS THEN start_at := '2026-10-05'::timestamptz; END;
  IF m.created_at < start_at THEN RETURN jsonb_build_object('skipped','joined_before_module'); END IF;
  r_amt := star_setting('rising_star_amount','200')::numeric;
  s_amt := star_setting('shining_star_amount','400')::numeric;

  INSERT INTO star_bonus_status(member_id, user_id, join_at, week1_close, week2_close)
  VALUES (m.id, m.user_id, m.created_at, star_week_close(m.created_at), star_week_close(m.created_at) + interval '7 days')
  ON CONFLICT (member_id) DO NOTHING;
  SELECT * INTO st FROM star_bonus_status WHERE member_id = m.id FOR UPDATE;

  -- RISING STAR: own first (2:1) pair within week-1 closing
  IF st.rising_status = 'in_progress' THEN
    SELECT created_at INTO first_pair_at FROM pair_match_records WHERE member_id = m.id AND pair_number = 1;
    IF first_pair_at IS NOT NULL AND first_pair_at <= st.week1_close AND m.status = 'active' THEN
      txn := gen_random_uuid();
      INSERT INTO mlm_income(id, user_id, type, amount, description, status)
      VALUES (txn, m.user_id, 'rising_star_bonus', r_amt, 'Rising Star Bonus (first 2:1 pair by week-1 closing)', 'credited');
      IF FOUND THEN
        INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
        UPDATE wallets SET balance = balance + r_amt, total_earned = total_earned + r_amt, updated_at = now() WHERE user_id = m.user_id;
      END IF;
      UPDATE star_bonus_status SET rising_status='credited', rising_amount=r_amt, rising_qualified_at=first_pair_at,
        rising_credited_at=now(), rising_txn_id=txn, updated_at=now() WHERE id = st.id;
      st.rising_status := 'credited';
    ELSIF now() > st.week1_close THEN
      UPDATE star_bonus_status SET rising_status='expired', shining_status='expired', updated_at=now() WHERE id = st.id;
      RETURN jsonb_build_object('rising','expired','shining','expired');
    END IF;
  END IF;

  -- SHINING STAR: own Rising Star + one Rising Star in each leg within week-2 closing
  IF st.shining_status = 'in_progress' THEN
    WITH RECURSIVE leg(id, root_pos) AS (
      SELECT c.id, c.position FROM mlm_members c WHERE c.placement_parent_id = m.id AND c.position IN ('left','right')
      UNION ALL
      SELECT x.id, leg.root_pos FROM mlm_members x JOIN leg ON x.placement_parent_id = leg.id
    )
    SELECT (SELECT s.member_id FROM leg JOIN star_bonus_status s ON s.member_id = leg.id
             WHERE leg.root_pos='left' AND s.rising_status IN ('qualified','credited') AND s.rising_qualified_at <= st.week2_close
             ORDER BY s.rising_qualified_at LIMIT 1),
           (SELECT s.member_id FROM leg JOIN star_bonus_status s ON s.member_id = leg.id
             WHERE leg.root_pos='right' AND s.rising_status IN ('qualified','credited') AND s.rising_qualified_at <= st.week2_close
             ORDER BY s.rising_qualified_at LIMIT 1)
      INTO lstar, rstar;
    UPDATE star_bonus_status SET left_star_member_id = lstar, right_star_member_id = rstar, updated_at = now() WHERE id = st.id;
    IF st.rising_status = 'credited' AND lstar IS NOT NULL AND rstar IS NOT NULL AND m.status = 'active' THEN
      txn := gen_random_uuid();
      INSERT INTO mlm_income(id, user_id, type, amount, description, status)
      VALUES (txn, m.user_id, 'shining_star_bonus', s_amt, 'Shining Star Bonus (Rising Star on left + right by week-2 closing)', 'credited');
      IF FOUND THEN
        INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
        UPDATE wallets SET balance = balance + s_amt, total_earned = total_earned + s_amt, updated_at = now() WHERE user_id = m.user_id;
      END IF;
      UPDATE star_bonus_status SET shining_status='credited', shining_amount=s_amt, shining_qualified_at=now(),
        shining_credited_at=now(), shining_txn_id=txn, updated_at=now() WHERE id = st.id;
    ELSIF now() > st.week2_close THEN
      UPDATE star_bonus_status SET shining_status='expired', updated_at=now() WHERE id = st.id;
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;
REVOKE ALL ON FUNCTION public.evaluate_star_bonus(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.star_week_close(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.star_setting(text,text) FROM PUBLIC, anon, authenticated;

-- Evaluate member + all uplines; never aborts the caller
CREATE OR REPLACE FUNCTION public.evaluate_star_bonus_upline(p_member_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur uuid := p_member_id; n int := 0;
BEGIN
  WHILE cur IS NOT NULL AND n < 500 LOOP
    BEGIN PERFORM evaluate_star_bonus(cur); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'star bonus %: %', cur, SQLERRM; END;
    SELECT placement_parent_id INTO cur FROM mlm_members WHERE id = cur;
    n := n + 1;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.evaluate_star_bonus_upline(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_star_bonus_on_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM evaluate_star_bonus_upline(NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER star_bonus_on_member_insert AFTER INSERT ON public.mlm_members FOR EACH ROW EXECUTE FUNCTION public.trg_star_bonus_on_member();

CREATE OR REPLACE FUNCTION public.trg_star_bonus_on_first_pair() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.pair_number = 1 THEN PERFORM evaluate_star_bonus_upline(NEW.member_id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER star_bonus_on_first_pair AFTER INSERT ON public.pair_match_records FOR EACH ROW EXECUTE FUNCTION public.trg_star_bonus_on_first_pair();

-- User: refresh own status (handles expiry) and return it
CREATE OR REPLACE FUNCTION public.get_my_star_bonus()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mid uuid; r jsonb;
BEGIN
  SELECT id INTO mid FROM mlm_members WHERE user_id = auth.uid() LIMIT 1;
  IF mid IS NULL THEN RETURN NULL; END IF;
  BEGIN PERFORM evaluate_star_bonus(mid); EXCEPTION WHEN OTHERS THEN NULL; END;
  SELECT to_jsonb(s) INTO r FROM star_bonus_status s WHERE member_id = mid;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.get_my_star_bonus() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_star_bonus() TO authenticated;

-- Admin report
CREATE OR REPLACE FUNCTION public.admin_star_bonus_report()
RETURNS TABLE(member_code text, full_name text, join_at timestamptz, rising_status text, rising_amount numeric,
  left_star_code text, left_star_status text, right_star_code text, right_star_status text,
  shining_status text, shining_amount numeric, total_bonus numeric,
  rising_qualified_at timestamptz, shining_qualified_at timestamptz,
  rising_credited_at timestamptz, shining_credited_at timestamptz, rising_txn_id uuid, shining_txn_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  FOR r IN SELECT member_id FROM star_bonus_status WHERE rising_status='in_progress' OR shining_status='in_progress' LOOP
    BEGIN PERFORM evaluate_star_bonus(r.member_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  END LOOP;
  RETURN QUERY
  SELECT m.member_code, p.full_name, s.join_at, s.rising_status, s.rising_amount,
    lm.member_code, ls.rising_status, rm.member_code, rs.rising_status,
    s.shining_status, s.shining_amount, s.rising_amount + s.shining_amount,
    s.rising_qualified_at, s.shining_qualified_at, s.rising_credited_at, s.shining_credited_at, s.rising_txn_id, s.shining_txn_id
  FROM star_bonus_status s
  JOIN mlm_members m ON m.id = s.member_id
  LEFT JOIN profiles p ON p.user_id = s.user_id
  LEFT JOIN mlm_members lm ON lm.id = s.left_star_member_id
  LEFT JOIN star_bonus_status ls ON ls.member_id = s.left_star_member_id
  LEFT JOIN mlm_members rm ON rm.id = s.right_star_member_id
  LEFT JOIN star_bonus_status rs ON rs.member_id = s.right_star_member_id
  ORDER BY s.join_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.admin_star_bonus_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_star_bonus_report() TO authenticated;