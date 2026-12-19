import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Player, Team, League, Match, Squad } from '@/lib/cricket-utils';
import { generateId } from '@/lib/cricket-utils';
import { toast } from '@/hooks/use-toast';
import {
  INITIAL_PLAYERS,
  INITIAL_TEAMS,
  INITIAL_LEAGUES,
  INITIAL_MATCHES,
  INITIAL_SQUADS,
} from '@/lib/local-storage-data';

export const STORAGE_KEY = 'cricscore_local_db_v1';

export interface CricScoreDatabase {
  version: number;
  updatedAt: string;
  players: Player[];
  teams: Team[];
  leagues: League[];
  matches: Match[];
  squads: Squad[];
}

export const initialSeedDb = (): CricScoreDatabase => ({
  version: 1,
  updatedAt: new Date().toISOString(),
  players: INITIAL_PLAYERS,
  teams: INITIAL_TEAMS,
  leagues: INITIAL_LEAGUES,
  matches: INITIAL_MATCHES,
  squads: INITIAL_SQUADS,
});

const emptyDb = (): CricScoreDatabase => ({
  version: 1,
  updatedAt: new Date().toISOString(),
  players: [],
  teams: [],
  leagues: [],
  matches: [],
  squads: [],
});

export const loadLocalDb = (): CricScoreDatabase => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = initialSeedDb();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      } catch {
        // ignore
      }
      return seeded;
    }
    const parsed = JSON.parse(raw);
    const data = parsed?.data ? parsed.data : parsed;
    const db: CricScoreDatabase = {
      version: 1,
      updatedAt: data?.updatedAt || new Date().toISOString(),
      players: Array.isArray(data?.players) ? data.players : [],
      teams: Array.isArray(data?.teams) ? data.teams : [],
      leagues: Array.isArray(data?.leagues) ? data.leagues : [],
      matches: Array.isArray(data?.matches) ? data.matches : [],
      squads: Array.isArray(data?.squads) ? data.squads : [],
    };
    // If empty DB, populate with initial seeds
    if (db.matches.length === 0 && db.players.length === 0 && db.teams.length === 0) {
      const seeded = initialSeedDb();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      } catch {}
      return seeded;
    }
    return db;
  } catch (err) {
    console.error('Failed to read localStorage:', err);
    return initialSeedDb();
  }
};

export const saveLocalDb = (db: CricScoreDatabase): CricScoreDatabase => {
  const next: CricScoreDatabase = {
    ...db,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err: any) {
    toast({
      title: 'Storage Error',
      description: err?.message || 'Unable to save data to device storage.',
      variant: 'destructive',
    });
  }
  return next;
};

export const exportBackupJson = (): string => {
  const db = loadLocalDb();
  const payload = {
    app: 'CricScore Mobile',
    version: 1,
    exportedAt: new Date().toISOString(),
    counts: {
      players: db.players.length,
      teams: db.teams.length,
      leagues: db.leagues.length,
      matches: db.matches.length,
      squads: db.squads.length,
    },
    data: {
      players: db.players,
      teams: db.teams,
      leagues: db.leagues,
      matches: db.matches,
      squads: db.squads,
    },
  };
  return JSON.stringify(payload, null, 2);
};

export const downloadBackupFile = () => {
  try {
    const json = exportBackupJson();
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `cricket-backup-${dateStr}.json`;

    // 1. First priority: native Android device Downloads directory
    if (typeof (window as any).Android?.saveBackupToDownloads === 'function') {
      const ok = (window as any).Android.saveBackupToDownloads(json, filename);
      if (ok) {
        toast({
          title: 'Backup Saved',
          description: `Saved directly to Downloads/${filename}`,
        });
        return true;
      }
    }

    // 2. Standard browser fallback
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    toast({
      title: 'Backup Downloaded',
      description: `Saved all data to ${filename}`,
    });
    return true;
  } catch (err: any) {
    toast({
      title: 'Download Failed',
      description: err?.message || 'Could not download backup file.',
      variant: 'destructive',
    });
    return false;
  }
};

export const importBackupJson = (
  rawJson: string,
  mode: 'replace' | 'merge' = 'replace'
): { players: number; teams: number; leagues: number; matches: number; squads: number } => {
  const parsed = JSON.parse(rawJson);
  const incoming = parsed?.data ? parsed.data : parsed;

  if (
    !incoming ||
    typeof incoming !== 'object' ||
    (!Array.isArray(incoming.players) &&
      !Array.isArray(incoming.teams) &&
      !Array.isArray(incoming.leagues) &&
      !Array.isArray(incoming.matches) &&
      !Array.isArray(incoming.squads))
  ) {
    throw new Error('Invalid backup format. Expected CricScore JSON data.');
  }

  const inPlayers: Player[] = (incoming.players || [])
    .filter((p: any) => p && typeof p.name === 'string' && p.name.trim())
    .map((p: any) => ({ id: String(p.id || generateId()), name: p.name.trim() }));

  const inTeams: Team[] = (incoming.teams || [])
    .filter((t: any) => t && typeof t.name === 'string' && t.name.trim())
    .map((t: any) => ({ id: String(t.id || generateId()), name: t.name.trim() }));

  const inLeagues: League[] = (incoming.leagues || [])
    .filter((l: any) => l && typeof l.name === 'string' && l.name.trim())
    .map((l: any) => ({
      id: String(l.id || generateId()),
      name: l.name.trim(),
      seasons: Array.isArray(l.seasons) && l.seasons.length > 0 ? l.seasons : ['Season 1'],
    }));

  const inMatches: Match[] = (incoming.matches || [])
    .filter((m: any) => m && typeof m === 'object')
    .map((m: any) => ({
      id: String(m.id || generateId()),
      leagueId: m.leagueId || '',
      season: m.season || 'Season 1',
      date: m.date || '',
      title: m.title || 'Match',
      team1Id: m.team1Id || '',
      team2Id: m.team2Id || '',
      mvpPlayerId: m.mvpPlayerId || '',
      innings1: {
        battingTeamId: m.innings1?.battingTeamId || m.team1Id || '',
        extras: Number(m.innings1?.extras) || 0,
        batting: Array.isArray(m.innings1?.batting) ? m.innings1.batting : [],
        bowling: Array.isArray(m.innings1?.bowling) ? m.innings1.bowling : [],
      },
      innings2: {
        battingTeamId: m.innings2?.battingTeamId || m.team2Id || '',
        extras: Number(m.innings2?.extras) || 0,
        batting: Array.isArray(m.innings2?.batting) ? m.innings2.batting : [],
        bowling: Array.isArray(m.innings2?.bowling) ? m.innings2.bowling : [],
      },
    }));

  const inSquads: Squad[] = (incoming.squads || [])
    .filter((s: any) => s && typeof s === 'object' && s.teamId)
    .map((s: any) => ({
      id: String(s.id || generateId()),
      teamId: String(s.teamId),
      leagueId: s.leagueId ? String(s.leagueId) : null,
      season: s.season || 'Season 1',
      playerIds: Array.isArray(s.playerIds) ? s.playerIds.map(String) : [],
    }));

  if (mode === 'replace') {
    const nextDb = saveLocalDb({
      version: 1,
      updatedAt: new Date().toISOString(),
      players: inPlayers,
      teams: inTeams,
      leagues: inLeagues,
      matches: inMatches,
      squads: inSquads,
    });
    return {
      players: nextDb.players.length,
      teams: nextDb.teams.length,
      leagues: nextDb.leagues.length,
      matches: nextDb.matches.length,
      squads: nextDb.squads.length,
    };
  }

  // Merge mode: preserve existing items and map by ID or case-insensitive name
  const current = loadLocalDb();
  const playerIdMap: Record<string, string> = {};
  const teamIdMap: Record<string, string> = {};
  const leagueIdMap: Record<string, string> = {};

  const mergedPlayers = [...current.players];
  inPlayers.forEach(p => {
    const existing = mergedPlayers.find(
      ep => ep.id === p.id || ep.name.toLowerCase() === p.name.toLowerCase()
    );
    if (existing) {
      playerIdMap[p.id] = existing.id;
    } else {
      mergedPlayers.push(p);
      playerIdMap[p.id] = p.id;
    }
  });

  const mergedTeams = [...current.teams];
  inTeams.forEach(t => {
    const existing = mergedTeams.find(
      et => et.id === t.id || et.name.toLowerCase() === t.name.toLowerCase()
    );
    if (existing) {
      teamIdMap[t.id] = existing.id;
    } else {
      mergedTeams.push(t);
      teamIdMap[t.id] = t.id;
    }
  });

  const mergedLeagues = [...current.leagues];
  inLeagues.forEach(l => {
    const existing = mergedLeagues.find(
      el => el.id === l.id || el.name.toLowerCase() === l.name.toLowerCase()
    );
    if (existing) {
      leagueIdMap[l.id] = existing.id;
    } else {
      mergedLeagues.push(l);
      leagueIdMap[l.id] = l.id;
    }
  });

  const remapMatch = (m: Match): Match => ({
    ...m,
    leagueId: leagueIdMap[m.leagueId] || m.leagueId,
    team1Id: teamIdMap[m.team1Id] || m.team1Id,
    team2Id: teamIdMap[m.team2Id] || m.team2Id,
    mvpPlayerId: m.mvpPlayerId ? playerIdMap[m.mvpPlayerId] || m.mvpPlayerId : '',
    innings1: {
      ...m.innings1,
      battingTeamId: teamIdMap[m.innings1.battingTeamId] || m.innings1.battingTeamId,
      batting: m.innings1.batting.map(b => ({
        ...b,
        playerId: playerIdMap[b.playerId] || b.playerId,
        outById: b.outById ? playerIdMap[b.outById] || b.outById : '',
      })),
      bowling: m.innings1.bowling.map(b => ({
        ...b,
        playerId: playerIdMap[b.playerId] || b.playerId,
      })),
    },
    innings2: {
      ...m.innings2,
      battingTeamId: teamIdMap[m.innings2.battingTeamId] || m.innings2.battingTeamId,
      batting: m.innings2.batting.map(b => ({
        ...b,
        playerId: playerIdMap[b.playerId] || b.playerId,
        outById: b.outById ? playerIdMap[b.outById] || b.outById : '',
      })),
      bowling: m.innings2.bowling.map(b => ({
        ...b,
        playerId: playerIdMap[b.playerId] || b.playerId,
      })),
    },
  });

  const mergedMatches = [...current.matches];
  inMatches.map(remapMatch).forEach(m => {
    const idx = mergedMatches.findIndex(em => em.id === m.id);
    if (idx >= 0) mergedMatches[idx] = m;
    else mergedMatches.unshift(m);
  });

  const mergedSquads = [...current.squads];
  inSquads.forEach(s => {
    const mappedTeamId = teamIdMap[s.teamId] || s.teamId;
    const mappedLeagueId = s.leagueId ? leagueIdMap[s.leagueId] || s.leagueId : null;
    const mappedPlayers = s.playerIds.map(pid => playerIdMap[pid] || pid);
    const existing = mergedSquads.find(es => es.teamId === mappedTeamId && es.season === s.season);
    if (existing) {
      existing.playerIds = Array.from(new Set([...existing.playerIds, ...mappedPlayers]));
      if (mappedLeagueId) existing.leagueId = mappedLeagueId;
    } else {
      mergedSquads.push({
        id: s.id,
        teamId: mappedTeamId,
        leagueId: mappedLeagueId,
        season: s.season,
        playerIds: mappedPlayers,
      });
    }
  });

  const nextDb = saveLocalDb({
    version: 1,
    updatedAt: new Date().toISOString(),
    players: mergedPlayers,
    teams: mergedTeams,
    leagues: mergedLeagues,
    matches: mergedMatches,
    squads: mergedSquads,
  });

  return {
    players: nextDb.players.length,
    teams: nextDb.teams.length,
    leagues: nextDb.leagues.length,
    matches: nextDb.matches.length,
    squads: nextDb.squads.length,
  };
};

export const clearLocalDb = () => {
  saveLocalDb(emptyDb());
};

export const resetLocalDb = () => {
  return saveLocalDb(initialSeedDb());
};

// ---- Players ----
export const usePlayers = () =>
  useQuery({
    queryKey: ['players'],
    queryFn: async (): Promise<Player[]> => {
      const db = loadLocalDb();
      return [...db.players].sort((a, b) => a.name.localeCompare(b.name));
    },
  });

export const ensurePlayerByName = async (rawName: string): Promise<Player> => {
  const name = rawName.trim();
  if (!name) throw new Error('Player name is required');
  const db = loadLocalDb();
  const existing = db.players.find(p => p.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing;

  const newPlayer: Player = { id: generateId(), name };
  db.players.push(newPlayer);
  saveLocalDb(db);
  return newPlayer;
};

export const useAddPlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rawName: string): Promise<Player> => {
      const name = rawName.trim();
      if (!name) throw new Error('Player name is required');
      const db = loadLocalDb();
      if (db.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
        const err: any = new Error('A player with that name is already added.');
        err.code = '23505';
        throw err;
      }
      const newPlayer: Player = { id: generateId(), name };
      db.players.push(newPlayer);
      saveLocalDb(db);
      return newPlayer;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['players'] }),
    onError: (error: any) => {
      toast({
        title: error?.code === '23505' ? 'Player already exists' : 'Failed to add player',
        description: error?.message || 'Unknown error',
        variant: 'destructive',
      });
    },
  });
};

export const useDeletePlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = loadLocalDb();
      db.players = db.players.filter(p => p.id !== id);
      db.squads = db.squads.map(s => ({
        ...s,
        playerIds: s.playerIds.filter(pid => pid !== id),
      }));
      saveLocalDb(db);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['players'] });
      qc.invalidateQueries({ queryKey: ['squads'] });
    },
  });
};

// ---- Teams ----
export const useTeams = () =>
  useQuery({
    queryKey: ['teams'],
    queryFn: async (): Promise<Team[]> => {
      const db = loadLocalDb();
      return [...db.teams].sort((a, b) => a.name.localeCompare(b.name));
    },
  });

export const useAddTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rawName: string): Promise<Team> => {
      const name = rawName.trim();
      if (!name) throw new Error('Team name is required');
      const db = loadLocalDb();
      if (db.teams.some(t => t.name.toLowerCase() === name.toLowerCase())) {
        const err: any = new Error('A team with that name is already added.');
        err.code = '23505';
        throw err;
      }
      const newTeam: Team = { id: generateId(), name };
      db.teams.push(newTeam);
      saveLocalDb(db);
      return newTeam;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams'] }),
    onError: (error: any) => {
      toast({
        title: error?.code === '23505' ? 'Team already exists' : 'Failed to add team',
        description: error?.message || 'Unknown error',
        variant: 'destructive',
      });
    },
  });
};

export const useDeleteTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = loadLocalDb();
      db.teams = db.teams.filter(t => t.id !== id);
      db.squads = db.squads.filter(s => s.teamId !== id);
      saveLocalDb(db);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams'] });
      qc.invalidateQueries({ queryKey: ['squads'] });
    },
  });
};

// ---- Leagues ----
export const useLeagues = () =>
  useQuery({
    queryKey: ['leagues'],
    queryFn: async (): Promise<League[]> => {
      const db = loadLocalDb();
      return [...db.leagues].sort((a, b) => a.name.localeCompare(b.name));
    },
  });

export const useAddLeague = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rawName: string): Promise<League> => {
      const name = rawName.trim();
      if (!name) throw new Error('League name is required');
      const db = loadLocalDb();
      if (db.leagues.some(l => l.name.toLowerCase() === name.toLowerCase())) {
        const err: any = new Error('A league with that name is already added.');
        err.code = '23505';
        throw err;
      }
      const newLeague: League = { id: generateId(), name, seasons: ['Season 1'] };
      db.leagues.push(newLeague);
      saveLocalDb(db);
      return newLeague;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leagues'] }),
    onError: (error: any) => {
      toast({
        title: error?.code === '23505' ? 'League already exists' : 'Failed to add league',
        description: error?.message || 'Unknown error',
        variant: 'destructive',
      });
    },
  });
};

export const useDeleteLeague = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = loadLocalDb();
      db.leagues = db.leagues.filter(l => l.id !== id);
      saveLocalDb(db);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leagues'] }),
  });
};

// ---- Matches ----
export const useMatches = () =>
  useQuery({
    queryKey: ['matches'],
    queryFn: async (): Promise<Match[]> => {
      const db = loadLocalDb();
      return db.matches;
    },
  });

const sanitizeMatch = (input: Match): Match => ({
  ...input,
  id: input.id || generateId(),
  innings1: {
    battingTeamId: input.innings1?.battingTeamId || input.team1Id || '',
    extras: Number(input.innings1?.extras) || 0,
    batting: (input.innings1?.batting || [])
      .filter(b => b.playerId)
      .map(b => ({
        playerId: b.playerId,
        runs: Number(b.runs) || 0,
        balls: Number(b.balls) || 0,
        fours: Number(b.fours) || 0,
        sixes: Number(b.sixes) || 0,
        dismissal: b.dismissal || 'Not Out',
        outById: b.outById || '',
      })),
    bowling: (input.innings1?.bowling || [])
      .filter(b => b.playerId)
      .map(b => ({
        playerId: b.playerId,
        overs: Number(b.overs) || 0,
        maidens: Number(b.maidens) || 0,
        runsConceded: Number(b.runsConceded) || 0,
        wickets: Number(b.wickets) || 0,
        hattricks: Number(b.hattricks) || 0,
      })),
  },
  innings2: {
    battingTeamId: input.innings2?.battingTeamId || input.team2Id || '',
    extras: Number(input.innings2?.extras) || 0,
    batting: (input.innings2?.batting || [])
      .filter(b => b.playerId)
      .map(b => ({
        playerId: b.playerId,
        runs: Number(b.runs) || 0,
        balls: Number(b.balls) || 0,
        fours: Number(b.fours) || 0,
        sixes: Number(b.sixes) || 0,
        dismissal: b.dismissal || 'Not Out',
        outById: b.outById || '',
      })),
    bowling: (input.innings2?.bowling || [])
      .filter(b => b.playerId)
      .map(b => ({
        playerId: b.playerId,
        overs: Number(b.overs) || 0,
        maidens: Number(b.maidens) || 0,
        runsConceded: Number(b.runsConceded) || 0,
        wickets: Number(b.wickets) || 0,
        hattricks: Number(b.hattricks) || 0,
      })),
  },
});

export const useAddMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Match) => {
      const db = loadLocalDb();
      const clean = sanitizeMatch(input);
      db.matches = [clean, ...db.matches];
      saveLocalDb(db);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      toast({ title: 'Match Saved', description: 'Scorecard saved to device storage.' });
    },
    onError: (e: any) =>
      toast({ title: 'Failed to save match', description: e?.message || 'Unknown error', variant: 'destructive' }),
  });
};

export const useUpdateMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Match) => {
      const db = loadLocalDb();
      const clean = sanitizeMatch(input);
      const idx = db.matches.findIndex(m => m.id === clean.id);
      if (idx >= 0) {
        db.matches[idx] = clean;
      } else {
        db.matches = [clean, ...db.matches];
      }
      saveLocalDb(db);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      toast({ title: 'Match Updated', description: 'Scorecard updated in device storage.' });
    },
    onError: (e: any) =>
      toast({ title: 'Failed to update match', description: e?.message || 'Unknown error', variant: 'destructive' }),
  });
};

export const useDeleteMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = loadLocalDb();
      db.matches = db.matches.filter(m => m.id !== id);
      saveLocalDb(db);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      toast({ title: 'Match Deleted', description: 'Scorecard removed from device storage.' });
    },
  });
};

// ---- Squads ----
export const useSquads = () =>
  useQuery({
    queryKey: ['squads'],
    queryFn: async (): Promise<Squad[]> => {
      const db = loadLocalDb();
      return db.squads;
    },
  });

export const useUpsertSquad = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { teamId: string; leagueId: string | null; season: string; playerIds: string[] }) => {
      const db = loadLocalDb();
      const existingIdx = db.squads.findIndex(
        s => s.teamId === input.teamId && s.season === input.season
      );
      if (existingIdx >= 0) {
        db.squads[existingIdx] = {
          ...db.squads[existingIdx],
          leagueId: input.leagueId,
          playerIds: Array.from(new Set(input.playerIds)),
        };
      } else {
        db.squads.unshift({
          id: generateId(),
          teamId: input.teamId,
          leagueId: input.leagueId,
          season: input.season,
          playerIds: Array.from(new Set(input.playerIds)),
        });
      }
      saveLocalDb(db);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['squads'] }),
    onError: (e: any) =>
      toast({ title: 'Failed to save squad', description: e?.message, variant: 'destructive' }),
  });
};

export const useDeleteSquad = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = loadLocalDb();
      db.squads = db.squads.filter(s => s.id !== id);
      saveLocalDb(db);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['squads'] }),
  });
};
