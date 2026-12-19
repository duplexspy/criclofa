CREATE TABLE public.squads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID NOT NULL,
  league_id UUID,
  season TEXT NOT NULL DEFAULT 'Season 1',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(team_id, league_id, season)
);

CREATE TABLE public.squad_players (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  squad_id UUID NOT NULL REFERENCES public.squads(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(squad_id, player_id)
);

ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squad_players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read squads" ON public.squads FOR SELECT USING (true);
CREATE POLICY "Public insert squads" ON public.squads FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update squads" ON public.squads FOR UPDATE USING (true);
CREATE POLICY "Public delete squads" ON public.squads FOR DELETE USING (true);

CREATE POLICY "Public read squad_players" ON public.squad_players FOR SELECT USING (true);
CREATE POLICY "Public insert squad_players" ON public.squad_players FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update squad_players" ON public.squad_players FOR UPDATE USING (true);
CREATE POLICY "Public delete squad_players" ON public.squad_players FOR DELETE USING (true);

CREATE INDEX idx_squad_players_squad ON public.squad_players(squad_id);
CREATE INDEX idx_squad_players_player ON public.squad_players(player_id);

-- Add unique constraint on player/team/league names to prevent duplicates
ALTER TABLE public.players ADD CONSTRAINT players_name_unique UNIQUE (name);
ALTER TABLE public.teams ADD CONSTRAINT teams_name_unique UNIQUE (name);
ALTER TABLE public.leagues ADD CONSTRAINT leagues_name_unique UNIQUE (name);