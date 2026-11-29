-- =============================================================
-- Migration 095: 'Great Teammate' cheer type (Neon only)
--
-- Owner, 2026-11-29: a seventh cheer for a good partner (encouraging, talks it through, covers for you).
-- Same shape as 031 (solid_effort): a cheer_types row, a counter column on player_cheer_stats, and the
-- stats trigger extended with the new slug. The trigger body is the live one (SET search_path, EXCLUDED
-- upsert) plus the new column, not migration 036's older text.
-- =============================================================

INSERT INTO public.cheer_types (slug, name, emoji) VALUES
  ('great_teammate', 'Great Teammate', '🫶');

ALTER TABLE public.player_cheer_stats
  ADD COLUMN great_teammate_received INT NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.update_cheer_stats_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_slug TEXT;
BEGIN
  SELECT slug INTO v_slug FROM public.cheer_types WHERE id = NEW.cheer_type_id;
  INSERT INTO public.player_cheer_stats (player_id, cheers_given)
  VALUES (NEW.giver_id, 1)
  ON CONFLICT (player_id) DO UPDATE SET
    cheers_given = player_cheer_stats.cheers_given + 1,
    updated_at   = now();
  INSERT INTO public.player_cheer_stats (
    player_id, cheers_received,
    offense_received, defense_received, technique_received,
    movement_received, good_sport_received, solid_effort_received, great_teammate_received
  )
  VALUES (
    NEW.receiver_id, 1,
    CASE WHEN v_slug = 'offense'        THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'defense'        THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'technique'      THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'movement'       THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'good_sport'     THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'solid_effort'   THEN 1 ELSE 0 END,
    CASE WHEN v_slug = 'great_teammate' THEN 1 ELSE 0 END
  )
  ON CONFLICT (player_id) DO UPDATE SET
    cheers_received          = player_cheer_stats.cheers_received + 1,
    offense_received         = player_cheer_stats.offense_received         + EXCLUDED.offense_received,
    defense_received         = player_cheer_stats.defense_received         + EXCLUDED.defense_received,
    technique_received       = player_cheer_stats.technique_received       + EXCLUDED.technique_received,
    movement_received        = player_cheer_stats.movement_received        + EXCLUDED.movement_received,
    good_sport_received      = player_cheer_stats.good_sport_received      + EXCLUDED.good_sport_received,
    solid_effort_received    = player_cheer_stats.solid_effort_received    + EXCLUDED.solid_effort_received,
    great_teammate_received  = player_cheer_stats.great_teammate_received  + EXCLUDED.great_teammate_received,
    updated_at               = now();
  RETURN NEW;
END;
$$;
