-- =============================================================
-- Migration 097: up to 5 Gallery photos per player per session (Neon only)
--
-- Owner, 2026-11-30: was one photo per player per session (092's unique index). Now five. Admins stay
-- unlimited (by_admin rows are not counted and not limited).
--
-- The one-per-player index goes. The limit moves into the insert trigger, which counts the player's
-- rows (unfinished uploads included: delete one to free the slot) under a per-player advisory lock, so
-- two quick taps can't both slip past the count the way two inserts could not slip past the index.
-- Everything else in 092's guard trigger is unchanged. The limit is mirrored in the app as
-- PHOTOS_PER_PLAYER (src/lib/galleryApi.ts); change both together.
-- =============================================================

DROP INDEX public.session_photos_one_per_player;

CREATE OR REPLACE FUNCTION public.session_photos_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.by_admin := public.gallery_is_admin();
    NEW.version := 0;
    NEW.ready := false;
    NEW.created_at := now();
    IF NOT NEW.by_admin THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(NEW.session_id::text || ':' || NEW.player_id::text, 0));
      IF (SELECT count(*) FROM public.session_photos
          WHERE session_id = NEW.session_id AND player_id = NEW.player_id AND NOT by_admin) >= 5 THEN
        RAISE EXCEPTION 'photo limit: 5 per player per session' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  ELSE
    NEW.id := OLD.id;
    NEW.session_id := OLD.session_id;
    NEW.player_id := OLD.player_id;
    NEW.by_admin := OLD.by_admin;
    NEW.created_at := OLD.created_at;
    IF NEW.version < OLD.version THEN
      RAISE EXCEPTION 'version can only go up' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
