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
  v_week_end date;
  v_prev_start date;
  v_prev_end date;
  v_budget RECORD;
  v_has_budget boolean := false;
  v_opening bigint := 0;
  v_opening_note text := NULL;
  v_prev_opening bigint := 0;
  v_prev_has_data boolean := false;
  v_prev_income bigint := 0;
  v_prev_expense bigint := 0;
  v_suggested_carry bigint := NULL;
  v_txs jsonb;
  v_cats jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  IF EXTRACT(ISODOW FROM p_week_start) <> 1 THEN
    RAISE EXCEPTION 'INVALID_WEEK_START';
  END IF;

  v_week_end := p_week_start + 6;

  SELECT opening_amount, note INTO v_budget
  FROM public.weekly_budgets
  WHERE ledger_id = v_sess.ledger_id AND week_start = p_week_start;

  IF FOUND THEN
    v_has_budget := true;
    v_opening := v_budget.opening_amount;
    v_opening_note := v_budget.note;
  ELSE
    v_prev_start := p_week_start - 7;
    v_prev_end := p_week_start - 1;

    SELECT opening_amount INTO v_prev_opening
    FROM public.weekly_budgets
    WHERE ledger_id = v_sess.ledger_id AND week_start = v_prev_start;

    IF FOUND THEN
      v_prev_has_data := true;
    ELSE
      v_prev_opening := 0;
    END IF;

    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0),
      (COUNT(*) > 0)
    INTO v_prev_income, v_prev_expense, v_prev_has_data
    FROM public.transactions
    WHERE ledger_id = v_sess.ledger_id
      AND occurred_on >= v_prev_start
      AND occurred_on <= v_prev_end;

    IF v_prev_has_data OR v_prev_opening > 0 THEN
      IF (v_prev_opening + v_prev_income - v_prev_expense) > 0 THEN
        v_suggested_carry := v_prev_opening + v_prev_income - v_prev_expense;
      END IF;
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
  WHERE t.ledger_id = v_sess.ledger_id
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
  WHERE c.ledger_id = v_sess.ledger_id
    AND c.is_archived = false;

  RETURN jsonb_build_object(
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

CREATE OR REPLACE FUNCTION public.get_app_bootstrap_rpc(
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
  v_ledger RECORD;
  v_presets jsonb;
  v_week jsonb;
  v_week_end date;
  v_prev_start date;
  v_prev_end date;
  v_budget RECORD;
  v_has_budget boolean := false;
  v_opening bigint := 0;
  v_opening_note text := NULL;
  v_prev_opening bigint := 0;
  v_prev_has_data boolean := false;
  v_prev_income bigint := 0;
  v_prev_expense bigint := 0;
  v_suggested_carry bigint := NULL;
  v_txs jsonb;
  v_cats jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  SELECT email, onboarding_completed_at INTO v_ledger
  FROM public.ledgers WHERE id = v_sess.ledger_id;

  IF EXTRACT(ISODOW FROM p_week_start) <> 1 THEN
    RAISE EXCEPTION 'INVALID_WEEK_START';
  END IF;

  v_week_end := p_week_start + 6;

  SELECT opening_amount, note INTO v_budget
  FROM public.weekly_budgets
  WHERE ledger_id = v_sess.ledger_id AND week_start = p_week_start;

  IF FOUND THEN
    v_has_budget := true;
    v_opening := v_budget.opening_amount;
    v_opening_note := v_budget.note;
  ELSE
    v_prev_start := p_week_start - 7;
    v_prev_end := p_week_start - 1;

    SELECT opening_amount INTO v_prev_opening
    FROM public.weekly_budgets
    WHERE ledger_id = v_sess.ledger_id AND week_start = v_prev_start;

    IF FOUND THEN
      v_prev_has_data := true;
    ELSE
      v_prev_opening := 0;
    END IF;

    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0),
      (COUNT(*) > 0)
    INTO v_prev_income, v_prev_expense, v_prev_has_data
    FROM public.transactions
    WHERE ledger_id = v_sess.ledger_id
      AND occurred_on >= v_prev_start
      AND occurred_on <= v_prev_end;

    IF v_prev_has_data OR v_prev_opening > 0 THEN
      IF (v_prev_opening + v_prev_income - v_prev_expense) > 0 THEN
        v_suggested_carry := v_prev_opening + v_prev_income - v_prev_expense;
      END IF;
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
  WHERE t.ledger_id = v_sess.ledger_id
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
  WHERE c.ledger_id = v_sess.ledger_id
    AND c.is_archived = false;

  v_week := jsonb_build_object(
    'weekStart', to_char(p_week_start, 'YYYY-MM-DD'),
    'weekEnd', to_char(v_week_end, 'YYYY-MM-DD'),
    'openingAmount', v_opening::text,
    'openingNote', v_opening_note,
    'hasOpeningBudget', v_has_budget,
    'suggestedCarryOver', CASE WHEN v_suggested_carry IS NULL THEN NULL ELSE v_suggested_carry::text END,
    'transactions', v_txs,
    'categories', v_cats
  );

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

REVOKE ALL ON FUNCTION public.get_app_bootstrap_rpc(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_app_bootstrap_rpc(text, date) TO service_role;
