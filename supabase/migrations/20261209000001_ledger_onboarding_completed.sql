-- Track whether a newly created ledger has completed first-login name onboarding.
-- Existing ledgers are backfilled so current users are never re-prompted.

ALTER TABLE public.ledgers
ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

UPDATE public.ledgers
SET onboarding_completed_at = COALESCE(created_at, now())
WHERE onboarding_completed_at IS NULL;

DROP FUNCTION IF EXISTS public.provision_auth_ledger(uuid, text, text, jsonb);

CREATE FUNCTION public.provision_auth_ledger(
  p_auth_user_id uuid,
  p_email text,
  p_display_name text,
  p_categories jsonb
)
RETURNS TABLE (
  id uuid,
  display_name text,
  email text,
  timezone text,
  created_at timestamptz,
  onboarding_completed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ledger public.ledgers%ROWTYPE;
  v_clean_email text := NULLIF(lower(btrim(COALESCE(p_email, ''))), '');
  v_clean_name text := COALESCE(NULLIF(left(btrim(COALESCE(p_display_name, '')), 60), ''), 'Bạn');
BEGIN
  -- Serialize concurrent first-login attempts for the same auth_user_id
  PERFORM pg_advisory_xact_lock(hashtext('provision_auth_ledger:' || p_auth_user_id::text));

  SELECT * INTO v_ledger
  FROM public.ledgers
  WHERE auth_user_id = p_auth_user_id
  LIMIT 1;

  IF FOUND THEN
    IF v_clean_email IS NOT NULL AND v_ledger.email IS DISTINCT FROM v_clean_email THEN
      UPDATE public.ledgers
      SET email = v_clean_email
      WHERE public.ledgers.id = v_ledger.id
      RETURNING * INTO v_ledger;
    END IF;
  ELSE
    INSERT INTO public.ledgers (auth_user_id, email, display_name, timezone, onboarding_completed_at)
    VALUES (p_auth_user_id, v_clean_email, v_clean_name, 'Asia/Ho_Chi_Minh', NULL)
    RETURNING * INTO v_ledger;

    INSERT INTO public.categories (ledger_id, name, kind, icon, color, is_default, sort_order)
    SELECT
      v_ledger.id,
      c.name,
      c.kind,
      c.icon,
      c.color,
      true,
      c.sort_order
    FROM jsonb_to_recordset(p_categories) AS c(
      name text,
      kind text,
      icon text,
      color text,
      sort_order integer
    );
  END IF;

  RETURN QUERY
  SELECT
    v_ledger.id,
    v_ledger.display_name,
    v_ledger.email,
    v_ledger.timezone,
    v_ledger.created_at,
    v_ledger.onboarding_completed_at;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) TO service_role;
