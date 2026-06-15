CREATE OR REPLACE FUNCTION public.generate_member_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_code text;
  v_rand text;
  v_date text;
  v_attempt int := 0;
BEGIN
  IF NEW.member_code IS NOT NULL AND NEW.member_code <> '' THEN
    RETURN NEW;
  END IF;

  v_date := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'DDMMYY');

  LOOP
    v_rand := lpad(floor(random() * 1000000)::int::text, 6, '0');
    v_code := 'NL' || v_rand || v_date;

    IF NOT EXISTS (SELECT 1 FROM public.mlm_members WHERE member_code = v_code) THEN
      NEW.member_code := v_code;
      RETURN NEW;
    END IF;

    v_attempt := v_attempt + 1;
    IF v_attempt > 50 THEN
      RAISE EXCEPTION 'Could not generate unique member code after 50 attempts';
    END IF;
  END LOOP;
END;
$function$;