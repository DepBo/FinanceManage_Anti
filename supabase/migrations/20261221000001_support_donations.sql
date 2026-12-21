-- Automatic User Support / Donation Verification via SePay Webhook
-- Stores verified incoming bank transfers matched by each ledger's 6-char support_code (CAPA XXXXXX).

ALTER TABLE public.ledgers
  ADD COLUMN IF NOT EXISTS support_code text NULL,
  ADD COLUMN IF NOT EXISTS supporter_since timestamptz NULL,
  ADD COLUMN IF NOT EXISTS supporter_total_vnd bigint NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ledgers_support_code
  ON public.ledgers (support_code)
  WHERE support_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.support_donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NULL REFERENCES public.ledgers(id) ON DELETE SET NULL,
  support_code text NULL,
  sepay_tx_id bigint NOT NULL UNIQUE,
  amount bigint NOT NULL CHECK (amount > 0),
  gateway text NULL,
  content text NULL,
  reference_code text NULL,
  transferred_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_donations_ledger_created
  ON public.support_donations (ledger_id, created_at DESC)
  WHERE ledger_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_support_donations_created
  ON public.support_donations (created_at DESC);

ALTER TABLE public.support_donations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.support_donations FROM anon, authenticated;
