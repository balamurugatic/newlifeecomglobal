ALTER TABLE public.star_bonus_status
  ADD COLUMN IF NOT EXISTS rising_admin numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rising_tds numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rising_net numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shining_admin numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shining_tds numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shining_net numeric DEFAULT 0;

CREATE OR REPLACE FUNCTION public.evaluate_star_bonus(p_member_id uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  m mlm_members%ROWTYPE; st star_bonus_status%ROWTYPE;
  start_at timestamptz; first_pair_at timestamptz;
  r_amt numeric; s_amt numeric; lstar uuid; rstar uuid; txn uuid;
  a_pct numeric; t_pct numeric; adm numeric; tds numeric; net numeric;
BEGIN
  IF star_setting('star_bonus_enabled','true') <> 'true' THEN RETURN jsonb_build_object('skipped','disabled'); END IF;
  SELECT * INTO m FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('skipped','no_member'); END IF;
  BEGIN start_at := star_setting('star_bonus_start_date','2026-10-05')::date::timestamp AT TIME ZONE 'Asia/Kolkata';
  EXCEPTION WHEN OTHERS THEN start_at := '2026-10-05'::timestamptz; END;
  IF m.created_at < start_at THEN RETURN jsonb_build_object('skipped','joined_before_module'); END IF;
  r_amt := COALESCE(NULLIF(star_setting('rising_star_amount','200'),'')::numeric, 200);
  s_amt := COALESCE(NULLIF(star_setting('shining_star_amount','400'),'')::numeric, 400);
  a_pct := COALESCE(NULLIF(star_setting('star_admin_percent','8'),'')::numeric, 8);
  t_pct := COALESCE(NULLIF(star_setting('star_tds_percent','2'),'')::numeric, 2);

  INSERT INTO star_bonus_status(member_id, user_id, join_at, week1_close, week2_close)
  VALUES (m.id, m.user_id, m.created_at, star_week_close(m.created_at), star_week_close(m.created_at) + interval '7 days')
  ON CONFLICT (member_id) DO NOTHING;
  SELECT * INTO st FROM star_bonus_status WHERE member_id = m.id FOR UPDATE;

  IF st.rising_status = 'in_progress' THEN
    SELECT created_at INTO first_pair_at FROM pair_match_records WHERE member_id = m.id AND pair_number = 1;
    IF first_pair_at IS NOT NULL AND first_pair_at <= st.week1_close AND m.status = 'active' THEN
      txn := gen_random_uuid();
      adm := round(r_amt * a_pct / 100, 2); tds := round(r_amt * t_pct / 100, 2); net := greatest(r_amt - adm - tds, 0);
      INSERT INTO mlm_income(id, user_id, type, amount, description, status)
      VALUES (txn, m.user_id, 'rising_star_bonus', net,
        format('Rising Star Bonus gross ₹%s − Admin %s%% ₹%s − TDS %s%% ₹%s = Net ₹%s', r_amt, a_pct, adm, t_pct, tds, net), 'credited');
      IF FOUND THEN
        INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
        UPDATE wallets SET balance = balance + net, total_earned = total_earned + net, updated_at = now() WHERE user_id = m.user_id;
      END IF;
      UPDATE star_bonus_status SET rising_status='credited', rising_amount=r_amt, rising_admin=adm, rising_tds=tds, rising_net=net,
        rising_qualified_at=first_pair_at, rising_credited_at=now(), rising_txn_id=txn, updated_at=now() WHERE id = st.id;
      st.rising_status := 'credited';
    ELSIF now() > st.week1_close THEN
      UPDATE star_bonus_status SET rising_status='expired', shining_status='expired', updated_at=now() WHERE id = st.id;
      RETURN jsonb_build_object('rising','expired','shining','expired');
    END IF;
  END IF;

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
      adm := round(s_amt * a_pct / 100, 2); tds := round(s_amt * t_pct / 100, 2); net := greatest(s_amt - adm - tds, 0);
      INSERT INTO mlm_income(id, user_id, type, amount, description, status)
      VALUES (txn, m.user_id, 'shining_star_bonus', net,
        format('Shining Star Bonus gross ₹%s − Admin %s%% ₹%s − TDS %s%% ₹%s = Net ₹%s', s_amt, a_pct, adm, t_pct, tds, net), 'credited');
      IF FOUND THEN
        INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
        UPDATE wallets SET balance = balance + net, total_earned = total_earned + net, updated_at = now() WHERE user_id = m.user_id;
      END IF;
      UPDATE star_bonus_status SET shining_status='credited', shining_amount=s_amt, shining_admin=adm, shining_tds=tds, shining_net=net,
        shining_qualified_at=now(), shining_credited_at=now(), shining_txn_id=txn, updated_at=now() WHERE id = st.id;
    ELSIF now() > st.week2_close THEN
      UPDATE star_bonus_status SET shining_status='expired', updated_at=now() WHERE id = st.id;
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $function$;

CREATE OR REPLACE FUNCTION public.get_my_star_bonus()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE mid uuid; r jsonb; fp numeric;
BEGIN
  SELECT id INTO mid FROM mlm_members WHERE user_id = auth.uid() LIMIT 1;
  IF mid IS NULL THEN RETURN NULL; END IF;
  BEGIN PERFORM evaluate_star_bonus(mid); EXCEPTION WHEN OTHERS THEN NULL; END;
  SELECT commission_amount INTO fp FROM pair_match_records WHERE member_id = mid AND pair_number = 1;
  SELECT to_jsonb(s) || jsonb_build_object(
      'first_pair_gross', COALESCE(fp,0),
      'cfg_rising', star_setting('rising_star_amount','200')::numeric,
      'cfg_shining', star_setting('shining_star_amount','400')::numeric,
      'cfg_admin_pct', star_setting('star_admin_percent','8')::numeric,
      'cfg_tds_pct', star_setting('star_tds_percent','2')::numeric,
      'cfg_start', star_setting('star_bonus_start_date','2026-10-05'))
    INTO r FROM star_bonus_status s WHERE member_id = mid;
  RETURN r;
END $function$;