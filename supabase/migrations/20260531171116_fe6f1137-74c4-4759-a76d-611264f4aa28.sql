
CREATE OR REPLACE FUNCTION public.process_repurchase_matching(p_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  m mlm_members%ROWTYPE; s repurchase_commission_settings%ROWTYPE; sl repurchase_matching_slabs%ROWTYPE;
  l numeric; r numeric; pp numeric; p int; g numeric; ac numeric; td numeric; n numeric; cap numeric; used numeric;
  d date := CURRENT_DATE; w text := to_char(now() AT TIME ZONE 'Asia/Kolkata','IYYY"-W"IW');
BEGIN
  SELECT * INTO m FROM mlm_members WHERE id=p_member_id AND status='active'; IF NOT FOUND THEN RETURN jsonb_build_object('error','inactive'); END IF;
  SELECT * INTO s FROM repurchase_commission_settings ORDER BY updated_at DESC LIMIT 1;
  IF NOT FOUND OR NOT s.enabled THEN RETURN jsonb_build_object('skipped','disabled'); END IF;
  l := m.repurchase_left_pv + m.cf_repurchase_left_pv; r := m.repurchase_right_pv + m.cf_repurchase_right_pv; pp := LEAST(l,r);
  IF pp<=0 THEN RETURN jsonb_build_object('pairs',0); END IF;
  SELECT * INTO sl FROM repurchase_matching_slabs WHERE active=true AND matching_pv<=pp ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('pairs',0,'message','no_slab'); END IF;
  p := FLOOR(pp/sl.matching_pv); g := p*sl.pair_income;
  IF s.binary_capping_type='daily' THEN cap:=s.daily_cap_amount; used:=CASE WHEN m.last_repurchase_income_date=d THEN COALESCE(m.repurchase_daily_income,0) ELSE 0 END;
  ELSIF s.binary_capping_type='weekly' THEN cap:=s.weekly_cap_amount; used:=CASE WHEN m.last_repurchase_income_week=w THEN COALESCE(m.repurchase_weekly_income,0) ELSE 0 END;
  ELSE cap:=s.monthly_cap_amount; used:=0; END IF;
  IF g > GREATEST(cap-used,0) THEN g := GREATEST(cap-used,0); END IF;
  p := FLOOR(g/sl.pair_income); g := p*sl.pair_income;
  IF p<=0 THEN RETURN jsonb_build_object('pairs',0,'message','cap'); END IF;
  ac := ROUND(g*s.admin_charge_percent/100.0,2); td := ROUND(g*s.tds_percent/100.0,2); n := g-ac-td;
  UPDATE mlm_members SET
    repurchase_left_pv=0, repurchase_right_pv=0,
    cf_repurchase_left_pv = l-(p*sl.matching_pv),
    cf_repurchase_right_pv = r-(p*sl.matching_pv),
    repurchase_daily_income=(CASE WHEN last_repurchase_income_date=d THEN COALESCE(repurchase_daily_income,0) ELSE 0 END)+g,
    repurchase_weekly_income=(CASE WHEN last_repurchase_income_week=w THEN COALESCE(repurchase_weekly_income,0) ELSE 0 END)+g,
    last_repurchase_income_date=d, last_repurchase_income_week=w,
    today_repurchase_pairs=(CASE WHEN last_repurchase_income_date=d THEN today_repurchase_pairs ELSE 0 END)+p,
    total_repurchase_pairs=total_repurchase_pairs+p, updated_at=now()
  WHERE id=p_member_id;
  INSERT INTO repurchase_matching_income_logs(user_id,pairs_matched,matching_pv,slab_id,gross_amount,admin_charge,tds_amount,net_amount,description)
    VALUES (m.user_id,p,sl.matching_pv,sl.id,g,ac,td,n,p||' pair(s) @ '||sl.matching_pv||' PV slab');
  INSERT INTO mlm_income(user_id,type,amount,description,status) VALUES (m.user_id,'repurchase_matching',n,p||' pair(s) @ ₹'||sl.pair_income||' (gross ₹'||g||')','credited');
  INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET balance=balance+n, total_earned=total_earned+n, updated_at=now() WHERE user_id=m.user_id;
  RETURN jsonb_build_object('pairs',p,'gross',g,'net',n);
END; $$;
