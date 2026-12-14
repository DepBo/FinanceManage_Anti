CREATE TABLE IF NOT EXISTS public.savings_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  icon text NOT NULL DEFAULT 'piggy-bank' CHECK (char_length(btrim(icon)) BETWEEN 1 AND 32),
  color text NOT NULL DEFAULT '#E8A838' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  target_amount bigint CHECK (target_amount BETWEEN 1 AND 1000000000000),
  is_default boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  sort_order integer NOT NULL DEFAULT 100 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_default OR (status = 'active' AND target_amount IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS savings_goals_one_default_per_ledger
  ON public.savings_goals(ledger_id) WHERE is_default;
CREATE INDEX IF NOT EXISTS savings_goals_ledger ON public.savings_goals(ledger_id);
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.savings_goals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.savings_goals TO service_role;

ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS system_key text
  CHECK (system_key <> 'piggy_bank' OR (kind = 'expense' AND NOT is_archived AND is_default));
CREATE UNIQUE INDEX IF NOT EXISTS categories_system_key_per_ledger
  ON public.categories(ledger_id, system_key) WHERE system_key IS NOT NULL;

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS savings_goal_id uuid
  REFERENCES public.savings_goals(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS transactions_ledger_savings_goal
  ON public.transactions(ledger_id, savings_goal_id) WHERE savings_goal_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.ensure_piggy_bank_setup(p_ledger_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.savings_goals(ledger_id,title,is_default,sort_order)
    VALUES (p_ledger_id,'Heo đất chung',true,0) ON CONFLICT DO NOTHING;

  IF NOT EXISTS (SELECT FROM public.categories WHERE ledger_id = p_ledger_id AND system_key = 'piggy_bank') THEN
    -- Adopt an existing active namesake without rewriting historical transactions.
    INSERT INTO public.categories(ledger_id,name,kind,icon,color,is_default,system_key,sort_order)
      VALUES (p_ledger_id,'Heo đất','expense','piggy-bank','#E8A838',true,'piggy_bank',0)
    ON CONFLICT (ledger_id,kind,lower(btrim(name))) WHERE is_archived = false
    DO UPDATE SET name = excluded.name, icon = excluded.icon, color = excluded.color,
      is_default = true, system_key = excluded.system_key, sort_order = 0;
  END IF;
END;
$$;

-- Covers provision_auth_ledger and direct ledger creation in the same transaction.
CREATE OR REPLACE FUNCTION public._seed_piggy_bank()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.ensure_piggy_bank_setup(NEW.id);
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER seed_piggy_bank AFTER INSERT ON public.ledgers
  FOR EACH ROW EXECUTE FUNCTION public._seed_piggy_bank();
DO $$
BEGIN
  PERFORM public.ensure_piggy_bank_setup(id) FROM public.ledgers;
END;
$$;

CREATE OR REPLACE FUNCTION public._ledger_savings_summary(p_ledger_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH balances AS (
    SELECT savings_goal_id, count(*) AS n,
      greatest(0,sum(CASE WHEN type = 'expense' THEN amount ELSE -amount END)) AS saved
    FROM public.transactions
    WHERE ledger_id = p_ledger_id AND savings_goal_id IS NOT NULL
    GROUP BY savings_goal_id
  )
  SELECT jsonb_build_object(
    'totalSaved', coalesce(sum(b.saved),0)::text,
    'goals', coalesce(jsonb_agg(jsonb_build_object(
      'id',g.id, 'title',g.title, 'icon',g.icon, 'color',g.color,
      'isDefault',g.is_default, 'status',g.status, 'sortOrder',g.sort_order,
      'createdAt',g.created_at, 'updatedAt',g.updated_at,
      'targetAmount',g.target_amount::text, 'savedAmount',coalesce(b.saved,0)::text,
      'txCount',coalesce(b.n,0),
      'progressPercent',CASE WHEN g.target_amount IS NOT NULL
        THEN least(100, floor(coalesce(b.saved,0)*100/g.target_amount)) END
    ) ORDER BY g.is_default DESC, (g.status = 'active') DESC, g.sort_order, g.created_at, g.id),'[]'::jsonb)
  )
  FROM public.savings_goals g LEFT JOIN balances b ON b.savings_goal_id = g.id
  WHERE g.ledger_id = p_ledger_id AND g.status <> 'archived';
$$;

CREATE OR REPLACE FUNCTION public.get_savings_goals_rpc(p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  book uuid;
BEGIN
  SELECT ledger_id INTO book FROM public._assert_active_session(p_token_hash);
  PERFORM public.ensure_piggy_bank_setup(book);
  RETURN public._ledger_savings_summary(book);
END;
$$;

-- Lock the goal before checking funds, including for edits of withdrawals in the journal.
CREATE OR REPLACE FUNCTION public._link_savings_transaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  available numeric;
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM FROM public.savings_goals WHERE id = OLD.savings_goal_id FOR UPDATE;
    RETURN OLD;
  END IF;
  -- Respect the FK's ON DELETE SET NULL during administrative hard deletes.
  IF TG_OP = 'UPDATE' AND NEW.savings_goal_id IS NULL AND OLD.savings_goal_id IS NOT NULL
     AND NOT EXISTS (SELECT FROM public.savings_goals WHERE id = OLD.savings_goal_id) THEN
    RETURN NEW;
  END IF;
  IF NEW.type = 'expense' THEN
    IF NOT EXISTS (SELECT FROM public.categories WHERE id = NEW.category_id
        AND ledger_id = NEW.ledger_id AND system_key = 'piggy_bank') THEN
      NEW.savings_goal_id := NULL;
    ELSIF NEW.savings_goal_id IS NULL THEN
      SELECT id INTO NEW.savings_goal_id FROM public.savings_goals
        WHERE ledger_id = NEW.ledger_id AND is_default;
      IF NOT FOUND THEN RAISE EXCEPTION 'SAVINGS_GOAL_NOT_FOUND'; END IF;
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.savings_goal_id IS DISTINCT FROM NEW.savings_goal_id THEN
    PERFORM FROM public.savings_goals WHERE id IN (OLD.savings_goal_id, NEW.savings_goal_id)
      ORDER BY id FOR UPDATE;
  END IF;
  IF NEW.savings_goal_id IS NULL THEN RETURN NEW; END IF;
  PERFORM FROM public.savings_goals WHERE id = NEW.savings_goal_id
    AND ledger_id = NEW.ledger_id AND status <> 'archived' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVINGS_GOAL_NOT_FOUND'; END IF;
  IF NEW.type = 'income' AND (TG_OP = 'INSERT' OR OLD.type <> 'income'
      OR OLD.savings_goal_id IS DISTINCT FROM NEW.savings_goal_id OR NEW.amount > OLD.amount) THEN
    SELECT coalesce(sum(CASE WHEN type = 'expense' THEN amount ELSE -amount END),0)
    INTO available FROM public.transactions
    WHERE ledger_id = NEW.ledger_id AND savings_goal_id = NEW.savings_goal_id AND id <> NEW.id;
    IF NEW.amount > available THEN RAISE EXCEPTION 'INSUFFICIENT_SAVINGS'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER link_savings_transaction BEFORE INSERT OR UPDATE OR DELETE
  ON public.transactions FOR EACH ROW EXECUTE FUNCTION public._link_savings_transaction();

DROP FUNCTION IF EXISTS public.create_transaction_rpc(text,text,bigint,uuid,date,text);
CREATE OR REPLACE FUNCTION public.create_transaction_rpc(
  p_token_hash text,
  p_type text,
  p_amount bigint,
  p_category_id uuid,
  p_occurred_on date,
  p_note text,
  p_savings_goal_id uuid DEFAULT NULL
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

  SELECT id, name, icon, color, kind, is_archived, is_default, system_key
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
    ledger_id, category_id, type, amount, occurred_on, note, savings_goal_id
  )
  VALUES (
    v_sess.ledger_id, v_cat.id, p_type, p_amount, p_occurred_on, p_note, p_savings_goal_id
  )
  RETURNING id, type, amount, occurred_on, note, bill_occurrence_id, savings_goal_id, created_at
  INTO v_tx;

  RETURN jsonb_build_object(
    'id', v_tx.id,
    'type', v_tx.type,
    'amount', v_tx.amount::text,
    'occurredOn', to_char(v_tx.occurred_on, 'YYYY-MM-DD'),
    'note', v_tx.note,
    'billOccurrenceId', v_tx.bill_occurrence_id,
    'savingsGoalId', v_tx.savings_goal_id,
    'createdAt', v_tx.created_at,
    'category', jsonb_build_object(
      'id', v_cat.id,
      'name', v_cat.name,
      'icon', v_cat.icon,
      'color', v_cat.color,
      'kind', v_cat.kind,
      'systemKey', v_cat.system_key,
      'isDefault', v_cat.is_default
    )
  );
END;
$$;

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
      'savingsGoalId', t.savings_goal_id,
      'createdAt', t.created_at,
      'category', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'icon', c.icon,
        'color', c.color,
        'kind', c.kind,
        'systemKey', c.system_key,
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
      'systemKey', c.system_key,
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
        'needsOnboarding', v_ledger.onboarding_completed_at IS NULL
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

CREATE OR REPLACE FUNCTION public.save_savings_goal_rpc(p_token_hash text, p_id uuid, p_fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  book uuid;
  goal public.savings_goals;
BEGIN
  SELECT ledger_id INTO book FROM public._assert_active_session(p_token_hash);
  IF p_id IS NULL THEN
    INSERT INTO public.savings_goals(ledger_id,title,icon,color,target_amount,sort_order)
    VALUES (book,p_fields->>'title',coalesce(p_fields->>'icon','piggy-bank'),
      coalesce(p_fields->>'color','#E8A838'),(p_fields->>'targetAmount')::bigint,
      coalesce((p_fields->>'sortOrder')::integer,100)) RETURNING * INTO goal;
  ELSE
    SELECT * INTO goal FROM public.savings_goals WHERE ledger_id = book AND id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'SAVINGS_GOAL_NOT_FOUND'; END IF;
    IF goal.is_default AND (coalesce(p_fields->>'status','active') <> 'active'
        OR p_fields->>'targetAmount' IS NOT NULL OR p_fields->>'title' <> goal.title) THEN
      RAISE EXCEPTION 'CANNOT_MODIFY_DEFAULT_GOAL';
    END IF;
    UPDATE public.savings_goals SET
      title = coalesce(p_fields->>'title',title),
      icon = coalesce(p_fields->>'icon',icon),
      color = coalesce(p_fields->>'color',color),
      status = coalesce(p_fields->>'status',status),
      sort_order = coalesce((p_fields->>'sortOrder')::integer,sort_order),
      target_amount = CASE WHEN p_fields ? 'targetAmount' THEN (p_fields->>'targetAmount')::bigint ELSE target_amount END,
      updated_at = now()
    WHERE id = p_id AND ledger_id = book;
  END IF;
  RETURN jsonb_build_object('id',goal.id,'summary',public._ledger_savings_summary(book));
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_savings_rpc(
  p_token_hash text, p_id uuid, p_type text, p_amount bigint, p_occurred_on date,
  p_note text, p_mark_completed boolean
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  book uuid;
  category uuid;
  tx jsonb;
BEGIN
  SELECT ledger_id INTO book FROM public._assert_active_session(p_token_hash);
  IF p_type = 'expense' THEN
    SELECT id INTO category FROM public.categories WHERE ledger_id = book AND system_key = 'piggy_bank';
  ELSE
    SELECT id INTO category FROM public.categories WHERE ledger_id = book AND kind = 'income' AND NOT is_archived
      ORDER BY (name = 'Thu nhập khác') DESC, sort_order, created_at, id LIMIT 1;
  END IF;
  IF p_id IS NULL THEN RAISE EXCEPTION 'SAVINGS_GOAL_NOT_FOUND'; END IF;
  tx := public.create_transaction_rpc(p_token_hash,p_type,p_amount,category,p_occurred_on,p_note,p_id);
  IF p_type = 'income' AND p_mark_completed THEN
    UPDATE public.savings_goals SET status = 'completed', updated_at = now()
      WHERE ledger_id = book AND id = p_id AND NOT is_default;
  END IF;
  RETURN jsonb_build_object('transaction',tx,'summary',public._ledger_savings_summary(book));
END;
$$;

REVOKE ALL ON FUNCTION public._seed_piggy_bank() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public._link_savings_transaction() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public._ledger_savings_summary(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public._ledger_week_dashboard(uuid,date,smallint) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ensure_piggy_bank_setup(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_piggy_bank_setup(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.get_app_bootstrap_rpc(text,date) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_app_bootstrap_rpc(text,date) TO service_role;
REVOKE ALL ON FUNCTION public.get_savings_goals_rpc(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_savings_goals_rpc(text) TO service_role;
REVOKE ALL ON FUNCTION public.create_transaction_rpc(text,text,bigint,uuid,date,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_transaction_rpc(text,text,bigint,uuid,date,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.save_savings_goal_rpc(text,uuid,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_savings_goal_rpc(text,uuid,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.transfer_savings_rpc(text,uuid,text,bigint,date,text,boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.transfer_savings_rpc(text,uuid,text,bigint,date,text,boolean) TO service_role;
