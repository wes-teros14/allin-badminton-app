-- =============================================================
-- Migration 096: a free-text payment note per registration (Neon only)
--
-- Owner, 2026-11-30: wants to mark players who paid in cash. A note on the Finance page's Payment
-- Status rows ("cash", "cash, owes 50", anything).
--
-- A separate table, not a column on session_registrations: that table is readable by every player
-- and by signed-out visitors, so a column would publish "paid cash" / "owes" notes. This table is
-- staff-only (admin and moderator, who both reach /finance). `paid` stays the sole input to revenue;
-- the note is a label and changes no total.
--
-- One row per registration; clearing the note deletes the row. Rows go with the registration.
-- =============================================================

CREATE TABLE public.payment_notes (
  registration_id UUID        PRIMARY KEY REFERENCES public.session_registrations(id) ON DELETE CASCADE,
  note            TEXT        NOT NULL CHECK (char_length(btrim(note)) BETWEEN 1 AND 200),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by      UUID        REFERENCES public.profiles(id) ON DELETE SET NULL
);

ALTER TABLE public.payment_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_notes: staff all"
  ON public.payment_notes
  FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'moderator')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'moderator')));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_notes TO authenticated;
