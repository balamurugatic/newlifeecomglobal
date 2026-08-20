DROP POLICY IF EXISTS "Authenticated users can view questions" ON public.quiz_questions;

CREATE OR REPLACE FUNCTION public.get_quiz_questions(p_quiz_id uuid)
RETURNS TABLE(id uuid, quiz_id uuid, question text, options jsonb, sort_order int)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id, q.quiz_id, q.question, q.options, q.sort_order
  FROM public.quiz_questions q
  WHERE q.quiz_id = p_quiz_id
    AND auth.uid() IS NOT NULL
  ORDER BY q.sort_order;
$$;

CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(p_quiz_id uuid, p_answers jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_total int := 0;
  v_correct int := 0;
  v_details jsonb := '[]'::jsonb;
  r record;
  v_given int;
  v_ok boolean;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('error', 'not_authenticated');
  END IF;

  FOR r IN
    SELECT q.id, q.correct_index, q.options
    FROM public.quiz_questions q
    WHERE q.quiz_id = p_quiz_id
    ORDER BY q.sort_order
  LOOP
    v_total := v_total + 1;
    BEGIN
      v_given := (p_answers ->> r.id::text)::int;
    EXCEPTION WHEN others THEN
      v_given := NULL;
    END;
    v_ok := v_given IS NOT NULL AND v_given = r.correct_index;
    IF v_ok THEN v_correct := v_correct + 1; END IF;
    v_details := v_details || jsonb_build_object(
      'question_id', r.id,
      'is_correct', v_ok,
      'correct_option', CASE WHEN v_ok THEN NULL ELSE r.options -> r.correct_index END
    );
  END LOOP;

  INSERT INTO public.quiz_results (quiz_id, user_id, score, total)
  VALUES (p_quiz_id, v_user, v_correct, v_total);

  RETURN jsonb_build_object('score', v_correct, 'total', v_total, 'details', v_details);
END;
$$;

REVOKE ALL ON FUNCTION public.get_quiz_questions(uuid) FROM public;
REVOKE ALL ON FUNCTION public.submit_quiz_attempt(uuid, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb) TO authenticated;