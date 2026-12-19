ALTER TABLE public.matches
ADD COLUMN IF NOT EXISTS mvp_player_id uuid;

CREATE INDEX IF NOT EXISTS idx_matches_mvp_player_id ON public.matches(mvp_player_id);