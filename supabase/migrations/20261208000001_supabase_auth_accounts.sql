-- Add Supabase Auth user link and email to ledgers for Email/Password + Google OAuth accounts.
-- Recovery code columns become nullable for new Supabase Auth accounts while keeping legacy rows valid.

ALTER TABLE public.ledgers
  ADD COLUMN IF NOT EXISTS auth_user_id uuid NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS email text NULL;

ALTER TABLE public.ledgers
  ALTER COLUMN recovery_code_lookup DROP NOT NULL,
  ALTER COLUMN recovery_code_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ledgers_auth_user_id
  ON public.ledgers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ledgers_email_lower
  ON public.ledgers (lower(email))
  WHERE email IS NOT NULL;
