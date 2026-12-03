-- Animal Island Finance (V1) Core Schema
-- All monetary amounts are stored as exact integer VND (BIGINT) with explicit bounds.
-- Row-Level Security is enabled on every table with zero public policies; all access goes through
-- verified per-device sessions on the server using the service_role key.

CREATE TABLE public.ledgers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 60),
  timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  recovery_code_lookup text NOT NULL UNIQUE,
  recovery_code_hash text NOT NULL,
  recovery_code_rotated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.device_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  device_name text NOT NULL CHECK (char_length(btrim(device_name)) BETWEEN 1 AND 100),
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '180 days'),
  revoked_at timestamptz NULL,
  revoked_by_session_id uuid NULL REFERENCES public.device_sessions(id) ON DELETE SET NULL
);

CREATE INDEX idx_device_sessions_ledger_created
  ON public.device_sessions (ledger_id, created_at DESC);

CREATE TABLE public.recovery_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  succeeded boolean NOT NULL DEFAULT false
);

CREATE INDEX idx_recovery_attempts_ip_time
  ON public.recovery_attempts (ip_hash, attempted_at DESC);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  kind text NOT NULL CHECK (kind IN ('expense', 'income')),
  icon text NOT NULL DEFAULT 'tag',
  color text NOT NULL DEFAULT '#4E9F68',
  is_default boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_categories_active_name
  ON public.categories (ledger_id, kind, lower(btrim(name)))
  WHERE is_archived = false;

CREATE INDEX idx_categories_ledger_kind_sort
  ON public.categories (ledger_id, kind, sort_order);

CREATE TABLE public.weekly_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  week_start date NOT NULL CHECK (EXTRACT(ISODOW FROM week_start) = 1),
  opening_amount bigint NOT NULL CHECK (opening_amount >= 0 AND opening_amount <= 1000000000000),
  note text NULL CHECK (note IS NULL OR char_length(note) <= 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ledger_id, week_start)
);

CREATE TABLE public.recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  amount bigint NOT NULL CHECK (amount >= 1 AND amount <= 1000000000000),
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  start_month text NOT NULL CHECK (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  stopped_from_month text NULL CHECK (
    stopped_from_month IS NULL
    OR (stopped_from_month ~ '^\d{4}-(0[1-9]|1[0-2])$' AND stopped_from_month >= start_month)
  ),
  is_active boolean NOT NULL DEFAULT true,
  note text NULL CHECK (note IS NULL OR char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_recurring_bills_ledger_active
  ON public.recurring_bills (ledger_id, is_active);
CREATE INDEX idx_recurring_bills_category
  ON public.recurring_bills (category_id);

CREATE TABLE public.bill_occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  bill_id uuid NOT NULL REFERENCES public.recurring_bills(id) ON DELETE CASCADE,
  billing_month text NOT NULL CHECK (billing_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  title_snapshot text NOT NULL CHECK (char_length(btrim(title_snapshot)) BETWEEN 1 AND 120),
  category_id_snapshot uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  amount_snapshot bigint NOT NULL CHECK (amount_snapshot >= 1 AND amount_snapshot <= 1000000000000),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'skipped')),
  paid_at timestamptz NULL,
  transaction_id uuid NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bill_id, billing_month)
);

CREATE INDEX idx_bill_occurrences_ledger_month
  ON public.bill_occurrences (ledger_id, billing_month, due_date);
CREATE INDEX idx_bill_occurrences_category
  ON public.bill_occurrences (category_id_snapshot);

CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('expense', 'income')),
  amount bigint NOT NULL CHECK (amount >= 1 AND amount <= 1000000000000),
  occurred_on date NOT NULL,
  note text NULL CHECK (note IS NULL OR char_length(note) <= 240),
  bill_occurrence_id uuid NULL UNIQUE REFERENCES public.bill_occurrences(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bill_occurrences
  ADD CONSTRAINT fk_bill_occurrences_transaction
  FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE SET NULL;

CREATE INDEX idx_transactions_ledger_date
  ON public.transactions (ledger_id, occurred_on DESC, created_at DESC);
CREATE INDEX idx_transactions_category
  ON public.transactions (category_id);

-- Atomic pay-once RPC for V1 recurring bill occurrences (row-level FOR UPDATE prevents double-pay)
CREATE OR REPLACE FUNCTION public.pay_bill_occurrence(
  p_ledger_id uuid,
  p_occurrence_id uuid,
  p_occurred_on date
)
RETURNS TABLE (occurrence_id uuid, transaction_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_occ public.bill_occurrences%ROWTYPE;
  v_tx_id uuid;
BEGIN
  SELECT * INTO v_occ
  FROM public.bill_occurrences
  WHERE id = p_occurrence_id AND ledger_id = p_ledger_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'OCCURRENCE_NOT_FOUND';
  END IF;

  IF v_occ.status = 'paid' THEN
    RAISE EXCEPTION 'ALREADY_PAID';
  END IF;

  IF v_occ.status <> 'pending' THEN
    RAISE EXCEPTION 'OCCURRENCE_NOT_PAYABLE';
  END IF;

  INSERT INTO public.transactions (
    ledger_id,
    category_id,
    type,
    amount,
    occurred_on,
    note,
    bill_occurrence_id
  )
  VALUES (
    p_ledger_id,
    v_occ.category_id_snapshot,
    'expense',
    v_occ.amount_snapshot,
    p_occurred_on,
    'Khoản cố định (' || v_occ.billing_month || '): ' || v_occ.title_snapshot,
    v_occ.id
  )
  RETURNING id INTO v_tx_id;

  UPDATE public.bill_occurrences
  SET status = 'paid',
      paid_at = now(),
      transaction_id = v_tx_id
  WHERE id = v_occ.id;

  RETURN QUERY SELECT v_occ.id, v_tx_id;
END;
$$;

-- Atomic undo payment RPC for bill occurrences
CREATE OR REPLACE FUNCTION public.unpay_bill_occurrence(
  p_ledger_id uuid,
  p_occurrence_id uuid
)
RETURNS TABLE (occurrence_id uuid, deleted_transaction_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_occ public.bill_occurrences%ROWTYPE;
BEGIN
  SELECT * INTO v_occ
  FROM public.bill_occurrences
  WHERE id = p_occurrence_id AND ledger_id = p_ledger_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'OCCURRENCE_NOT_FOUND';
  END IF;

  IF v_occ.status <> 'paid' THEN
    RAISE EXCEPTION 'NOT_PAID';
  END IF;

  UPDATE public.bill_occurrences
  SET status = 'pending',
      paid_at = NULL,
      transaction_id = NULL
  WHERE id = v_occ.id;

  IF v_occ.transaction_id IS NOT NULL THEN
    DELETE FROM public.transactions
    WHERE id = v_occ.transaction_id AND ledger_id = p_ledger_id;
  END IF;

  RETURN QUERY SELECT v_occ.id, v_occ.transaction_id;
END;
$$;

-- Lock down all tables via RLS with default-deny for anon and authenticated
ALTER TABLE public.ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.pay_bill_occurrence(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.unpay_bill_occurrence(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pay_bill_occurrence(uuid, uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.unpay_bill_occurrence(uuid, uuid) TO service_role;
