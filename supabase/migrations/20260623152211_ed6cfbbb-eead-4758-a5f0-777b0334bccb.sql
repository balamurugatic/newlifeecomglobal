
-- Ensure member_code is unique (User ID for login)
CREATE UNIQUE INDEX IF NOT EXISTS mlm_members_member_code_unique
  ON public.mlm_members (member_code)
  WHERE member_code IS NOT NULL;

-- Resolve a login identifier (email OR member_code/User ID) to the auth email.
-- Security definer so it can read auth.users.
CREATE OR REPLACE FUNCTION public.resolve_login_identifier(p_identifier text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_identifier text;
  v_email text;
  v_user_id uuid;
BEGIN
  v_identifier := trim(p_identifier);
  IF v_identifier IS NULL OR v_identifier = '' THEN
    RETURN NULL;
  END IF;

  -- 1. If it looks like an email, accept it as-is when an auth user exists.
  IF position('@' IN v_identifier) > 0 THEN
    SELECT email INTO v_email
    FROM auth.users
    WHERE lower(email) = lower(v_identifier)
    LIMIT 1;
    RETURN v_email;
  END IF;

  -- 2. Otherwise, treat it as a User ID = mlm_members.member_code.
  SELECT user_id INTO v_user_id
  FROM public.mlm_members
  WHERE upper(member_code) = upper(v_identifier)
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT email INTO v_email
  FROM auth.users
  WHERE id = v_user_id
  LIMIT 1;

  RETURN v_email;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_identifier(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_identifier(text) TO anon, authenticated, service_role;
