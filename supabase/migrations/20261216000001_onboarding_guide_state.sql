-- Track versioned tutorial guide completion separately from first-login profile setup.
-- Existing onboarded ledgers are backfilled to version 1 so current users are never re-prompted.

ALTER TABLE public.ledgers
  ADD COLUMN IF NOT EXISTS guide_completed_version integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS guide_completed_at timestamptz;

UPDATE public.ledgers
SET
  guide_completed_version = GREATEST(guide_completed_version, 1),
  guide_completed_at = COALESCE(guide_completed_at, onboarding_completed_at)
WHERE onboarding_completed_at IS NOT NULL
  AND guide_completed_version < 1;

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
  onboarding_completed_at timestamptz,
  guide_completed_version integer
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
    INSERT INTO public.ledgers (auth_user_id, email, display_name, timezone, onboarding_completed_at, guide_completed_version)
    VALUES (p_auth_user_id, v_clean_email, v_clean_name, 'Asia/Ho_Chi_Minh', NULL, 0)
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
    v_ledger.onboarding_completed_at,
    COALESCE(v_ledger.guide_completed_version, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_auth_ledger(uuid, text, text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.get_app_bootstrap_rpc(
  p_token_hash text,
  p_week_start date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_week_start_day smallint;
  v_today date;
  v_offset int;
  v_ledger RECORD;
  v_presets jsonb;
  v_week jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);
  SELECT email, auth_user_id, onboarding_completed_at, week_start_day, guide_completed_version INTO v_ledger
  FROM public.ledgers WHERE id = v_sess.ledger_id;
  v_week_start_day := COALESCE(v_ledger.week_start_day, 1);
  IF p_week_start IS NULL THEN
    v_today := (now() AT TIME ZONE v_sess.timezone)::date;
    v_offset := (EXTRACT(ISODOW FROM v_today)::int - v_week_start_day + 7) % 7;
    p_week_start := v_today - v_offset;
  END IF;
  v_week := public._ledger_week_dashboard(v_sess.ledger_id, p_week_start, v_week_start_day);

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', qp.id, 'type', qp.type, 'amount', qp.amount::text,
    'note', qp.note, 'sortOrder', qp.sort_order,
    'category', jsonb_build_object(
      'id', c.id, 'name', c.name, 'icon', c.icon, 'color', c.color,
      'kind', c.kind, 'systemKey', c.system_key, 'isDefault', c.is_default
    )
  ) ORDER BY qp.sort_order ASC, qp.created_at ASC), '[]'::jsonb)
  INTO v_presets
  FROM public.quick_presets qp
  JOIN public.categories c ON c.id = qp.category_id AND c.ledger_id = qp.ledger_id
  WHERE qp.ledger_id = v_sess.ledger_id;

  RETURN jsonb_build_object(
    'me', jsonb_build_object(
      'ledger', jsonb_build_object(
        'id', v_sess.ledger_id, 'displayName', v_sess.display_name,
        'email', v_ledger.email, 'timezone', v_sess.timezone,
        'weekStartDay', v_week_start_day,
        'hasEmailAuth', v_ledger.auth_user_id IS NOT NULL AND COALESCE(v_ledger.email, '') <> '',
        'needsOnboarding', v_ledger.onboarding_completed_at IS NULL,
        'guideCompletedVersion', COALESCE(v_ledger.guide_completed_version, 0)
      ),
      'device', jsonb_build_object(
        'id', v_sess.session_id, 'deviceName', v_sess.device_name,
        'createdAt', v_sess.created_at, 'lastSeenAt', v_sess.last_seen_at,
        'expiresAt', v_sess.expires_at
      )
    ),
    'week', v_week,
    'savingsGoals', public._ledger_savings_summary(v_sess.ledger_id),
    'quickPresets', v_presets
  );
END;
$$;
