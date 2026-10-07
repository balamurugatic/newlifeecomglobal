CREATE TABLE public.weekly_rank_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level int NOT NULL,
  name text NOT NULL,
  min_pairs int NOT NULL CHECK (min_pairs >= 1),
  max_pairs int CHECK (max_pairs IS NULL OR max_pairs >= min_pairs),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.weekly_rank_levels TO authenticated;
GRANT ALL ON public.weekly_rank_levels TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.weekly_rank_levels TO authenticated;
ALTER TABLE public.weekly_rank_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read active rank levels" ON public.weekly_rank_levels FOR SELECT TO authenticated
  USING (active OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins manage rank levels" ON public.weekly_rank_levels FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE OR REPLACE FUNCTION public.validate_weekly_rank_overlap() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.active AND EXISTS (
    SELECT 1 FROM weekly_rank_levels l WHERE l.active AND l.id <> NEW.id
      AND int4range(l.min_pairs, COALESCE(l.max_pairs, 2147483646), '[]')
       && int4range(NEW.min_pairs, COALESCE(NEW.max_pairs, 2147483646), '[]')
  ) THEN
    RAISE EXCEPTION 'Pair range % - % overlaps another active position', NEW.min_pairs, COALESCE(NEW.max_pairs::text,'∞');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_weekly_rank_overlap BEFORE INSERT OR UPDATE ON public.weekly_rank_levels
  FOR EACH ROW EXECUTE FUNCTION public.validate_weekly_rank_overlap();

INSERT INTO public.weekly_rank_levels(level,name,min_pairs,max_pairs) VALUES
 (1,'Business Associate',1,5),(2,'Senior Business Associate',6,10),(3,'Assistant Business Manager',11,20),
 (4,'Business Manager',21,30),(5,'Senior Business Manager',31,40),(6,'General Manager',41,50),
 (7,'Regional Director',51,75),(8,'Crown Director',76,99),(9,'Crown Director / Ambassador',100,NULL);

CREATE TABLE public.weekly_rank_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  week_start date NOT NULL,
  week_end date NOT NULL,
  weekly_pairs int NOT NULL DEFAULT 0,
  auto_level int,
  auto_rank text,
  previous_rank text,
  upgraded boolean NOT NULL DEFAULT false,
  achieved_at timestamptz,
  override_rank text,
  override_level int,
  override_reason text,
  override_by uuid,
  override_at timestamptz,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);
CREATE INDEX idx_wrr_week ON public.weekly_rank_results(week_start);
GRANT SELECT ON public.weekly_rank_results TO authenticated;
GRANT ALL ON public.weekly_rank_results TO service_role;
ALTER TABLE public.weekly_rank_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read weekly ranks" ON public.weekly_rank_results FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.weekly_rank_override_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  week_start date NOT NULL,
  old_rank text,
  new_rank text,
  reason text,
  admin_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.weekly_rank_override_audit TO authenticated;
GRANT ALL ON public.weekly_rank_override_audit TO service_role;
ALTER TABLE public.weekly_rank_override_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read rank audit" ON public.weekly_rank_override_audit FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

-- Week = Monday..Sunday in IST
CREATE OR REPLACE FUNCTION public.rank_week_start(_ts timestamptz DEFAULT now()) RETURNS date
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT date_trunc('week', (_ts AT TIME ZONE 'Asia/Kolkata'))::date
$$;

CREATE OR REPLACE FUNCTION public._upsert_weekly_rank(_uid uuid, _ws date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _pairs int; _lvl record; _prev text; _old record;
BEGIN
  SELECT count(*) INTO _pairs FROM pair_match_records p
   WHERE p.user_id = _uid
     AND COALESCE(p.commission_status,'') NOT IN ('reversed','cancelled','void')
     AND p.created_at >= (_ws::timestamp AT TIME ZONE 'Asia/Kolkata')
     AND p.created_at <  ((_ws + 7)::timestamp AT TIME ZONE 'Asia/Kolkata');

  SELECT level, name INTO _lvl FROM weekly_rank_levels
   WHERE active AND _pairs >= min_pairs AND (max_pairs IS NULL OR _pairs <= max_pairs)
   ORDER BY level DESC LIMIT 1;

  SELECT COALESCE(override_rank, auto_rank) INTO _prev FROM weekly_rank_results
   WHERE user_id = _uid AND week_start < _ws ORDER BY week_start DESC LIMIT 1;

  SELECT * INTO _old FROM weekly_rank_results WHERE user_id = _uid AND week_start = _ws;

  IF _old.id IS NULL THEN
    IF _pairs = 0 THEN RETURN; END IF;
    INSERT INTO weekly_rank_results(user_id, week_start, week_end, weekly_pairs, auto_level, auto_rank, previous_rank, upgraded, achieved_at)
    VALUES (_uid, _ws, _ws + 6, _pairs, _lvl.level, _lvl.name, _prev,
            _lvl.name IS NOT NULL AND _lvl.name IS DISTINCT FROM _prev,
            CASE WHEN _lvl.name IS NOT NULL THEN now() END);
  ELSE
    UPDATE weekly_rank_results SET weekly_pairs = _pairs, auto_level = _lvl.level, auto_rank = _lvl.name,
      previous_rank = _prev,
      upgraded = _lvl.name IS NOT NULL AND _lvl.name IS DISTINCT FROM _prev,
      achieved_at = CASE WHEN _lvl.name IS DISTINCT FROM _old.auto_rank THEN now() ELSE _old.achieved_at END,
      calculated_at = now()
    WHERE id = _old.id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public._upsert_weekly_rank(uuid,date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.compute_weekly_ranks(_week_start date DEFAULT NULL) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ws date := COALESCE(_week_start, rank_week_start(now())); _u uuid; _n int := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  _ws := date_trunc('week', _ws)::date;
  FOR _u IN
    SELECT DISTINCT user_id FROM pair_match_records
     WHERE user_id IS NOT NULL
       AND created_at >= (_ws::timestamp AT TIME ZONE 'Asia/Kolkata')
       AND created_at <  ((_ws + 7)::timestamp AT TIME ZONE 'Asia/Kolkata')
    UNION SELECT user_id FROM weekly_rank_results WHERE week_start = _ws
  LOOP
    PERFORM _upsert_weekly_rank(_u, _ws); _n := _n + 1;
  END LOOP;
  RETURN _n;
END $$;
REVOKE ALL ON FUNCTION public.compute_weekly_ranks(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compute_weekly_ranks(date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_weekly_rank() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _ws date := rank_week_start(now()); _cur record; _res jsonb;
BEGIN
  IF _uid IS NULL THEN RETURN NULL; END IF;
  PERFORM _upsert_weekly_rank(_uid, _ws);
  SELECT * INTO _cur FROM weekly_rank_results WHERE user_id = _uid AND week_start = _ws;
  SELECT jsonb_build_object(
    'week_start', _ws, 'week_end', _ws + 6,
    'weekly_pairs', COALESCE(_cur.weekly_pairs, 0),
    'auto_rank', _cur.auto_rank, 'auto_level', _cur.auto_level,
    'override_rank', _cur.override_rank, 'override_level', _cur.override_level,
    'upgraded', COALESCE(_cur.upgraded, false), 'previous_rank', _cur.previous_rank,
    'levels', (SELECT COALESCE(jsonb_agg(jsonb_build_object('level',level,'name',name,'min',min_pairs,'max',max_pairs) ORDER BY level),'[]') FROM weekly_rank_levels WHERE active),
    'history', (SELECT COALESCE(jsonb_agg(jsonb_build_object('week_start',week_start,'week_end',week_end,'pairs',weekly_pairs,'rank',COALESCE(override_rank,auto_rank),'manual',override_rank IS NOT NULL) ORDER BY week_start DESC),'[]')
                FROM (SELECT * FROM weekly_rank_results WHERE user_id = _uid ORDER BY week_start DESC LIMIT 12) h)
  ) INTO _res;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION public.get_my_weekly_rank() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_weekly_rank() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_rank_override(_user_id uuid, _week_start date, _level int, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ws date := date_trunc('week', _week_start)::date; _name text; _old text;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _level IS NOT NULL THEN
    SELECT name INTO _name FROM weekly_rank_levels WHERE level = _level AND active ORDER BY created_at LIMIT 1;
    IF _name IS NULL THEN RAISE EXCEPTION 'Position level % not found', _level; END IF;
  END IF;
  INSERT INTO weekly_rank_results(user_id, week_start, week_end)
  VALUES (_user_id, _ws, _ws + 6) ON CONFLICT (user_id, week_start) DO NOTHING;
  SELECT override_rank INTO _old FROM weekly_rank_results WHERE user_id = _user_id AND week_start = _ws;
  UPDATE weekly_rank_results SET override_rank = _name, override_level = _level,
    override_reason = _reason, override_by = auth.uid(), override_at = now()
  WHERE user_id = _user_id AND week_start = _ws;
  INSERT INTO weekly_rank_override_audit(user_id, week_start, old_rank, new_rank, reason, admin_id)
  VALUES (_user_id, _ws, _old, _name, _reason, auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.admin_set_rank_override(uuid,date,int,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_rank_override(uuid,date,int,text) TO authenticated;

-- Automation: refresh current week hourly; finalize previous week Monday 00:15 IST
SELECT cron.schedule('weekly-ranks-hourly', '5 * * * *', $$SELECT public.compute_weekly_ranks(NULL)$$);
SELECT cron.schedule('weekly-ranks-finalize', '45 18 * * 0', $$SELECT public.compute_weekly_ranks((public.rank_week_start(now()) - 7))$$);