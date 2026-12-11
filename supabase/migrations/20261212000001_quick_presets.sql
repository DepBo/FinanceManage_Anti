-- Quick transaction presets ("Chi tiêu nhanh") synced per ledger across Web & Mobile.

CREATE TABLE public.quick_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledgers(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'expense' CHECK (type IN ('expense', 'income')),
  amount bigint NOT NULL CHECK (amount >= 1 AND amount <= 1000000000000),
  note text NULL CHECK (note IS NULL OR char_length(note) <= 120),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_quick_presets_ledger_sort
  ON public.quick_presets (ledger_id, sort_order, created_at);

CREATE INDEX idx_quick_presets_category
  ON public.quick_presets (category_id);

-- Lock down via RLS with default-deny for anon and authenticated; API accesses via service_role.
ALTER TABLE public.quick_presets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.quick_presets FROM anon, authenticated;
GRANT ALL ON TABLE public.quick_presets TO service_role;
