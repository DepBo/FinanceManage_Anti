ALTER TABLE public.ledgers
  ADD COLUMN IF NOT EXISTS week_start_day smallint NOT NULL DEFAULT 1
  CHECK (week_start_day BETWEEN 1 AND 7);

-- Keep historical openings on their original dates.
ALTER TABLE public.weekly_budgets
  DROP CONSTRAINT IF EXISTS weekly_budgets_week_start_check;

-- Shared by both authenticated RPCs. Only the owner can invoke this helper.
CREATE OR REPLACE FUNCTION public._ledger_week_dashboard(
  p_ledger_id uuid, p_week_start date, v_week_start_day smallint
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_week_end date := p_week_start + 6;
  v_prev_start date := p_week_start - 7;
  v_budget_start date;
  v_prev_opening bigint;
  v_suggested_carry bigint;
  v_has_budget boolean;
  v_opening bigint;
  v_opening_note text;
  v_txs jsonb;
  v_cats jsonb;
BEGIN
  IF EXTRACT(ISODOW FROM p_week_start)::int IS DISTINCT FROM v_week_start_day THEN
    RAISE EXCEPTION 'INVALID_WEEK_START';
  END IF;

  SELECT opening_amount, note INTO v_opening, v_opening_note
  FROM public.weekly_budgets
  WHERE ledger_id = p_ledger_id AND week_start = p_week_start;

  v_has_budget := FOUND;
  IF NOT v_has_budget THEN
    v_opening := 0;
    -- Prefer the exact previous week, then the latest opening under an older schedule.
    SELECT week_start, opening_amount INTO v_budget_start, v_prev_opening
    FROM public.weekly_budgets
    WHERE ledger_id = p_ledger_id AND week_start BETWEEN p_week_start - 13 AND p_week_start - 1
    ORDER BY (week_start = v_prev_start) DESC, week_start DESC
    LIMIT 1;

    SELECT COALESCE(v_prev_opening, 0) +
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0)
    INTO v_suggested_carry
    FROM public.transactions
    WHERE ledger_id = p_ledger_id
      AND occurred_on >= COALESCE(v_budget_start, v_prev_start)
      AND occurred_on < p_week_start;

    IF v_suggested_carry <= 0 THEN
      v_suggested_carry := NULL;
    END IF;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', t.id,
      'type', t.type,
      'amount', t.amount::text,
      'occurredOn', to_char(t.occurred_on, 'YYYY-MM-DD'),
      'note', t.note,
      'billOccurrenceId', t.bill_occurrence_id,
      'createdAt', t.created_at,
      'category', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'icon', c.icon,
        'color', c.color,
        'kind', c.kind,
        'isDefault', c.is_default
      )
    )
    ORDER BY t.occurred_on DESC, t.created_at DESC
  ), '[]'::jsonb)
  INTO v_txs
  FROM public.transactions t
  JOIN public.categories c ON c.id = t.category_id AND c.ledger_id = t.ledger_id
  WHERE t.ledger_id = p_ledger_id
    AND t.occurred_on >= p_week_start
    AND t.occurred_on <= v_week_end;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'kind', c.kind,
      'icon', c.icon,
      'color', c.color,
      'isDefault', c.is_default,
      'isArchived', c.is_archived,
      'sortOrder', c.sort_order
    )
    ORDER BY c.kind ASC, c.sort_order ASC, c.created_at ASC
  ), '[]'::jsonb)
  INTO v_cats
  FROM public.categories c
  WHERE c.ledger_id = p_ledger_id
    AND c.is_archived = false;

  RETURN jsonb_build_object(
    'weekStartDay', v_week_start_day,
    'weekStart', to_char(p_week_start, 'YYYY-MM-DD'),
    'weekEnd', to_char(v_week_end, 'YYYY-MM-DD'),
    'openingAmount', v_opening::text,
    'openingNote', v_opening_note,
    'hasOpeningBudget', v_has_budget,
    'suggestedCarryOver', CASE WHEN v_suggested_carry IS NULL THEN NULL ELSE v_suggested_carry::text END,
    'transactions', v_txs,
    'categories', v_cats
  );
END;
$$;

REVOKE ALL ON FUNCTION public._ledger_week_dashboard(uuid, date, smallint) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_week_summary_rpc(
  p_token_hash text,
  p_week_start date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_week_start_day smallint;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);
  SELECT COALESCE(week_start_day, 1) INTO v_week_start_day
  FROM public.ledgers WHERE id = v_sess.ledger_id;
  RETURN public._ledger_week_dashboard(v_sess.ledger_id, p_week_start, v_week_start_day);
END;
$$;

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
  SELECT email, auth_user_id, onboarding_completed_at, week_start_day INTO v_ledger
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
      'kind', c.kind, 'isDefault', c.is_default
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
        'needsOnboarding', v_ledger.onboarding_completed_at IS NULL
      ),
      'device', jsonb_build_object(
        'id', v_sess.session_id, 'deviceName', v_sess.device_name,
        'createdAt', v_sess.created_at, 'lastSeenAt', v_sess.last_seen_at,
        'expiresAt', v_sess.expires_at
      )
    ),
    'week', v_week,
    'quickPresets', v_presets
  );
END;
$$;


CREATE OR REPLACE FUNCTION public.get_weekly_report_rpc(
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
  v_week_end date;
  v_opening bigint;
  v_txs jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);
  SELECT COALESCE(week_start_day, 1) INTO v_week_start_day
  FROM public.ledgers WHERE id = v_sess.ledger_id;
  IF p_week_start IS NULL THEN
    v_today := (now() AT TIME ZONE v_sess.timezone)::date;
    v_offset := (EXTRACT(ISODOW FROM v_today)::int - v_week_start_day + 7) % 7;
    p_week_start := v_today - v_offset;
  END IF;
  IF EXTRACT(ISODOW FROM p_week_start)::int IS DISTINCT FROM v_week_start_day THEN
    RAISE EXCEPTION 'INVALID_WEEK_START';
  END IF;
  v_week_end := p_week_start + 6;

  SELECT COALESCE(opening_amount, 0) INTO v_opening
  FROM public.weekly_budgets
  WHERE ledger_id = v_sess.ledger_id AND week_start = p_week_start;

  IF NOT FOUND THEN
    v_opening := 0;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'type', t.type,
      'amount', t.amount::text,
      'occurred_on', to_char(t.occurred_on, 'YYYY-MM-DD'),
      'categories', jsonb_build_object('id', c.id, 'name', c.name, 'icon', c.icon, 'color', c.color)
    )
  ), '[]'::jsonb)
  INTO v_txs
  FROM public.transactions t
  JOIN public.categories c ON c.id = t.category_id AND c.ledger_id = t.ledger_id
  WHERE t.ledger_id = v_sess.ledger_id
    AND t.occurred_on >= p_week_start
    AND t.occurred_on <= v_week_end;

  RETURN jsonb_build_object(
    'weekStartDay', v_week_start_day,
    'weekStart', to_char(p_week_start, 'YYYY-MM-DD'),
    'weekEnd', to_char(v_week_end, 'YYYY-MM-DD'),
    'openingAmount', v_opening::text,
    'rows', v_txs
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_week_summary_rpc(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_week_summary_rpc(text, date) TO service_role;
REVOKE ALL ON FUNCTION public.get_app_bootstrap_rpc(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_app_bootstrap_rpc(text, date) TO service_role;
REVOKE ALL ON FUNCTION public.get_weekly_report_rpc(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_report_rpc(text, date) TO service_role;
