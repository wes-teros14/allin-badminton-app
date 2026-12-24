-- =============================================================
-- Migration 113: venue list (Neon only)
--
-- Owner, 2026-12-24: select the venue of a session from a list, not type it each time. The venue also selects the
-- sign in the strip on Home (temporary_files/venue-list.html).
--
-- sessions.venue (the name, as text) stays. Emails, finance, the backup file and the calendar read it, and phones
-- that still run the old build write it. The trigger keeps sessions.venue_id in step with that text, so no build has
-- to write venue_id: a name from the list links the session, all other text leaves venue_id NULL (generic sign).
--
-- Test: scripts/neon/tests/venues.sql.
-- =============================================================

CREATE TABLE public.venues (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL CHECK (name = btrim(regexp_replace(name, '\s+', ' ', 'g')) AND char_length(name) BETWEEN 1 AND 60),
  -- The picture of the sign. A venue with its own sign needs a drawing in src/lib/homeStrip/signs.ts.
  sign       TEXT NOT NULL DEFAULT 'generic' CHECK (sign IN ('generic', 'central-park', 'upper-deck')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- "upper deck" and "Upper Deck" are the same venue.
CREATE UNIQUE INDEX venues_name_key ON public.venues (lower(name));

ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "venues: signed-in read" ON public.venues
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "venues: admin insert" ON public.venues
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- No update or delete from the app: no screen does it. Only name can be set by an admin; sign stays 'generic'.
REVOKE ALL ON public.venues FROM PUBLIC, anonymous, authenticated;
GRANT SELECT, INSERT (name) ON public.venues TO authenticated;

INSERT INTO public.venues (name, sign) VALUES
  ('Gameville Central Park', 'central-park'),
  ('Upper Deck Sports Complex', 'upper-deck');

ALTER TABLE public.sessions ADD COLUMN venue_id UUID REFERENCES public.venues (id) ON DELETE SET NULL;
CREATE INDEX sessions_venue_id ON public.sessions (venue_id);

-- SECURITY DEFINER: the link must be correct for each writer, also one that cannot read venues.
CREATE FUNCTION public.link_session_venue() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.venue_id := (SELECT v.id FROM public.venues v
                    WHERE lower(v.name) = lower(btrim(regexp_replace(NEW.venue, '\s+', ' ', 'g'))));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.link_session_venue() FROM PUBLIC;

CREATE TRIGGER sessions_link_venue
  BEFORE INSERT OR UPDATE OF venue, venue_id ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.link_session_venue();

-- A venue that is added later also links the sessions that already have its name.
CREATE FUNCTION public.link_new_venue() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.sessions SET venue_id = NEW.id
   WHERE venue_id IS NULL AND lower(btrim(regexp_replace(venue, '\s+', ' ', 'g'))) = lower(NEW.name);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.link_new_venue() FROM PUBLIC;

CREATE TRIGGER venues_link_sessions
  AFTER INSERT ON public.venues
  FOR EACH ROW EXECUTE FUNCTION public.link_new_venue();

-- Sessions that exist: only names that are the same as a name in the list.
UPDATE public.sessions s SET venue_id = v.id
  FROM public.venues v WHERE lower(btrim(regexp_replace(s.venue, '\s+', ' ', 'g'))) = lower(v.name);
