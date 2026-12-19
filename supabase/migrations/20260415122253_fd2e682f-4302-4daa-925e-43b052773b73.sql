
-- Players table
CREATE TABLE public.players (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Teams table
CREATE TABLE public.teams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Leagues table
CREATE TABLE public.leagues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  seasons TEXT[] NOT NULL DEFAULT ARRAY['2024'],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Matches table
CREATE TABLE public.matches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  league_id UUID REFERENCES public.leagues(id) ON DELETE SET NULL,
  season TEXT NOT NULL DEFAULT '2024',
  date TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  team1_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  team2_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  innings1_batting_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  innings2_batting_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Batting entries table
CREATE TABLE public.batting_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_number INT NOT NULL CHECK (innings_number IN (1, 2)),
  player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  runs INT NOT NULL DEFAULT 0,
  balls INT NOT NULL DEFAULT 0,
  fours INT NOT NULL DEFAULT 0,
  sixes INT NOT NULL DEFAULT 0,
  dismissal TEXT NOT NULL DEFAULT 'Not Out',
  out_by_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Bowling entries table
CREATE TABLE public.bowling_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_number INT NOT NULL CHECK (innings_number IN (1, 2)),
  player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  overs NUMERIC(4,1) NOT NULL DEFAULT 0,
  maidens INT NOT NULL DEFAULT 0,
  runs_conceded INT NOT NULL DEFAULT 0,
  wickets INT NOT NULL DEFAULT 0,
  hattricks INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batting_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bowling_entries ENABLE ROW LEVEL SECURITY;

-- Public access policies (anyone can CRUD)
CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);
CREATE POLICY "Public insert players" ON public.players FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update players" ON public.players FOR UPDATE USING (true);
CREATE POLICY "Public delete players" ON public.players FOR DELETE USING (true);

CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
CREATE POLICY "Public insert teams" ON public.teams FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update teams" ON public.teams FOR UPDATE USING (true);
CREATE POLICY "Public delete teams" ON public.teams FOR DELETE USING (true);

CREATE POLICY "Public read leagues" ON public.leagues FOR SELECT USING (true);
CREATE POLICY "Public insert leagues" ON public.leagues FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update leagues" ON public.leagues FOR UPDATE USING (true);
CREATE POLICY "Public delete leagues" ON public.leagues FOR DELETE USING (true);

CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
CREATE POLICY "Public insert matches" ON public.matches FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update matches" ON public.matches FOR UPDATE USING (true);
CREATE POLICY "Public delete matches" ON public.matches FOR DELETE USING (true);

CREATE POLICY "Public read batting_entries" ON public.batting_entries FOR SELECT USING (true);
CREATE POLICY "Public insert batting_entries" ON public.batting_entries FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update batting_entries" ON public.batting_entries FOR UPDATE USING (true);
CREATE POLICY "Public delete batting_entries" ON public.batting_entries FOR DELETE USING (true);

CREATE POLICY "Public read bowling_entries" ON public.bowling_entries FOR SELECT USING (true);
CREATE POLICY "Public insert bowling_entries" ON public.bowling_entries FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update bowling_entries" ON public.bowling_entries FOR UPDATE USING (true);
CREATE POLICY "Public delete bowling_entries" ON public.bowling_entries FOR DELETE USING (true);
