-- User Feedback & Private Attachments System (Capa Feedback V1)
-- Stores user feedback entries without collecting any financial/transaction data.
-- RLS is enabled with zero public policies; all access goes through server API routes.

CREATE TABLE IF NOT EXISTS public.feedbacks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NULL REFERENCES public.ledgers(id) ON DELETE SET NULL,
  contact_email text NOT NULL CHECK (char_length(btrim(contact_email)) BETWEEN 3 AND 254),
  topic text NOT NULL CHECK (topic IN ('bug', 'data', 'feature', 'other')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 1000),
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (
    jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) <= 3
  ),
  platform text NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android', 'ios')),
  app_version text NULL CHECK (app_version IS NULL OR char_length(app_version) <= 40),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  ip_hash text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedbacks_created_at
  ON public.feedbacks (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedbacks_status_created_at
  ON public.feedbacks (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedbacks_ledger_created_at
  ON public.feedbacks (ledger_id, created_at DESC)
  WHERE ledger_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_feedbacks_ip_created_at
  ON public.feedbacks (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;

ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.feedbacks FROM PUBLIC;
REVOKE ALL ON public.feedbacks FROM anon, authenticated;
GRANT ALL ON public.feedbacks TO service_role;

-- Private storage bucket for feedback screenshots (max 5 MB, PNG/JPG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'feedback-attachments',
  'feedback-attachments',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];
