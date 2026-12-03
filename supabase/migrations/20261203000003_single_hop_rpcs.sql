-- Single-hop Postgres RPCs for Animal Island Finance
-- Each RPC verifies active per-device session (revoked_at IS NULL AND expires_at > now())
-- inside the same DB round-trip, preserving immediate device revocation while cutting 4-6 hops to 1 hop.

CREATE OR REPLACE FUNCTION public._assert_active_session(p_token_hash text)
RETURNS TABLE (
  session_id uuid,
  ledger_id uuid,
  display_name text,
  timezone text,
  device_name text,
  created_at timestamptz,
  last_seen_at timestamptz,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row RECORD;
BEGIN
  SELECT
    ds.id,
    ds.ledger_id,
    l.display_name,
    l.timezone,
    ds.device_name,
    ds.created_at,
    ds.last_seen_at,
    ds.expires_at,
    ds.revoked_at
  INTO v_row
  FROM public.device_sessions ds
  JOIN public.ledgers l ON l.id = ds.ledger_id
  WHERE ds.token_hash = p_token_hash;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF v_row.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'SESSION_REVOKED';
  END IF;

  IF v_row.expires_at <= now() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED';
  END IF;

  IF v_row.last_seen_at < now() - interval '5 minutes' THEN
    UPDATE public.device_sessions
    SET last_seen_at = now()
    WHERE id = v_row.id;
    v_row.last_seen_at := now();
  END IF;

  RETURN QUERY SELECT
    v_row.id,
    v_row.ledger_id,
    v_row.display_name,
    v_row.timezone,
    v_row.device_name,
    v_row.created_at,
    v_row.last_seen_at,
    v_row.expires_at;
END;
$$;

-- Helper: idempotent catch-up inside Postgres (0 extra network hops)
CREATE OR REPLACE FUNCTION public._ensure_bill_occurrences_up_to(
  p_ledger_id uuid,
  p_target_month text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bill RECORD;
  v_target_date date;
  v_start_date date;
  v_upper_date date;
  v_stop_date date;
  v_cursor date;
  v_months_count int;
  v_month_str text;
  v_last_day int;
  v_due_date date;
BEGIN
  v_target_date := to_date(p_target_month || '-01', 'YYYY-MM-DD');

  FOR v_bill IN
    SELECT id, category_id, title, amount, due_day, start_month, stopped_from_month
    FROM public.recurring_bills
    WHERE ledger_id = p_ledger_id
      AND start_month <= p_target_month
  LOOP
    v_start_date := to_date(v_bill.start_month || '-01', 'YYYY-MM-DD');
    v_upper_date := v_target_date;

    IF v_bill.stopped_from_month IS NOT NULL THEN
      IF v_bill.stopped_from_month <= v_bill.start_month THEN
        CONTINUE;
      END IF;
      v_stop_date := (to_date(v_bill.stopped_from_month || '-01', 'YYYY-MM-DD') - interval '1 month')::date;
      IF v_stop_date < v_upper_date THEN
        v_upper_date := v_stop_date;
      END IF;
    END IF;

    IF v_upper_date < v_start_date THEN
      CONTINUE;
    END IF;

    v_cursor := v_start_date;
    v_months_count := 0;

    WHILE v_cursor <= v_upper_date AND v_months_count < 60 LOOP
      v_month_str := to_char(v_cursor, 'YYYY-MM');
      v_last_day := EXTRACT(DAY FROM (v_cursor + interval '1 month - 1 day'))::int;
      v_due_date := (v_cursor + (LEAST(v_bill.due_day, v_last_day) - 1))::date;

      INSERT INTO public.bill_occurrences (
        ledger_id,
        bill_id,
        billing_month,
        title_snapshot,
        category_id_snapshot,
        amount_snapshot,
        due_date
      )
      VALUES (
        p_ledger_id,
        v_bill.id,
        v_month_str,
        v_bill.title,
        v_bill.category_id,
        v_bill.amount,
        v_due_date
      )
      ON CONFLICT (bill_id, billing_month) DO NOTHING;

      v_cursor := (v_cursor + interval '1 month')::date;
      v_months_count := v_months_count + 1;
    END LOOP;
  END LOOP;
END;
$$;

-- 1-hop Week Dashboard RPC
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
        'kind', c.kind
      )
    )
    ORDER BY t.occurred_on DESC, t.created_at DESC
  ), '[]'::jsonb)
  INTO v_txs
  FROM public.transactions t
  JOIN public.categories c ON c.id = t.category_id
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

-- 1-hop Create Transaction RPC
CREATE OR REPLACE FUNCTION public.create_transaction_rpc(
  p_token_hash text,
  p_type text,
  p_amount bigint,
  p_category_id uuid,
  p_occurred_on date,
  p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_cat RECORD;
  v_tx RECORD;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  SELECT id, name, icon, color, kind, is_archived
  INTO v_cat
  FROM public.categories
  WHERE id = p_category_id AND ledger_id = v_sess.ledger_id;

  IF NOT FOUND OR v_cat.is_archived THEN
    RAISE EXCEPTION 'CATEGORY_NOT_FOUND';
  END IF;

  IF v_cat.kind <> p_type THEN
    RAISE EXCEPTION 'CATEGORY_KIND_MISMATCH';
  END IF;

  INSERT INTO public.transactions (
    ledger_id, category_id, type, amount, occurred_on, note
  )
  VALUES (
    v_sess.ledger_id, v_cat.id, p_type, p_amount, p_occurred_on, p_note
  )
  RETURNING id, type, amount, occurred_on, note, bill_occurrence_id, created_at
  INTO v_tx;

  RETURN jsonb_build_object(
    'id', v_tx.id,
    'type', v_tx.type,
    'amount', v_tx.amount::text,
    'occurredOn', to_char(v_tx.occurred_on, 'YYYY-MM-DD'),
    'note', v_tx.note,
    'billOccurrenceId', v_tx.bill_occurrence_id,
    'createdAt', v_tx.created_at,
    'category', jsonb_build_object(
      'id', v_cat.id,
      'name', v_cat.name,
      'icon', v_cat.icon,
      'color', v_cat.color,
      'kind', v_cat.kind
    )
  );
END;
$$;

-- 1-hop Monthly Bills RPC (auth + catch-up + occurrences + rules + categories)
CREATE OR REPLACE FUNCTION public.get_monthly_bills_rpc(
  p_token_hash text,
  p_month text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_occs jsonb;
  v_rules jsonb;
  v_cats jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  IF p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'INVALID_MONTH';
  END IF;

  PERFORM public._ensure_bill_occurrences_up_to(v_sess.ledger_id, p_month);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'billId', o.bill_id,
      'billingMonth', o.billing_month,
      'title', o.title_snapshot,
      'amount', o.amount_snapshot::text,
      'dueDate', to_char(o.due_date, 'YYYY-MM-DD'),
      'status', o.status,
      'paidAt', o.paid_at,
      'transactionId', o.transaction_id,
      'category', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'icon', c.icon,
        'color', c.color
      )
    )
    ORDER BY o.due_date ASC, o.created_at ASC
  ), '[]'::jsonb)
  INTO v_occs
  FROM public.bill_occurrences o
  JOIN public.categories c ON c.id = o.category_id_snapshot
  WHERE o.ledger_id = v_sess.ledger_id
    AND o.billing_month = p_month;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', b.id,
      'title', b.title,
      'amount', b.amount::text,
      'dueDay', b.due_day,
      'startMonth', b.start_month,
      'stoppedFromMonth', b.stopped_from_month,
      'isActive', b.is_active,
      'note', b.note,
      'category', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'icon', c.icon,
        'color', c.color
      )
    )
    ORDER BY b.is_active DESC, b.due_day ASC
  ), '[]'::jsonb)
  INTO v_rules
  FROM public.recurring_bills b
  JOIN public.categories c ON c.id = b.category_id
  WHERE b.ledger_id = v_sess.ledger_id;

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
    'month', p_month,
    'occurrences', v_occs,
    'rules', v_rules,
    'categories', v_cats
  );
END;
$$;

-- 1-hop Monthly Report RPC
CREATE OR REPLACE FUNCTION public.get_monthly_report_rpc(
  p_token_hash text,
  p_month text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_cur_start date;
  v_cur_end date;
  v_prev_start date;
  v_prev_end date;
  v_prev_month text;
  v_cur_txs jsonb;
  v_prev_txs jsonb;
  v_occs jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  IF p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'INVALID_MONTH';
  END IF;

  v_cur_start := to_date(p_month || '-01', 'YYYY-MM-DD');
  v_cur_end := (v_cur_start + interval '1 month - 1 day')::date;
  v_prev_start := (v_cur_start - interval '1 month')::date;
  v_prev_end := (v_cur_start - interval '1 day')::date;
  v_prev_month := to_char(v_prev_start, 'YYYY-MM');

  PERFORM public._ensure_bill_occurrences_up_to(v_sess.ledger_id, p_month);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'type', t.type,
      'amount', t.amount::text,
      'occurred_on', to_char(t.occurred_on, 'YYYY-MM-DD'),
      'categories', jsonb_build_object('id', c.id, 'name', c.name, 'icon', c.icon, 'color', c.color)
    )
  ), '[]'::jsonb)
  INTO v_cur_txs
  FROM public.transactions t
  JOIN public.categories c ON c.id = t.category_id
  WHERE t.ledger_id = v_sess.ledger_id
    AND t.occurred_on >= v_cur_start
    AND t.occurred_on <= v_cur_end;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'type', t.type,
      'amount', t.amount::text,
      'occurred_on', to_char(t.occurred_on, 'YYYY-MM-DD'),
      'categories', jsonb_build_object('id', c.id, 'name', c.name, 'icon', c.icon, 'color', c.color)
    )
  ), '[]'::jsonb)
  INTO v_prev_txs
  FROM public.transactions t
  JOIN public.categories c ON c.id = t.category_id
  WHERE t.ledger_id = v_sess.ledger_id
    AND t.occurred_on >= v_prev_start
    AND t.occurred_on <= v_prev_end;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'status', o.status,
      'amount_snapshot', o.amount_snapshot::text
    )
  ), '[]'::jsonb)
  INTO v_occs
  FROM public.bill_occurrences o
  WHERE o.ledger_id = v_sess.ledger_id
    AND o.billing_month = p_month;

  RETURN jsonb_build_object(
    'month', p_month,
    'previousMonth', v_prev_month,
    'curRows', v_cur_txs,
    'prevRows', v_prev_txs,
    'occs', v_occs
  );
END;
$$;

-- 1-hop Weekly Report RPC
CREATE OR REPLACE FUNCTION public.get_weekly_report_rpc(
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
  v_opening bigint := 0;
  v_txs jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  IF EXTRACT(ISODOW FROM p_week_start) <> 1 THEN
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
  JOIN public.categories c ON c.id = t.category_id
  WHERE t.ledger_id = v_sess.ledger_id
    AND t.occurred_on >= p_week_start
    AND t.occurred_on <= v_week_end;

  RETURN jsonb_build_object(
    'weekStart', to_char(p_week_start, 'YYYY-MM-DD'),
    'weekEnd', to_char(v_week_end, 'YYYY-MM-DD'),
    'openingAmount', v_opening::text,
    'rows', v_txs
  );
END;
$$;

-- 1-hop Devices List RPC
CREATE OR REPLACE FUNCTION public.get_devices_rpc(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sess RECORD;
  v_devices jsonb;
BEGIN
  SELECT * INTO v_sess FROM public._assert_active_session(p_token_hash);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', d.id,
      'deviceName', d.device_name,
      'createdAt', d.created_at,
      'lastSeenAt', d.last_seen_at,
      'expiresAt', d.expires_at,
      'revokedAt', d.revoked_at,
      'isCurrent', (d.id = v_sess.session_id)
    )
    ORDER BY d.created_at DESC
  ), '[]'::jsonb)
  INTO v_devices
  FROM public.device_sessions d
  WHERE d.ledger_id = v_sess.ledger_id;

  RETURN jsonb_build_object('devices', v_devices);
END;
$$;

-- Lock down all new functions strictly to service_role
REVOKE ALL ON FUNCTION public._assert_active_session(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._ensure_bill_occurrences_up_to(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_week_summary_rpc(text, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_transaction_rpc(text, text, bigint, uuid, date, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_monthly_bills_rpc(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_monthly_report_rpc(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_weekly_report_rpc(text, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_devices_rpc(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public._assert_active_session(text) TO service_role;
GRANT EXECUTE ON FUNCTION public._ensure_bill_occurrences_up_to(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_week_summary_rpc(text, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_transaction_rpc(text, text, bigint, uuid, date, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_monthly_bills_rpc(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_monthly_report_rpc(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_weekly_report_rpc(text, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_devices_rpc(text) TO service_role;
