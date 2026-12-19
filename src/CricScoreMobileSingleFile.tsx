import React, { useState, useEffect, useMemo, useRef, forwardRef, useImperativeHandle, createContext, useContext, useCallback } from 'react';
import {
  Trophy, Settings, Activity, User, Shield, Users, Swords, Plus, Trash2,
  ArrowLeft, Save, ChevronDown, ChevronUp, Award, Eye, Calendar, Pencil,
  Search, SlidersHorizontal, X, Upload, Download, Database, Copy, Check,
  AlertTriangle, RotateCcw, Sparkles, Target, ChevronRight, ChevronLeft,
  Wand2, Moon, Sun
} from 'lucide-react';

// ============================================================================
// CUSTOM TOAST NOTIFICATION SYSTEM (100% SELF-CONTAINED)
// ============================================================================
interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

let globalToastTrigger: ((msg: Omit<ToastMessage, 'id'>) => void) | null = null;

const toast = (msg: Omit<ToastMessage, 'id'>) => {
  if (globalToastTrigger) {
    globalToastTrigger(msg);
  }
};


// --- CRICKET UTILS ---
// Cricket utility functions and types

interface Player {
  id: string;
  name: string;
}

interface BattingEntry {
  playerId: string;
  playerName?: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissal: string;
  outById: string;
}

interface BowlingEntry {
  playerId: string;
  playerName?: string;
  overs: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  hattricks: number;
}

interface Innings {
  battingTeamId: string;
  extras: number;
  batting: BattingEntry[];
  bowling: BowlingEntry[];
}

interface Match {
  id: string;
  leagueId: string;
  season: string;
  date: string;
  title: string;
  team1Id: string;
  team2Id: string;
  mvpPlayerId?: string;
  innings1: Innings;
  innings2: Innings;
}

interface Team {
  id: string;
  name: string;
}

interface League {
  id: string;
  name: string;
  seasons: string[];
}

interface Squad {
  id: string;
  teamId: string;
  leagueId: string | null;
  season: string;
  playerIds: string[];
}

const generateId = () => Math.random().toString(36).substr(2, 9);

const oversToBalls = (overs: number): number => {
  const o = overs || 0;
  const completedOvers = Math.floor(o);
  const extraBalls = Math.round((o - completedOvers) * 10);
  return completedOvers * 6 + extraBalls;
};

const ballsToOvers = (balls: number): string => {
  const b = balls || 0;
  return `${Math.floor(b / 6)}.${b % 6}`;
};

const calcTeamScore = (battingArray?: BattingEntry[], extras: number = 0): string => {
  if (!battingArray || battingArray.length === 0) return extras > 0 ? `${extras}/0` : '0/0';
  let runs = 0;
  let wickets = 0;
  battingArray.forEach(b => {
    runs += b.runs || 0;
    if (b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '') {
      wickets += 1;
    }
  });
  return `${runs + extras}/${wickets}`;
};

const getBatAvg = (runs: number, inn: number, no: number): string =>
  inn - no > 0 ? (runs / (inn - no)).toFixed(2) : runs > 0 ? 'NA' : '0.00';

const getBatSR = (runs: number, balls: number): string =>
  balls > 0 ? ((runs / balls) * 100).toFixed(2) : '0.00';

const getBowlAvg = (runs: number, wkts: number): string =>
  wkts > 0 ? (runs / wkts).toFixed(2) : 'NA';

const getBowlEcon = (runs: number, balls: number): string =>
  balls > 0 ? (runs / (balls / 6)).toFixed(2) : '0.00';

const getBowlSR = (balls: number, wkts: number): string =>
  wkts > 0 ? (balls / wkts).toFixed(2) : 'NA';

const DISMISSAL_TYPES = ['Not Out', 'Bowled', 'Caught', 'LBW', 'Run Out', 'Stumped', 'Hit Wicket', 'Retired Hurt'];

const computeAutomaticMvp = (match: Match): string => {
  const scores: Record<string, number> = {};
  const addScore = (playerId: string, points: number) => {
    if (!playerId) return;
    scores[playerId] = (scores[playerId] || 0) + points;
  };

  [match.innings1, match.innings2].forEach(innings => {
    innings.batting.forEach(b => {
      addScore(
        b.playerId,
        (b.runs || 0) + (b.fours || 0) + (b.sixes || 0) * 2 + (b.runs >= 50 ? 12 : b.runs >= 30 ? 6 : 0) + (b.dismissal === 'Not Out' && b.runs > 0 ? 4 : 0)
      );
    });
    innings.bowling.forEach(b => {
      addScore(
        b.playerId,
        (b.wickets || 0) * 25 + (b.maidens || 0) * 5 + (b.hattricks || 0) * 20 - (b.runsConceded || 0) * 0.15
      );
    });
  });

  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
};

const SEASON_OPTIONS = Array.from({ length: 60 }, (_, i) => `Season ${i + 1}`);

interface MatchResult {
  winnerTeamId: string;
  loserTeamId: string;
  isTie: boolean;
  marginRuns: number;
  marginWkts: number;
  team1Id: string;
  team2Id: string;
  score1: { runs: number; wickets: number };
  score2: { runs: number; wickets: number };
}

// Decides the winner from the two innings scores (runs + extras, wickets from dismissals).
const getMatchResult = (match: Match): MatchResult | null => {
  const blank: Innings = { batting: [], bowling: [], extras: 0, battingTeamId: '' };
  const inn1 = match.innings1 || blank;
  const inn2 = match.innings2 || blank;
  const scoreOf = (inn: Innings) => {
    const batting = inn.batting || [];
    const runs = batting.reduce((s, b) => s + (b.runs || 0), 0) + (inn.extras || 0);
    const wickets = batting.filter(b => b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '').length;
    return { runs, wickets };
  };
  const score1 = scoreOf(inn1);
  const score2 = scoreOf(inn2);
  if (score1.runs === 0 && score2.runs === 0) return null;

  const team1Id = inn1.battingTeamId || match.team1Id || '';
  const team2Id = inn2.battingTeamId || match.team2Id || '';
  const isTie = score1.runs === score2.runs;
  let winnerTeamId = '';
  let loserTeamId = '';
  let marginRuns = 0;
  let marginWkts = 0;
  if (!isTie) {
    if (score1.runs > score2.runs) { winnerTeamId = team1Id; loserTeamId = team2Id; }
    else { winnerTeamId = team2Id; loserTeamId = team1Id; }
    const winnerBattedFirst = winnerTeamId === team1Id;
    if (winnerBattedFirst) marginRuns = Math.abs(score1.runs - score2.runs);
    else marginWkts = 10 - (winnerTeamId === team1Id ? score1.wickets : score2.wickets);
  }
  return { winnerTeamId, loserTeamId, isTie, marginRuns, marginWkts, team1Id, team2Id, score1, score2 };
};

// --- TEAM STATS ---
// Shared team-level statistics, used by the team comparison view, team profile and squads.


interface TeamStats {
  teamId: string;
  matches: number; wins: number; losses: number; ties: number; noResults: number;
  winPct: number; bestStreak: number;
  runsScored: number; runsConceded: number; ballsFaced: number; ballsBowled: number;
  wicketsTaken: number; wicketsLost: number;
  fours: number; sixes: number; extras: number;
  highestTotal: number; lowestTotal: number; totalScore: number; inningsPlayed: number; avgScore: number;
  biggestWinRuns: number; biggestWinWkts: number;
  mvps: number; fifties: number; hundreds: number; thirtyPlus: number; ducks: number;
  maidens: number; hattricks: number; threeW: number; fiveW: number;
  bestFiguresWkts: number; bestFiguresRuns: number; bestFiguresNum: number;
  econ: number; bowlAvg: number; batSr: number;
}

const blankTeamStats = (teamId: string): TeamStats => ({
  teamId,
  matches: 0, wins: 0, losses: 0, ties: 0, noResults: 0,
  winPct: 0, bestStreak: 0,
  runsScored: 0, runsConceded: 0, ballsFaced: 0, ballsBowled: 0,
  wicketsTaken: 0, wicketsLost: 0,
  fours: 0, sixes: 0, extras: 0,
  highestTotal: 0, lowestTotal: Infinity, totalScore: 0, inningsPlayed: 0, avgScore: 0,
  biggestWinRuns: 0, biggestWinWkts: 0,
  mvps: 0, fifties: 0, hundreds: 0, thirtyPlus: 0, ducks: 0,
  maidens: 0, hattricks: 0, threeW: 0, fiveW: 0,
  bestFiguresWkts: 0, bestFiguresRuns: 0, bestFiguresNum: 0,
  econ: 0, bowlAvg: 0, batSr: 0,
});

// Maps every player in a match to the team they turned out for in that match.
const getMatchPlayerTeams = (m: Match): Record<string, string> => {
  const out: Record<string, string> = {};
  const blank = { batting: [], bowling: [], extras: 0, battingTeamId: '' };
  const inn1 = m.innings1 || blank;
  const inn2 = m.innings2 || blank;
  const t1 = inn1.battingTeamId || m.team1Id || '';
  const t2 = inn2.battingTeamId || m.team2Id || '';
  (inn1.batting || []).forEach(b => { if (b.playerId) out[b.playerId] = t1; });
  (inn2.batting || []).forEach(b => { if (b.playerId) out[b.playerId] = t2; });
  (inn1.bowling || []).forEach(b => { if (b.playerId && !out[b.playerId]) out[b.playerId] = t2; });
  (inn2.bowling || []).forEach(b => { if (b.playerId && !out[b.playerId]) out[b.playerId] = t1; });
  return out;
};

// Auto-squads: for every (team, season) seen in match data, the players who batted or bowled for it.
const buildAutoSquads = (matches: Match[]): { teamId: string; season: string; playerIds: string[] }[] => {
  const map: Record<string, { teamId: string; season: string; players: Set<string> }> = {};
  const add = (pid: string, teamId: string, season: string) => {
    if (!pid || !teamId || !season) return;
    const key = `${teamId}|${season}`;
    if (!map[key]) map[key] = { teamId, season, players: new Set() };
    map[key].players.add(pid);
  };
  matches.forEach(m => {
    const blank = { batting: [], bowling: [], extras: 0, battingTeamId: '' };
    const inn1 = m.innings1 || blank;
    const inn2 = m.innings2 || blank;
    const t1 = inn1.battingTeamId || m.team1Id || '';
    const t2 = inn2.battingTeamId || m.team2Id || '';
    (inn1.batting || []).forEach(b => add(b.playerId, t1, m.season));
    (inn2.batting || []).forEach(b => add(b.playerId, t2, m.season));
    (inn1.bowling || []).forEach(b => add(b.playerId, t2, m.season));
    (inn2.bowling || []).forEach(b => add(b.playerId, t1, m.season));
  });
  return Object.values(map).map(e => ({ teamId: e.teamId, season: e.season, playerIds: Array.from(e.players) }));
};

const finalizeTeamStats = (s: TeamStats): TeamStats => {
  s.winPct = s.matches > 0 ? (s.wins / s.matches) * 100 : 0;
  s.avgScore = s.inningsPlayed > 0 ? s.totalScore / s.inningsPlayed : 0;
  s.econ = s.ballsBowled > 0 ? s.runsConceded / (s.ballsBowled / 6) : 0;
  s.bowlAvg = s.wicketsTaken > 0 ? s.runsConceded / s.wicketsTaken : 0;
  s.batSr = s.ballsFaced > 0 ? (s.runsScored / s.ballsFaced) * 100 : 0;
  if (s.lowestTotal === Infinity) s.lowestTotal = 0;
  s.bestFiguresNum = s.bestFiguresWkts > 0 ? s.bestFiguresWkts * 1000 + (1000 - s.bestFiguresRuns) : 0;
  return s;
};

const computeTeamStats = (matches: Match[], teamId: string): TeamStats => {
  const s = blankTeamStats(teamId);
  if (!teamId) return finalizeTeamStats(s);
  let streak = 0;
  const sorted = [...matches].sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  sorted.forEach(m => {
    const blank = { batting: [], bowling: [], extras: 0, battingTeamId: '' };
    const inn1 = m.innings1 || blank;
    const inn2 = m.innings2 || blank;
    const t1 = inn1.battingTeamId || m.team1Id || '';
    const t2 = inn2.battingTeamId || m.team2Id || '';
    const ownInn = t1 === teamId ? inn1 : t2 === teamId ? inn2 : null;
    const oppInn = t1 === teamId ? inn2 : t2 === teamId ? inn1 : null;
    if (!ownInn && !oppInn) return;
    s.matches += 1;

    const result = getMatchResult(m);
    if (!result) s.noResults += 1;
    else if (result.isTie) { s.ties += 1; streak = 0; }
    else if (result.winnerTeamId === teamId) {
      s.wins += 1; streak += 1;
      if (streak > s.bestStreak) s.bestStreak = streak;
      if (result.marginRuns > 0) s.biggestWinRuns = Math.max(s.biggestWinRuns, result.marginRuns);
      if (result.marginWkts > 0) s.biggestWinWkts = Math.max(s.biggestWinWkts, result.marginWkts);
    } else { s.losses += 1; streak = 0; }

    const batting = ownInn?.batting || [];
    if (batting.length > 0) {
      const total = batting.reduce((a, b) => a + (b.runs || 0), 0) + (ownInn?.extras || 0);
      s.inningsPlayed += 1; s.totalScore += total;
      if (total > s.highestTotal) s.highestTotal = total;
      if (total < s.lowestTotal) s.lowestTotal = total;
      batting.forEach(b => {
        s.runsScored += b.runs || 0; s.ballsFaced += b.balls || 0;
        s.fours += b.fours || 0; s.sixes += b.sixes || 0;
        const out = b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '';
        if (out) s.wicketsLost += 1;
        if (b.runs >= 100) s.hundreds += 1; else if (b.runs >= 50) s.fifties += 1;
        if (b.runs >= 30) s.thirtyPlus += 1;
        if (b.runs === 0 && out) s.ducks += 1;
      });
      s.extras += ownInn?.extras || 0;
    }

    const oppBatting = oppInn?.batting || [];
    s.runsConceded += oppBatting.reduce((a, b) => a + (b.runs || 0), 0) + (oppInn?.extras || 0);
    (oppInn?.bowling || []).forEach(b => {
      s.ballsBowled += oversToBalls(b.overs || 0);
      s.wicketsTaken += b.wickets || 0;
      s.maidens += b.maidens || 0;
      s.hattricks += b.hattricks || 0;
      if ((b.wickets || 0) >= 3) s.threeW += 1;
      if ((b.wickets || 0) >= 5) s.fiveW += 1;
      if ((b.wickets || 0) > s.bestFiguresWkts || ((b.wickets || 0) === s.bestFiguresWkts && (b.runsConceded || 0) < s.bestFiguresRuns)) {
        s.bestFiguresWkts = b.wickets || 0;
        s.bestFiguresRuns = b.runsConceded || 0;
      }
    });

    const playerTeams = getMatchPlayerTeams(m);
    if (m.mvpPlayerId && playerTeams[m.mvpPlayerId] === teamId) s.mvps += 1;
  });

  return finalizeTeamStats(s);
};

interface TeamStatDef {
  key: keyof TeamStats;
  label: string;
  group: string;
  format?: (v: number) => string;
  higherIsBetter?: boolean;
}

const TEAM_STAT_DEFS: TeamStatDef[] = [
  // Results
  { key: 'matches', label: 'Matches', group: 'Results' },
  { key: 'wins', label: 'Wins', group: 'Results' },
  { key: 'losses', label: 'Losses', group: 'Results', higherIsBetter: false },
  { key: 'ties', label: 'Ties', group: 'Results' },
  { key: 'winPct', label: 'Win %', group: 'Results', format: v => v.toFixed(1) + '%' },
  { key: 'bestStreak', label: 'Best Win Streak', group: 'Results' },
  { key: 'biggestWinRuns', label: 'Biggest Win (Runs)', group: 'Results' },
  { key: 'biggestWinWkts', label: 'Biggest Win (Wkts)', group: 'Results' },
  // Scoring
  { key: 'runsScored', label: 'Runs Scored', group: 'Scoring' },
  { key: 'avgScore', label: 'Avg Score / Innings', group: 'Scoring', format: v => v.toFixed(1) },
  { key: 'highestTotal', label: 'Highest Total', group: 'Scoring' },
  { key: 'lowestTotal', label: 'Lowest Total', group: 'Scoring', higherIsBetter: false },
  { key: 'fours', label: '4s', group: 'Scoring' },
  { key: 'sixes', label: '6s', group: 'Scoring' },
  { key: 'ballsFaced', label: 'Balls Faced', group: 'Scoring' },
  { key: 'batSr', label: 'Batting SR', group: 'Scoring', format: v => v.toFixed(2) },
  { key: 'extras', label: 'Extras', group: 'Scoring', higherIsBetter: false },
  { key: 'wicketsLost', label: 'Wickets Lost', group: 'Scoring', higherIsBetter: false },
  // Bowling
  { key: 'wicketsTaken', label: 'Wickets Taken', group: 'Bowling' },
  { key: 'ballsBowled', label: 'Overs Bowled', group: 'Bowling', format: v => `${Math.floor(v / 6)}.${v % 6}` },
  { key: 'maidens', label: 'Maidens', group: 'Bowling' },
  { key: 'hattricks', label: 'Hat-tricks', group: 'Bowling' },
  { key: 'threeW', label: '3+ Wkt Spells', group: 'Bowling' },
  { key: 'fiveW', label: '5-Wkt Hauls', group: 'Bowling' },
  { key: 'runsConceded', label: 'Runs Conceded', group: 'Bowling', higherIsBetter: false },
  { key: 'econ', label: 'Economy', group: 'Bowling', format: v => v.toFixed(2), higherIsBetter: false },
  { key: 'bowlAvg', label: 'Bowling Avg', group: 'Bowling', format: v => v.toFixed(2), higherIsBetter: false },
  { key: 'bestFiguresNum', label: 'Best Figures', group: 'Bowling', format: v => {
    if (v <= 0) return '—';
    const w = Math.floor(v / 1000); const r = 1000 - (v % 1000);
    return `${w}/${r}`;
  } },
  // Records
  { key: 'hundreds', label: '100s by Players', group: 'Records' },
  { key: 'fifties', label: '50s by Players', group: 'Records' },
  { key: 'thirtyPlus', label: '30+ Scores', group: 'Records' },
  { key: 'ducks', label: 'Ducks', group: 'Records', higherIsBetter: false },
  { key: 'mvps', label: 'Player of the Match Awards', group: 'Records' },
];

const formatTeamStat = (def: TeamStatDef, v: number): string =>
  def.format ? def.format(v) : (Number.isInteger(v) ? String(v) : v.toFixed(2));


// ============================================================================
// 100% OFFLINE LOCALSTORAGE DATA ENGINE & BACKUP / RESTORE
// ============================================================================
const STORAGE_KEY = 'cricscore_local_db_v1';
const THEME_KEY = 'cricscore_theme_mode';

interface CricScoreDatabase {
  version: number;
  updatedAt: string;
  players: Player[];
  teams: Team[];
  leagues: League[];
  matches: Match[];
  squads: Squad[];
}

const emptyDb = (): CricScoreDatabase => ({
  version: 1,
  updatedAt: new Date().toISOString(),
  players: [],
  teams: [],
  leagues: [],
  matches: [],
  squads: [],
});

const loadLocalDb = (): CricScoreDatabase => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw);
    const data = parsed?.data ? parsed.data : parsed;
    return {
      version: 1,
      updatedAt: data?.updatedAt || new Date().toISOString(),
      players: Array.isArray(data?.players) ? data.players : [],
      teams: Array.isArray(data?.teams) ? data.teams : [],
      leagues: Array.isArray(data?.leagues) ? data.leagues : [],
      matches: Array.isArray(data?.matches) ? data.matches : [],
      squads: Array.isArray(data?.squads) ? data.squads : [],
    };
  } catch (err) {
    console.error('Failed to read localStorage:', err);
    return emptyDb();
  }
};

let dbListeners: Array<() => void> = [];
const notifyDbListeners = () => {
  dbListeners.forEach(fn => fn());
};

const saveLocalDb = (db: CricScoreDatabase): CricScoreDatabase => {
  const next: CricScoreDatabase = {
    ...db,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notifyDbListeners();
  } catch (err: any) {
    toast({
      title: 'Storage Error',
      description: err?.message || 'Unable to save data to device storage.',
      variant: 'destructive',
    });
  }
  return next;
};

const useLocalDbState = () => {
  const [db, setDb] = useState<CricScoreDatabase>(() => loadLocalDb());
  useEffect(() => {
    const listener = () => setDb(loadLocalDb());
    dbListeners.push(listener);
    return () => {
      dbListeners = dbListeners.filter(l => l !== listener);
    };
  }, []);
  return db;
};

const exportBackupJson = (): string => {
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

const downloadBackupFile = () => {
  try {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `cricscore-backup-${dateStr}.json`;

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

const importBackupJson = (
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

const clearLocalDb = () => {
  saveLocalDb(emptyDb());
};

const ensurePlayerByName = async (rawName: string): Promise<Player> => {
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

const usePlayers = () => {
  const db = useLocalDbState();
  return {
    data: useMemo(() => [...db.players].sort((a, b) => a.name.localeCompare(b.name)), [db.players]),
    isLoading: false,
  };
};

const useTeams = () => {
  const db = useLocalDbState();
  return {
    data: useMemo(() => [...db.teams].sort((a, b) => a.name.localeCompare(b.name)), [db.teams]),
    isLoading: false,
  };
};

const useLeagues = () => {
  const db = useLocalDbState();
  return {
    data: useMemo(() => [...db.leagues].sort((a, b) => a.name.localeCompare(b.name)), [db.leagues]),
    isLoading: false,
  };
};

const useMatches = () => {
  const db = useLocalDbState();
  return { data: db.matches, isLoading: false };
};

const useSquads = () => {
  const db = useLocalDbState();
  return { data: db.squads, isLoading: false };
};

const useAddPlayer = () => ({
  mutate: (rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    const db = loadLocalDb();
    if (db.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: 'Player already exists', description: 'A player with that name is already added.', variant: 'destructive' });
      return;
    }
    db.players.push({ id: generateId(), name });
    saveLocalDb(db);
    toast({ title: 'Player Added', description: `${name} added to local storage.` });
  },
  mutateAsync: async (rawName: string): Promise<Player> => ensurePlayerByName(rawName),
});

const useDeletePlayer = () => ({
  mutate: (id: string) => {
    const db = loadLocalDb();
    db.players = db.players.filter(p => p.id !== id);
    db.squads = db.squads.map(s => ({ ...s, playerIds: s.playerIds.filter(pid => pid !== id) }));
    saveLocalDb(db);
  },
});

const useAddTeam = () => ({
  mutate: (rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    const db = loadLocalDb();
    if (db.teams.some(t => t.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: 'Team already exists', description: 'A team with that name is already added.', variant: 'destructive' });
      return;
    }
    db.teams.push({ id: generateId(), name });
    saveLocalDb(db);
    toast({ title: 'Team Added', description: `${name} added to local storage.` });
  },
  mutateAsync: async (rawName: string): Promise<Team> => {
    const name = rawName.trim();
    const db = loadLocalDb();
    const existing = db.teams.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const created: Team = { id: generateId(), name };
    db.teams.push(created);
    saveLocalDb(db);
    return created;
  },
});

const useDeleteTeam = () => ({
  mutate: (id: string) => {
    const db = loadLocalDb();
    db.teams = db.teams.filter(t => t.id !== id);
    db.squads = db.squads.filter(s => s.teamId !== id);
    saveLocalDb(db);
  },
});

const useAddLeague = () => ({
  mutate: (rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    const db = loadLocalDb();
    if (db.leagues.some(l => l.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: 'League already exists', description: 'A league with that name is already added.', variant: 'destructive' });
      return;
    }
    db.leagues.push({ id: generateId(), name, seasons: ['Season 1'] });
    saveLocalDb(db);
    toast({ title: 'League Added', description: `${name} added to local storage.` });
  },
  mutateAsync: async (rawName: string): Promise<League> => {
    const name = rawName.trim();
    const db = loadLocalDb();
    const existing = db.leagues.find(l => l.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const created: League = { id: generateId(), name, seasons: ['Season 1'] };
    db.leagues.push(created);
    saveLocalDb(db);
    return created;
  },
});

const useDeleteLeague = () => ({
  mutate: (id: string) => {
    const db = loadLocalDb();
    db.leagues = db.leagues.filter(l => l.id !== id);
    saveLocalDb(db);
  },
});

const sanitizeMatch = (input: Match): Match => ({
  ...input,
  id: input.id || generateId(),
  innings1: {
    battingTeamId: input.innings1?.battingTeamId || input.team1Id || '',
    extras: Number(input.innings1?.extras) || 0,
    batting: (input.innings1?.batting || []).filter(b => b.playerId).map(b => ({
      playerId: b.playerId,
      runs: Number(b.runs) || 0,
      balls: Number(b.balls) || 0,
      fours: Number(b.fours) || 0,
      sixes: Number(b.sixes) || 0,
      dismissal: b.dismissal || 'Not Out',
      outById: b.outById || '',
    })),
    bowling: (input.innings1?.bowling || []).filter(b => b.playerId).map(b => ({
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
    batting: (input.innings2?.batting || []).filter(b => b.playerId).map(b => ({
      playerId: b.playerId,
      runs: Number(b.runs) || 0,
      balls: Number(b.balls) || 0,
      fours: Number(b.fours) || 0,
      sixes: Number(b.sixes) || 0,
      dismissal: b.dismissal || 'Not Out',
      outById: b.outById || '',
    })),
    bowling: (input.innings2?.bowling || []).filter(b => b.playerId).map(b => ({
      playerId: b.playerId,
      overs: Number(b.overs) || 0,
      maidens: Number(b.maidens) || 0,
      runsConceded: Number(b.runsConceded) || 0,
      wickets: Number(b.wickets) || 0,
      hattricks: Number(b.hattricks) || 0,
    })),
  },
});

const useAddMatch = () => ({
  mutateAsync: async (input: Match) => {
    const db = loadLocalDb();
    const clean = sanitizeMatch(input);
    db.matches = [clean, ...db.matches];
    saveLocalDb(db);
    toast({ title: 'Match Saved', description: 'Scorecard saved to device storage.' });
  },
});

const useUpdateMatch = () => ({
  mutateAsync: async (input: Match) => {
    const db = loadLocalDb();
    const clean = sanitizeMatch(input);
    const idx = db.matches.findIndex(m => m.id === clean.id);
    if (idx >= 0) db.matches[idx] = clean;
    else db.matches = [clean, ...db.matches];
    saveLocalDb(db);
    toast({ title: 'Match Updated', description: 'Scorecard updated in device storage.' });
  },
});

const useDeleteMatch = () => ({
  mutate: (id: string) => {
    const db = loadLocalDb();
    db.matches = db.matches.filter(m => m.id !== id);
    saveLocalDb(db);
    toast({ title: 'Match Deleted', description: 'Scorecard removed from device storage.' });
  },
});

const useUpsertSquad = () => ({
  isPending: false,
  mutate: (input: { teamId: string; leagueId: string | null; season: string; playerIds: string[] }, opts?: { onSuccess?: () => void }) => {
    const db = loadLocalDb();
    const idx = db.squads.findIndex(s => s.teamId === input.teamId && s.season === input.season);
    if (idx >= 0) {
      db.squads[idx] = { ...db.squads[idx], leagueId: input.leagueId, playerIds: Array.from(new Set(input.playerIds)) };
    } else {
      db.squads.unshift({ id: generateId(), teamId: input.teamId, leagueId: input.leagueId, season: input.season, playerIds: Array.from(new Set(input.playerIds)) });
    }
    saveLocalDb(db);
    opts?.onSuccess?.();
  },
  mutateAsync: async (input: { teamId: string; leagueId: string | null; season: string; playerIds: string[] }) => {
    const db = loadLocalDb();
    const idx = db.squads.findIndex(s => s.teamId === input.teamId && s.season === input.season);
    if (idx >= 0) {
      db.squads[idx] = { ...db.squads[idx], leagueId: input.leagueId, playerIds: Array.from(new Set(input.playerIds)) };
    } else {
      db.squads.unshift({ id: generateId(), teamId: input.teamId, leagueId: input.leagueId, season: input.season, playerIds: Array.from(new Set(input.playerIds)) });
    }
    saveLocalDb(db);
  },
});

const useDeleteSquad = () => ({
  mutate: (id: string) => {
    const db = loadLocalDb();
    db.squads = db.squads.filter(s => s.id !== id);
    saveLocalDb(db);
  },
});


// --- AUTOCOMPLETE ---
interface AutocompleteProps {
  value: string;
  displayValue?: string;
  onChange: (id: string, name?: string) => void;
  placeholder: string;
  players: Player[];
  onAddNewPlayer: (name: string) => Promise<Player> | Player | string;
}

interface AutocompleteHandle {
  /** Returns the current visible name (typed text). Useful as a fallback when value (id) is empty. */
  getQuery: () => string;
}

const Autocomplete = forwardRef<AutocompleteHandle, AutocompleteProps>(({ value, displayValue, onChange, placeholder, players, onAddNewPlayer }, ref) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const queryRef = useRef('');

  useImperativeHandle(ref, () => ({ getQuery: () => queryRef.current }), []);

  const setQ = (v: string) => { queryRef.current = v; setQuery(v); };

  const handleAdd = async () => {
    const name = query.trim();
    if (!name || isAdding) return;
    setIsAdding(true);
    try {
      const result = await onAddNewPlayer(name);
      const newId = typeof result === 'string' ? result : result.id;
      onChange(newId, typeof result === 'string' ? name : result.name);
      setQ(typeof result === 'string' ? name : result.name);
      setIsOpen(false);
    } finally {
      setIsAdding(false);
    }
  };

  useEffect(() => {
    const player = players.find(p => p.id === value);
    if (player) setQ(player.name);
    else if (displayValue) setQ(displayValue);
    else if (!value) setQ('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, displayValue, players]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // Auto-bind to existing player if name matches exactly
        const exact = players.find(p => p.name.toLowerCase() === queryRef.current.trim().toLowerCase());
        if (exact && exact.id !== value) onChange(exact.id, exact.name);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, players]);

  const filteredPlayers = query === ''
    ? players
    : players.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));

  const exactMatch = players.find(p => p.name.toLowerCase() === query.trim().toLowerCase());

  return (
    <div ref={wrapperRef} className="relative w-full">
      <input
        type="text"
        className="w-full p-2.5 border border-border rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          setIsOpen(true);
          const exact = players.find(p => p.name.toLowerCase() === next.trim().toLowerCase());
          if (exact) {
            if (exact.id !== value) onChange(exact.id, exact.name);
          } else if (value) {
            onChange('', next);
          } else {
            onChange('', next);
          }
        }}
        onBlur={() => {
          const exact = players.find(p => p.name.toLowerCase() === queryRef.current.trim().toLowerCase());
          if (exact && exact.id !== value) onChange(exact.id, exact.name);
        }}
        onFocus={() => setIsOpen(true)}
      />
      {isOpen && query && (
        <div className="absolute z-20 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {filteredPlayers.map(p => (
            <div key={p.id}
              className="p-2.5 hover:bg-primary/10 cursor-pointer text-sm text-foreground transition-colors"
              onClick={() => { onChange(p.id, p.name); setQ(p.name); setIsOpen(false); }}>
              {p.name}
            </div>
          ))}
          {!exactMatch && query.trim() !== '' && (
            <div
              className="p-2.5 bg-primary/5 text-primary hover:bg-primary/10 cursor-pointer text-sm font-medium flex items-center transition-colors"
              onClick={handleAdd}>
              <Plus size={14} className="mr-1" /> {isAdding ? 'Adding...' : `Add "${query.trim()}"`}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

Autocomplete.displayName = 'Autocomplete';

// --- SCORECARD MODAL ---
interface ScorecardModalProps {
  match: Match;
  players: Player[];
  teams: Team[];
  leagues: League[];
  onClose: () => void;
}

const ScorecardModal: React.FC<ScorecardModalProps> = ({ match, players, teams, leagues, onClose }) => {
  const leagueName = leagues.find(l => l.id === match.leagueId)?.name;
  const mvpName = match.mvpPlayerId ? players.find(p => p.id === match.mvpPlayerId)?.name : null;

  const renderInnings = (innings: Innings) => {
    if (!innings || (innings.batting.length === 0 && innings.bowling.length === 0)) return null;
    const batTeamName = teams.find(t => t.id === innings.battingTeamId)?.name || 'Unknown Team';

    return (
      <div className="mb-6 border border-border rounded-xl overflow-hidden">
        <div className="cricket-gradient p-4 flex justify-between items-center">
          <h3 className="text-lg font-bold text-primary-foreground">{batTeamName} Innings</h3>
          <span className="font-bold gold-gradient text-foreground px-4 py-1.5 rounded-full text-sm shadow-sm">
            {calcTeamScore(innings.batting, innings.extras)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground border-b border-border text-xs uppercase tracking-wider">
                <th className="p-3 pl-4 font-semibold">#</th>
                <th className="p-3 font-semibold">Batter</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold text-right">R</th>
                <th className="p-3 font-semibold text-right">B</th>
                <th className="p-3 font-semibold text-right">4s</th>
                <th className="p-3 font-semibold text-right">6s</th>
                <th className="p-3 font-semibold text-right pr-4">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {innings.batting.map((b, i) => {
                const batterName = players.find(p => p.id === b.playerId)?.name || 'Unknown';
                const outByName = players.find(p => p.id === b.outById)?.name || '';
                const sr = getBatSR(b.runs, b.balls);
                const isMvp = match.mvpPlayerId === b.playerId;
                return (
                  <tr key={i} className={`transition-colors ${isMvp ? 'bg-accent/15 hover:bg-accent/20' : 'bg-card hover:bg-muted/50'}`}>
                    <td className="p-3 pl-4 text-muted-foreground">{i + 1}</td>
                    <td className="p-3 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        {isMvp && <Award size={14} className="text-accent shrink-0" />}
                        <span>{batterName}</span>
                        {isMvp && <span className="text-[10px] bg-accent text-accent-foreground px-1.5 py-0.5 rounded-full font-bold">MVP</span>}
                      </div>
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {b.dismissal === 'Not Out' ? <span className="text-primary font-semibold">Not Out</span> :
                        `${b.dismissal} ${outByName ? `(b. ${outByName})` : ''}`}
                    </td>
                    <td className="p-3 font-bold text-right text-foreground">{b.runs}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.balls}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.fours}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.sixes}</td>
                    <td className="p-3 text-right text-muted-foreground pr-4">{sr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {innings.extras > 0 && (
          <div className="px-4 py-2 bg-accent/10 border-t border-border text-sm font-medium text-foreground">
            Extras: <span className="font-bold">{innings.extras}</span>
          </div>
        )}

        {innings.bowling.length > 0 && (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground border-b border-border text-xs uppercase tracking-wider">
                  <th className="p-3 font-semibold pl-4">Bowler</th>
                  <th className="p-3 font-semibold text-right">O</th>
                  <th className="p-3 font-semibold text-right">M</th>
                  <th className="p-3 font-semibold text-right">R</th>
                  <th className="p-3 font-semibold text-right">W</th>
                  <th className="p-3 font-semibold text-right pr-4">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {innings.bowling.map((b, i) => {
                  const bowlerName = players.find(p => p.id === b.playerId)?.name || 'Unknown';
                  const econ = getBowlEcon(b.runsConceded, oversToBalls(b.overs));
                  const isMvp = match.mvpPlayerId === b.playerId;
                  return (
                    <tr key={i} className={`transition-colors ${isMvp ? 'bg-accent/15 hover:bg-accent/20' : 'bg-card hover:bg-muted/50'}`}>
                      <td className="p-3 font-medium text-foreground pl-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isMvp && <Award size={14} className="text-accent shrink-0" />}
                          <span>{bowlerName}</span>
                          {isMvp && <span className="text-[10px] bg-accent text-accent-foreground px-1.5 py-0.5 rounded-full font-bold">MVP</span>}
                          {b.hattricks > 0 && <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-bold">Hat-trick!</span>}
                        </div>
                      </td>
                      <td className="p-3 text-right text-muted-foreground">{b.overs}</td>
                      <td className="p-3 text-right text-muted-foreground">{b.maidens}</td>
                      <td className="p-3 text-right text-muted-foreground">{b.runsConceded}</td>
                      <td className="p-3 font-bold text-right text-foreground">{b.wickets}</td>
                      <td className="p-3 text-right text-muted-foreground pr-4">{econ}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-foreground/60 backdrop-blur-sm z-50 flex justify-center items-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-border" onClick={e => e.stopPropagation()}>
        <div className="cricket-gradient p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-primary-foreground">{match.title}</h2>
            <p className="text-sm text-primary-foreground/70">{leagueName} • {match.season} • {match.date}</p>
          </div>
          <button onClick={onClose} className="p-2 text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 rounded-full transition-colors">
            <X size={24} />
          </button>
        </div>
        {mvpName && (
          <div className="px-6 py-3 bg-accent/15 border-b border-border flex items-center gap-2">
            <Award size={18} className="text-accent" />
            <span className="text-sm text-foreground"><b>Player of the Match:</b> {mvpName}</span>
          </div>
        )}
        <div className="p-6 overflow-y-auto">
          {renderInnings(match.innings1)}
          {renderInnings(match.innings2)}
        </div>
      </div>
    </div>
  );
};

// --- TEAM PROFILE VIEW ---
interface TP_Props {
  teamId: string;
  matches: Match[];
  teams: Team[];
  players: Player[];
  leagues: League[];
  onBack: () => void;
  onSelectPlayer?: (playerId: string) => void;
}

const TeamProfileView: React.FC<TP_Props> = ({ teamId, matches, teams, players, leagues, onBack, onSelectPlayer }) => {
  const team = teams.find(t => t.id === teamId);

  const teamMatches = useMemo(() => matches.filter(m => {
    const t1 = m.innings1?.battingTeamId || m.team1Id || '';
    const t2 = m.innings2?.battingTeamId || m.team2Id || '';
    return t1 === teamId || t2 === teamId;
  }), [matches, teamId]);

  const stats = useMemo(() => computeTeamStats(teamMatches, teamId), [teamMatches, teamId]);

  const seasons = useMemo(() => Array.from(new Set(teamMatches.map(m => m.season))).sort(), [teamMatches]);

  const seasonRows = useMemo(() => seasons.map(season => ({
    season,
    s: computeTeamStats(teamMatches.filter(m => m.season === season), teamId),
  })), [seasons, teamMatches, teamId]);

  const opponents = useMemo(() => {
    const map: Record<string, { played: number; won: number; lost: number; tied: number }> = {};
    teamMatches.forEach(m => {
      const t1 = m.innings1?.battingTeamId || m.team1Id || '';
      const t2 = m.innings2?.battingTeamId || m.team2Id || '';
      const opp = t1 === teamId ? t2 : t2 === teamId ? t1 : '';
      if (!opp) return;
      if (!map[opp]) map[opp] = { played: 0, won: 0, lost: 0, tied: 0 };
      map[opp].played += 1;
      const ownInn = t1 === teamId ? m.innings1 : m.innings2;
      const oppInn = t1 === teamId ? m.innings2 : m.innings1;
      const ownRuns = (ownInn?.batting || []).reduce((a, b) => a + (b.runs || 0), 0) + (ownInn?.extras || 0);
      const oppRuns = (oppInn?.batting || []).reduce((a, b) => a + (b.runs || 0), 0) + (oppInn?.extras || 0);
      if (ownRuns === 0 && oppRuns === 0) return;
      if (ownRuns === oppRuns) map[opp].tied += 1;
      else if (ownRuns > oppRuns) map[opp].won += 1;
      else map[opp].lost += 1;
    });
    return Object.entries(map)
      .map(([oppId, rec]) => ({ oppId, name: teams.find(t => t.id === oppId)?.name || 'Unknown', ...rec }))
      .sort((a, b) => b.played - a.played);
  }, [teamMatches, teamId, teams]);

  const topPlayers = useMemo(() => {
    const acc: Record<string, { runs: number; wkts: number; matches: Set<string>; innings: number; no: number }> = {};
    teamMatches.forEach(m => {
      const playerTeams = getMatchPlayerTeams(m);
      [m.innings1, m.innings2].forEach(inn => {
        (inn?.batting || []).forEach(b => {
          if (!b.playerId || playerTeams[b.playerId] !== teamId) return;
          if (!acc[b.playerId]) acc[b.playerId] = { runs: 0, wkts: 0, matches: new Set(), innings: 0, no: 0 };
          const a = acc[b.playerId];
          a.runs += b.runs || 0; a.innings += 1;
          a.matches.add(m.id);
          if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt') a.no += 1;
        });
        (inn?.bowling || []).forEach(b => {
          if (!b.playerId || playerTeams[b.playerId] !== teamId) return;
          if (!acc[b.playerId]) acc[b.playerId] = { runs: 0, wkts: 0, matches: new Set(), innings: 0, no: 0 };
          const a = acc[b.playerId];
          a.wkts += b.wickets || 0;
          a.matches.add(m.id);
        });
      });
    });
    return Object.entries(acc)
      .map(([pid, a]) => ({
        playerId: pid,
        name: players.find(p => p.id === pid)?.name || 'Unknown',
        runs: a.runs, wkts: a.wkts, matches: a.matches.size, innings: a.innings, no: a.no,
        score: a.runs + a.wkts * 20,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }, [teamMatches, teamId, players]);

  if (!team) {
    return (
      <div className="space-y-4">
        <button onClick={onBack} className="flex items-center text-sm text-primary font-medium"><ChevronLeft size={16} className="mr-1" /> Back to comparison</button>
        <p className="text-muted-foreground">Team not found.</p>
      </div>
    );
  }

  const grouped = TEAM_STAT_DEFS.reduce<Record<string, typeof TEAM_STAT_DEFS>>((acc, d) => {
    (acc[d.group] = acc[d.group] || []).push(d);
    return acc;
  }, {});

  return (
    <div className="space-y-6 pb-10">
      <button onClick={onBack} className="flex items-center text-sm text-primary font-medium">
        <ChevronLeft size={16} className="mr-1" /> Back to comparison
      </button>

      {/* Header */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="cricket-gradient p-5 flex items-center gap-3">
          <div className="w-12 h-12 gold-gradient rounded-xl flex items-center justify-center shadow-md shrink-0">
            <Trophy size={24} className="text-foreground" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-primary-foreground">{team.name}</h2>
            <p className="text-xs text-primary-foreground/70">
              {seasons.length} season{seasons.length !== 1 ? 's' : ''} · {stats.matches} matches · {leagues.filter(l => teamMatches.some(m => m.leagueId === l.id)).map(l => l.name).join(', ') || 'No league'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border border-t border-border">
          {[
            { label: 'Matches', value: stats.matches },
            { label: 'Won', value: stats.wins },
            { label: 'Win %', value: stats.winPct.toFixed(1) + '%' },
            { label: 'Runs Scored', value: stats.runsScored },
          ].map(q => (
            <div key={q.label} className="p-3 text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">{q.label}</p>
              <p className="font-extrabold text-lg text-foreground mt-0.5">{q.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* All team stats */}
      {Object.entries(grouped).map(([group, defs]) => (
        <div key={group} className="bg-card rounded-2xl border border-border p-4">
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            {group === 'Bowling' ? <Target size={15} className="text-primary" /> :
              group === 'Records' ? <Award size={15} className="text-accent" /> :
                group === 'Scoring' ? <Activity size={15} className="text-primary" /> :
                  <Swords size={15} className="text-primary" />}
            {group}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {defs.map(d => (
              <div key={String(d.key)} className="bg-muted/40 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">{d.label}</p>
                <p className="font-bold text-foreground mt-0.5">{formatTeamStat(d, stats[d.key] as number)}</p>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Season by season */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2"><Trophy size={15} className="text-accent" /> Season by Season</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[560px]">
            <thead>
              <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                <th className="p-3 pl-4">Season</th><th className="p-3 text-right">P</th><th className="p-3 text-right">W</th>
                <th className="p-3 text-right">L</th><th className="p-3 text-right">T</th>
                <th className="p-3 text-right">Win%</th><th className="p-3 text-right">Runs</th><th className="p-3 text-right pr-4">Wkts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {seasonRows.length === 0 && (
                <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">No matches yet.</td></tr>
              )}
              {seasonRows.map(({ season, s }) => (
                <tr key={season} className="hover:bg-primary/5 transition-colors">
                  <td className="p-3 pl-4 font-semibold text-foreground">{season}</td>
                  <td className="p-3 text-right text-muted-foreground">{s.matches}</td>
                  <td className="p-3 text-right font-bold text-foreground">{s.wins}</td>
                  <td className="p-3 text-right text-muted-foreground">{s.losses}</td>
                  <td className="p-3 text-right text-muted-foreground">{s.ties}</td>
                  <td className="p-3 text-right text-muted-foreground">{s.winPct.toFixed(1)}%</td>
                  <td className="p-3 text-right text-muted-foreground">{s.runsScored}</td>
                  <td className="p-3 text-right text-muted-foreground pr-4">{s.wicketsTaken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* vs Opponents */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2"><Swords size={15} className="text-primary" /> Record vs Opponents</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[480px]">
            <thead>
              <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                <th className="p-3 pl-4">Opponent</th><th className="p-3 text-right">P</th>
                <th className="p-3 text-right">W</th><th className="p-3 text-right">L</th><th className="p-3 text-right pr-4">T</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {opponents.length === 0 && (
                <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No opponents yet.</td></tr>
              )}
              {opponents.map(o => (
                <tr key={o.oppId} className="hover:bg-primary/5 transition-colors">
                  <td className="p-3 pl-4 font-semibold text-foreground">{o.name}</td>
                  <td className="p-3 text-right text-muted-foreground">{o.played}</td>
                  <td className="p-3 text-right font-bold text-primary">{o.won}</td>
                  <td className="p-3 text-right text-muted-foreground">{o.lost}</td>
                  <td className="p-3 text-right text-muted-foreground pr-4">{o.tied}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top performers */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2"><Users size={15} className="text-primary" /> Top Performers for {team.name}</h3>
        </div>
        <div className="divide-y divide-border">
          {topPlayers.length === 0 && <p className="p-4 text-sm text-muted-foreground text-center">No player data yet.</p>}
          {topPlayers.map((p, i) => (
            <button key={p.playerId} onClick={() => onSelectPlayer?.(p.playerId)}
              className="w-full flex items-center justify-between p-3 hover:bg-muted/40 transition-colors text-left">
              <div className="flex items-center gap-3">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${i === 0 ? 'bg-accent text-accent-foreground' : i < 3 ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{i + 1}</span>
                <div>
                  <span className="font-semibold text-foreground block">{p.name}</span>
                  <span className="text-[10px] text-muted-foreground">{p.matches} matches · {p.innings} innings</span>
                </div>
              </div>
              <div className="text-xs text-muted-foreground flex gap-3 items-center">
                <span><b className="text-foreground">{p.runs}</b> R</span>
                <span><b className="text-foreground">{p.wkts}</b> W</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// --- COMPARE PLAYERS VIEW ---
interface CP_Props {
  matches: Match[];
  players: Player[];
  leagues: League[];
  onSelectPlayer?: (id: string) => void;
}

type CP_StatKind = 'batting' | 'bowling';

interface CP_StatDef {
  key: string;
  label: string;
  kind: CP_StatKind;
  group: string;
  format?: (v: number) => string;
  higherIsBetter?: boolean;
}

const STAT_DEFS: CP_StatDef[] = [
  // Batting
  { key: 'runs', label: 'Runs', kind: 'batting', group: 'Aggregate' },
  { key: 'matches', label: 'Matches', kind: 'batting', group: 'Aggregate' },
  { key: 'inn', label: 'Innings', kind: 'batting', group: 'Aggregate' },
  { key: 'balls', label: 'Balls Faced', kind: 'batting', group: 'Aggregate' },
  { key: 'fours', label: '4s', kind: 'batting', group: 'Aggregate' },
  { key: 'sixes', label: '6s', kind: 'batting', group: 'Aggregate' },
  { key: 'boundaries', label: 'Boundaries (4+6)', kind: 'batting', group: 'Aggregate' },
  { key: 'notOuts', label: 'Not Outs', kind: 'batting', group: 'Aggregate' },
  { key: 'highest', label: 'Highest Score', kind: 'batting', group: 'Single Innings' },
  { key: 'mostFoursInn', label: 'Most 4s in Inn', kind: 'batting', group: 'Single Innings' },
  { key: 'mostSixesInn', label: 'Most 6s in Inn', kind: 'batting', group: 'Single Innings' },
  { key: 'mostBallsInn', label: 'Most Balls in Inn', kind: 'batting', group: 'Single Innings' },
  { key: 'mostRunsInMatch', label: 'Most Runs in Match', kind: 'batting', group: 'Single Innings' },
  { key: 'highestSrInMatch30Plus', label: 'Best SR (30+ inn)', kind: 'batting', group: 'Single Innings', format: v => v.toFixed(2) },
  { key: 'fifties', label: '50s', kind: 'batting', group: 'Milestones' },
  { key: 'fiftyPlus', label: '50+ Innings', kind: 'batting', group: 'Milestones' },
  { key: 'thirtyPlus', label: '30+ Innings', kind: 'batting', group: 'Milestones' },
  { key: 'ducks', label: 'Ducks', kind: 'batting', group: 'Milestones', higherIsBetter: false },
  { key: 'avg', label: 'Average', kind: 'batting', group: 'Rates', format: v => v.toFixed(2) },
  { key: 'sr', label: 'Strike Rate', kind: 'batting', group: 'Rates', format: v => v.toFixed(2) },
  { key: 'pctBdry', label: '% Runs in Boundaries', kind: 'batting', group: 'Rates', format: v => v.toFixed(1) + '%' },
  // Bowling
  { key: 'wkts', label: 'Wickets', kind: 'bowling', group: 'Aggregate' },
  { key: 'bMatches', label: 'Matches', kind: 'bowling', group: 'Aggregate' },
  { key: 'bInn', label: 'Innings', kind: 'bowling', group: 'Aggregate' },
  { key: 'overs', label: 'Overs', kind: 'bowling', group: 'Aggregate', format: v => ballsToOvers(v) },
  { key: 'maidens', label: 'Maidens', kind: 'bowling', group: 'Aggregate' },
  { key: 'hattricks', label: 'Hat-tricks', kind: 'bowling', group: 'Aggregate' },
  { key: 'runsConceded', label: 'Runs Conceded', kind: 'bowling', group: 'Aggregate', higherIsBetter: false },
  { key: 'bestFigures', label: 'Best Figures', kind: 'bowling', group: 'Single Innings', format: v => {
    const w = Math.floor(v / 1000); const r = 1000 - (v % 1000); return v <= 0 ? '—' : `${w}/${r}`;
  } },
  { key: 'bestWktsInMatch', label: 'Best Wkts in Match', kind: 'bowling', group: 'Single Innings' },
  { key: 'threeW', label: '3-Wkt Hauls', kind: 'bowling', group: 'Single Innings' },
  { key: 'fourW', label: '4-Wkt Hauls', kind: 'bowling', group: 'Single Innings' },
  { key: 'fiveW', label: '5-Wkt Hauls', kind: 'bowling', group: 'Single Innings' },
  { key: 'econ', label: 'Economy', kind: 'bowling', group: 'Rates', format: v => v.toFixed(2), higherIsBetter: false },
  { key: 'bAvg', label: 'Bowling Avg', kind: 'bowling', group: 'Rates', format: v => v.toFixed(2), higherIsBetter: false },
  { key: 'bSr', label: 'Bowling SR', kind: 'bowling', group: 'Rates', format: v => v.toFixed(2), higherIsBetter: false },
];

const computePlayerStats = (matches: Match[], playerId: string): Record<string, number> => {
  let runs = 0, ballsF = 0, fours = 0, sixes = 0, inn = 0, no = 0, fifties = 0, fiftyPlus = 0,
      thirtyPlus = 0, ducks = 0, highest = 0, mostFoursInn = 0, mostSixesInn = 0, mostBallsInn = 0,
      highestSrInMatch30Plus = 0, mostRunsInMatch = 0, notOuts = 0;
  let wkts = 0, ballsB = 0, runsC = 0, maidens = 0, hattricks = 0, bInn = 0,
      bestWkts = 0, bestRuns = 0, threeW = 0, fourW = 0, fiveW = 0, bestWktsInMatch = 0;
  const matchesBat = new Set<string>();
  const matchesBowl = new Set<string>();

  matches.forEach(m => {
    let runsInMatch = 0; let wktsInMatch = 0;
    [m.innings1, m.innings2].forEach(innObj => {
      (innObj?.batting || []).forEach(b => {
        if (b.playerId !== playerId) return;
        matchesBat.add(m.id);
        inn += 1; runs += b.runs; ballsF += b.balls; fours += b.fours; sixes += b.sixes;
        runsInMatch += b.runs;
        if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt') { no += 1; notOuts += 1; }
        if (b.runs >= 50) { fifties += 1; fiftyPlus += 1; }
        if (b.runs >= 30) thirtyPlus += 1;
        if (b.runs === 0 && b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '') ducks += 1;
        if (b.runs > highest) highest = b.runs;
        if (b.fours > mostFoursInn) mostFoursInn = b.fours;
        if (b.sixes > mostSixesInn) mostSixesInn = b.sixes;
        if (b.balls > mostBallsInn) mostBallsInn = b.balls;
        if (b.runs >= 30 && b.balls > 0) {
          const sr = (b.runs / b.balls) * 100;
          if (sr > highestSrInMatch30Plus) highestSrInMatch30Plus = sr;
        }
      });
      (innObj?.bowling || []).forEach(b => {
        if (b.playerId !== playerId) return;
        matchesBowl.add(m.id);
        const balls = oversToBalls(b.overs);
        bInn += 1; ballsB += balls; runsC += b.runsConceded; wkts += b.wickets;
        maidens += b.maidens; hattricks += b.hattricks;
        wktsInMatch += b.wickets;
        if (b.wickets >= 3) threeW += 1;
        if (b.wickets >= 4) fourW += 1;
        if (b.wickets >= 5) fiveW += 1;
        if (b.wickets > bestWkts || (b.wickets === bestWkts && b.runsConceded < bestRuns)) {
          bestWkts = b.wickets; bestRuns = b.runsConceded;
        }
      });
    });
    if (runsInMatch > mostRunsInMatch) mostRunsInMatch = runsInMatch;
    if (wktsInMatch > bestWktsInMatch) bestWktsInMatch = wktsInMatch;
  });

  const dismissed = inn - no;
  const avg = dismissed > 0 ? runs / dismissed : 0;
  const sr = ballsF > 0 ? (runs / ballsF) * 100 : 0;
  const pctBdry = runs > 0 ? ((fours * 4 + sixes * 6) / runs) * 100 : 0;
  const econ = ballsB > 0 ? runsC / (ballsB / 6) : 0;
  const bAvg = wkts > 0 ? runsC / wkts : 0;
  const bSr = wkts > 0 ? ballsB / wkts : 0;
  const bestFigures = bestWkts > 0 ? bestWkts * 1000 + (1000 - bestRuns) : 0;

  return {
    runs, matches: matchesBat.size, inn, balls: ballsF, fours, sixes,
    boundaries: fours + sixes, notOuts, highest, mostFoursInn, mostSixesInn, mostBallsInn,
    mostRunsInMatch, highestSrInMatch30Plus, fifties, fiftyPlus, thirtyPlus, ducks,
    avg, sr, pctBdry,
    wkts, bMatches: matchesBowl.size, bInn, overs: ballsB, maidens, hattricks,
    runsConceded: runsC, bestFigures, bestWktsInMatch, threeW, fourW, fiveW,
    econ, bAvg, bSr,
  };
};

const ComparePlayersView: React.FC<CP_Props> = ({ matches, players, leagues, onSelectPlayer }) => {
  const [filterLeague, setFilterLeague] = useState('all');
  const [filterSeason, setFilterSeason] = useState('all');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [selectedStats, setSelectedStats] = useState<string[]>(['runs', 'avg', 'sr', 'wkts', 'econ']);
  const [search, setSearch] = useState('');

  const allSeasons = useMemo(() => {
    const s = new Set<string>();
    matches.forEach(m => s.add(m.season));
    return Array.from(s).sort();
  }, [matches]);

  const filteredMatches = useMemo(() => matches.filter(m => {
    if (filterLeague !== 'all' && m.leagueId !== filterLeague) return false;
    if (filterSeason !== 'all' && m.season !== filterSeason) return false;
    return true;
  }), [matches, filterLeague, filterSeason]);

  const playerStats = useMemo(() => {
    const out: Record<string, Record<string, number>> = {};
    selectedPlayerIds.forEach(pid => { out[pid] = computePlayerStats(filteredMatches, pid); });
    return out;
  }, [filteredMatches, selectedPlayerIds]);

  const playerOptions = useMemo(() => {
    const q = search.toLowerCase();
    return players
      .filter(p => !selectedPlayerIds.includes(p.id) && (!q || p.name.toLowerCase().includes(q)))
      .slice(0, 12);
  }, [players, selectedPlayerIds, search]);

  const groupedStats = useMemo(() => {
    const out: Record<string, CP_StatDef[]> = {};
    STAT_DEFS.forEach(d => { const k = `${d.kind === 'batting' ? '🏏 Batting' : '🎯 Bowling'} · ${d.group}`; (out[k] = out[k] || []).push(d); });
    return out;
  }, []);

  const togglePlayer = (id: string) => {
    setSelectedPlayerIds(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    setSearch('');
  };
  const toggleStat = (key: string) => {
    setSelectedStats(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const getBestPidForStat = (def: CP_StatDef): string | null => {
    if (selectedPlayerIds.length === 0) return null;
    const higher = def.higherIsBetter !== false;
    let bestPid: string | null = null;
    let bestVal = higher ? -Infinity : Infinity;
    selectedPlayerIds.forEach(pid => {
      const v = playerStats[pid]?.[def.key] ?? 0;
      if (v === 0 && !higher) return; // ignore 0 averages for "lower is better"
      if (higher ? v > bestVal : v < bestVal) { bestVal = v; bestPid = pid; }
    });
    return bestVal === -Infinity || bestVal === Infinity ? null : bestPid;
  };

  const visibleStatDefs = STAT_DEFS.filter(d => selectedStats.includes(d.key));

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Users size={24} className="text-primary" /> Player Comparison
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Compare any number of players across the stats you choose.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterLeague} onChange={e => setFilterLeague(e.target.value)}>
          <option value="all">All Leagues</option>
          {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterSeason} onChange={e => setFilterSeason(e.target.value)}>
          <option value="all">All Seasons</option>
          {allSeasons.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Player picker */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Players ({selectedPlayerIds.length})</h3>
        </div>
        {selectedPlayerIds.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedPlayerIds.map(pid => {
              const p = players.find(x => x.id === pid);
              return (
                <span key={pid} className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-xs font-semibold">
                  {p?.name || 'Unknown'}
                  <button onClick={() => togglePlayer(pid)} className="hover:bg-primary/20 rounded-full p-0.5"><X size={12} /></button>
                </span>
              );
            })}
          </div>
        )}
        <input
          type="text" placeholder="Search players to add..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full p-2.5 text-sm border border-border rounded-xl bg-background text-foreground"
        />
        {search && playerOptions.length > 0 && (
          <div className="max-h-48 overflow-y-auto border border-border rounded-xl divide-y divide-border">
            {playerOptions.map(p => (
              <button key={p.id} onClick={() => togglePlayer(p.id)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2">
                <Plus size={14} className="text-primary" /> {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stat picker */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Stats ({selectedStats.length})</h3>
          <div className="flex gap-2">
            <button onClick={() => setSelectedStats(STAT_DEFS.map(s => s.key))} className="text-xs font-semibold text-primary hover:underline">Select all</button>
            <button onClick={() => setSelectedStats([])} className="text-xs font-semibold text-muted-foreground hover:underline">Clear</button>
          </div>
        </div>
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          {Object.entries(groupedStats).map(([group, defs]) => (
            <div key={group}>
              <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {defs.map(d => {
                  const active = selectedStats.includes(d.key);
                  return (
                    <button key={d.key} onClick={() => toggleStat(d.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70'}`}>
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Comparison table */}
      {selectedPlayerIds.length === 0 || visibleStatDefs.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
          {selectedPlayerIds.length === 0 ? 'Select at least one player to compare.' : 'Select at least one stat to compare.'}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 font-semibold text-muted-foreground sticky left-0 bg-muted/50 z-10">Stat</th>
                {selectedPlayerIds.map(pid => {
                  const p = players.find(x => x.id === pid);
                  return (
                    <th key={pid} className="text-center p-3 font-semibold text-foreground whitespace-nowrap">
                      <button onClick={() => onSelectPlayer?.(pid)} className="hover:text-primary hover:underline">
                        {p?.name || 'Unknown'}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleStatDefs.map(def => {
                const bestPid = getBestPidForStat(def);
                return (
                  <tr key={def.key} className="border-t border-border">
                    <td className="p-3 sticky left-0 bg-card z-10">
                      <div className="font-medium text-foreground">{def.label}</div>
                      <div className="text-[10px] text-muted-foreground uppercase flex items-center gap-1">
                        {def.kind === 'batting' ? <Activity size={10} /> : <Target size={10} />}
                        {def.group}
                      </div>
                    </td>
                    {selectedPlayerIds.map(pid => {
                      const v = playerStats[pid]?.[def.key] ?? 0;
                      const isBest = pid === bestPid && selectedPlayerIds.length > 1;
                      const display = def.format ? def.format(v) : (Number.isInteger(v) ? v : v.toFixed(2));
                      return (
                        <td key={pid} className={`text-center p-3 font-mono ${isBest ? 'bg-primary/10 text-primary font-bold' : 'text-foreground'}`}>
                          {display}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// --- COMPARE TEAMS VIEW ---
interface CT_Props {
  matches: Match[];
  teams: Team[];
  players: Player[];
  leagues: League[];
  onSelectPlayer?: (playerId: string) => void;
}

const CT_DEFAULT_STATS = ['matches', 'wins', 'winPct', 'runsScored', 'wicketsTaken', 'highestTotal', 'avgScore', 'econ'];

const CompareTeamsView: React.FC<CT_Props> = ({ matches, teams, players, leagues, onSelectPlayer }) => {
  const [filterLeague, setFilterLeague] = useState('all');
  const [filterSeason, setFilterSeason] = useState('all');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedStats, setSelectedStats] = useState<string[]>(CT_DEFAULT_STATS);
  const [search, setSearch] = useState('');
  const [viewingTeamId, setViewingTeamId] = useState<string | null>(null);

  const allSeasons = useMemo(() => {
    const s = new Set<string>();
    matches.forEach(m => s.add(m.season));
    return Array.from(s).sort();
  }, [matches]);

  const filteredMatches = useMemo(() => matches.filter(m => {
    if (filterLeague !== 'all' && m.leagueId !== filterLeague) return false;
    if (filterSeason !== 'all' && m.season !== filterSeason) return false;
    return true;
  }), [matches, filterLeague, filterSeason]);

  const teamStats = useMemo(() => {
    const out: Record<string, ReturnType<typeof computeTeamStats>> = {};
    selectedTeamIds.forEach(tid => { out[tid] = computeTeamStats(filteredMatches, tid); });
    return out;
  }, [filteredMatches, selectedTeamIds]);

  const teamOptions = useMemo(() => {
    const q = search.toLowerCase();
    return teams
      .filter(t => !selectedTeamIds.includes(t.id) && (!q || t.name.toLowerCase().includes(q)))
      .slice(0, 12);
  }, [teams, selectedTeamIds, search]);

  const groupedStats = useMemo(() => {
    const out: Record<string, TeamStatDef[]> = {};
    TEAM_STAT_DEFS.forEach(d => { (out[d.group] = out[d.group] || []).push(d); });
    return out;
  }, []);

  const toggleTeam = (id: string) => {
    setSelectedTeamIds(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
    setSearch('');
  };
  const toggleStat = (key: string) => {
    setSelectedStats(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const getBestTidForStat = (def: TeamStatDef): string | null => {
    if (selectedTeamIds.length === 0) return null;
    const higher = def.higherIsBetter !== false;
    let bestTid: string | null = null;
    let bestVal = higher ? -Infinity : Infinity;
    selectedTeamIds.forEach(tid => {
      const v = teamStats[tid]?.[def.key] as number ?? 0;
      if (v === 0 && !higher) return; // ignore zero values for "lower is better"
      if (higher ? v > bestVal : v < bestVal) { bestVal = v; bestTid = tid; }
    });
    return bestVal === -Infinity || bestVal === Infinity ? null : bestTid;
  };

  const visibleStatDefs = TEAM_STAT_DEFS.filter(d => selectedStats.includes(String(d.key)));

  if (viewingTeamId) {
    return (
      <TeamProfileView
        teamId={viewingTeamId}
        matches={matches}
        teams={teams}
        players={players}
        leagues={leagues}
        onBack={() => setViewingTeamId(null)}
        onSelectPlayer={onSelectPlayer}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Swords size={24} className="text-primary" /> Team Comparison
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Compare any number of teams across their leaderboard stats. Tap a team name for its full profile.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterLeague} onChange={e => setFilterLeague(e.target.value)}>
          <option value="all">All Leagues</option>
          {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterSeason} onChange={e => setFilterSeason(e.target.value)}>
          <option value="all">All Seasons</option>
          {allSeasons.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Team picker */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Teams ({selectedTeamIds.length})</h3>
        </div>
        {selectedTeamIds.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedTeamIds.map(tid => {
              const t = teams.find(x => x.id === tid);
              return (
                <span key={tid} className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-xs font-semibold">
                  {t?.name || 'Unknown'}
                  <button onClick={() => toggleTeam(tid)} className="hover:bg-primary/20 rounded-full p-0.5"><X size={12} /></button>
                </span>
              );
            })}
          </div>
        )}
        <input
          type="text" placeholder="Search teams to add..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full p-2.5 text-sm border border-border rounded-xl bg-background text-foreground"
        />
        {search && teamOptions.length > 0 && (
          <div className="max-h-48 overflow-y-auto border border-border rounded-xl divide-y divide-border">
            {teamOptions.map(t => (
              <button key={t.id} onClick={() => toggleTeam(t.id)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2">
                <Plus size={14} className="text-primary" /> {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stat picker */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Stats ({selectedStats.length})</h3>
          <div className="flex gap-2">
            <button onClick={() => setSelectedStats(TEAM_STAT_DEFS.map(s => String(s.key)))} className="text-xs font-semibold text-primary hover:underline">Select all</button>
            <button onClick={() => setSelectedStats([])} className="text-xs font-semibold text-muted-foreground hover:underline">Clear</button>
          </div>
        </div>
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          {Object.entries(groupedStats).map(([group, defs]) => (
            <div key={group}>
              <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {defs.map(d => {
                  const active = selectedStats.includes(String(d.key));
                  return (
                    <button key={String(d.key)} onClick={() => toggleStat(String(d.key))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70'}`}>
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Comparison table */}
      {selectedTeamIds.length === 0 || visibleStatDefs.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
          {selectedTeamIds.length === 0 ? 'Select at least one team to compare.' : 'Select at least one stat to compare.'}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 font-semibold text-muted-foreground sticky left-0 bg-muted/50 z-10">Stat</th>
                {selectedTeamIds.map(tid => {
                  const t = teams.find(x => x.id === tid);
                  return (
                    <th key={tid} className="text-center p-3 font-semibold text-foreground whitespace-nowrap">
                      <button onClick={() => setViewingTeamId(tid)} className="hover:text-primary hover:underline">
                        {t?.name || 'Unknown'}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleStatDefs.map(def => {
                const bestTid = getBestTidForStat(def);
                return (
                  <tr key={String(def.key)} className="border-t border-border">
                    <td className="p-3 sticky left-0 bg-card z-10">
                      <div className="font-medium text-foreground">{def.label}</div>
                      <div className="text-[10px] text-muted-foreground uppercase">{def.group}</div>
                    </td>
                    {selectedTeamIds.map(tid => {
                      const v = teamStats[tid]?.[def.key] as number ?? 0;
                      const isBest = tid === bestTid && selectedTeamIds.length > 1;
                      return (
                        <td key={tid} className={`text-center p-3 font-mono ${isBest ? 'bg-primary/10 text-primary font-bold' : 'text-foreground'}`}>
                          {formatTeamStat(def, v)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// --- PLAYER PROFILE VIEW ---
interface PlayerProfileViewProps {
  matches: Match[];
  players: Player[];
  leagues: League[];
  teams: Team[];
  initialPlayerId?: string | null;
  onClearInitial?: () => void;
}

const PP_computeStats = (selectedPlayerId: string, matchesToScan: Match[]) => {
  const bat = { inn: 0, no: 0, runs: 0, balls: 0, fours: 0, sixes: 0, fifties: 0, thirties: 0, ducks: 0, highest: 0 };
  const bowl = { inn: 0, ballsBowled: 0, runs: 0, wkts: 0, maidens: 0, hattricks: 0, bestWkts: 0, bestRuns: 0 };

  matchesToScan.forEach(m => {
    const allBat = [...(m.innings1?.batting || []), ...(m.innings2?.batting || [])];
    const allBowl = [...(m.innings1?.bowling || []), ...(m.innings2?.bowling || [])];

    allBat.filter(b => b.playerId === selectedPlayerId).forEach(b => {
      bat.inn += 1; bat.runs += b.runs; bat.balls += b.balls; bat.fours += b.fours; bat.sixes += b.sixes;
      if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt') bat.no += 1;
      if (b.runs >= 50) bat.fifties += 1;
      if (b.runs >= 30 && b.runs < 50) bat.thirties += 1;
      if (b.runs === 0 && b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '') bat.ducks += 1;
      if (b.runs > bat.highest) bat.highest = b.runs;
    });

    allBowl.filter(b => b.playerId === selectedPlayerId).forEach(b => {
      bowl.inn += 1; bowl.ballsBowled += oversToBalls(b.overs); bowl.runs += b.runsConceded;
      bowl.wkts += b.wickets; bowl.maidens += b.maidens; bowl.hattricks += b.hattricks;
      if (b.wickets > bowl.bestWkts || (b.wickets === bowl.bestWkts && b.runsConceded < bowl.bestRuns)) {
        bowl.bestWkts = b.wickets; bowl.bestRuns = b.runsConceded;
      }
    });
  });

  return { bat, bowl };
};

const PlayerProfileView: React.FC<PlayerProfileViewProps> = ({ matches, players, leagues, teams, initialPlayerId, onClearInitial }) => {
  const [search, setSearch] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(initialPlayerId || null);
  const [filterLeague, setFilterLeague] = useState('all');
  const [filterSeason, setFilterSeason] = useState('all');
  const [allRankingsOpen, setAllRankingsOpen] = useState(false);
  const [showAllMatches, setShowAllMatches] = useState(false);

  useEffect(() => {
    if (initialPlayerId) setSelectedPlayerId(initialPlayerId);
  }, [initialPlayerId]);

  const filteredPlayers = useMemo(() =>
    players.filter(p => p.name.toLowerCase().includes(search.toLowerCase())),
    [players, search]
  );

  const allSeasons = useMemo(() => {
    const s = new Set<string>();
    matches.forEach(m => s.add(m.season));
    return Array.from(s).sort();
  }, [matches]);

  const { overall, perTeam, matchLog, byPosition, rankings } = useMemo<{ overall: any; perTeam: any[]; matchLog: any[]; byPosition: any[]; rankings: Record<string, { label: string; group: 'Batting' | 'Bowling'; data: { rank: number | null; total: number; value: number }; format?: (v: number) => string }> }>(() => {
    if (!selectedPlayerId) return { overall: null, perTeam: [], matchLog: [], byPosition: [], rankings: {} };

    const filtered = matches.filter(m => {
      if (filterLeague !== 'all' && m.leagueId !== filterLeague) return false;
      if (filterSeason !== 'all' && m.season !== filterSeason) return false;
      return true;
    });

    const overallStats = PP_computeStats(selectedPlayerId, filtered);

    // Per-team breakdown
    const teamMatchMap: Record<string, Match[]> = {};
    filtered.forEach(m => {
      const battedInn1 = m.innings1?.batting?.some(b => b.playerId === selectedPlayerId);
      const bowledInn1 = m.innings1?.bowling?.some(b => b.playerId === selectedPlayerId);
      const battedInn2 = m.innings2?.batting?.some(b => b.playerId === selectedPlayerId);
      const bowledInn2 = m.innings2?.bowling?.some(b => b.playerId === selectedPlayerId);

      const teamsForThisMatch = new Set<string>();
      if (battedInn1) teamsForThisMatch.add(m.innings1.battingTeamId);
      if (battedInn2) teamsForThisMatch.add(m.innings2.battingTeamId);
      if (bowledInn1) teamsForThisMatch.add(m.innings2.battingTeamId);
      if (bowledInn2) teamsForThisMatch.add(m.innings1.battingTeamId);

      teamsForThisMatch.forEach(tId => {
        if (!tId) return;
        if (!teamMatchMap[tId]) teamMatchMap[tId] = [];
        teamMatchMap[tId].push(m);
      });
    });

    const perTeamArr = Object.keys(teamMatchMap).map(tId => {
      const team = teams.find(t => t.id === tId);
      const stats = PP_computeStats(selectedPlayerId, teamMatchMap[tId]);
      return { teamId: tId, teamName: team?.name || 'Unknown Team', ...stats };
    }).sort((a, b) => (b.bat.runs + b.bowl.wkts * 20) - (a.bat.runs + a.bowl.wkts * 20));

    // Stats by batting position
    const posMap: Record<number, { inn: number; runs: number; highest: number; balls: number }> = {};
    filtered.forEach(m => {
      [(m.innings1?.batting || []), (m.innings2?.batting || [])].forEach(arr => {
        arr.forEach((b, idx) => {
          if (b.playerId !== selectedPlayerId) return;
          const pos = idx + 1;
          if (!posMap[pos]) posMap[pos] = { inn: 0, runs: 0, highest: 0, balls: 0 };
          posMap[pos].inn += 1;
          posMap[pos].runs += b.runs;
          posMap[pos].balls += b.balls;
          if (b.runs > posMap[pos].highest) posMap[pos].highest = b.runs;
        });
      });
    });
    const byPosition = Object.keys(posMap).map(p => ({ position: Number(p), ...posMap[Number(p)] })).sort((a, b) => a.position - b.position);

    // Leaderboard rankings — many more categories
    type RankAgg = {
      runs: number; balls: number; wkts: number; sixes: number; fours: number; fifties: number; thirties: number;
      ducks: number; ballsBowled: number; runsConceded: number; maidens: number; hattricks: number;
      highest: number; bestWkts: number; bestRuns: number; mostFoursInn: number; mostSixesInn: number;
      inn: number; no: number; bowlInn: number;
    };
    const allStats: Record<string, RankAgg> = {};
    const ensure = (pid: string) => {
      if (!allStats[pid]) allStats[pid] = { runs: 0, balls: 0, wkts: 0, sixes: 0, fours: 0, fifties: 0, thirties: 0, ducks: 0, ballsBowled: 0, runsConceded: 0, maidens: 0, hattricks: 0, highest: 0, bestWkts: 0, bestRuns: 0, mostFoursInn: 0, mostSixesInn: 0, inn: 0, no: 0, bowlInn: 0 };
      return allStats[pid];
    };
    filtered.forEach(m => {
      [...(m.innings1?.batting || []), ...(m.innings2?.batting || [])].forEach(b => {
        if (!b.playerId) return;
        const s = ensure(b.playerId);
        s.runs += b.runs; s.balls += b.balls; s.sixes += b.sixes; s.fours += b.fours; s.inn += 1;
        if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt') s.no += 1;
        if (b.runs >= 50) s.fifties += 1;
        if (b.runs >= 30 && b.runs < 50) s.thirties += 1;
        if (b.runs === 0 && b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '') s.ducks += 1;
        if (b.runs > s.highest) s.highest = b.runs;
        if (b.fours > s.mostFoursInn) s.mostFoursInn = b.fours;
        if (b.sixes > s.mostSixesInn) s.mostSixesInn = b.sixes;
      });
      [...(m.innings1?.bowling || []), ...(m.innings2?.bowling || [])].forEach(b => {
        if (!b.playerId) return;
        const s = ensure(b.playerId);
        s.wkts += b.wickets; s.maidens += b.maidens; s.hattricks += b.hattricks;
        s.runsConceded += b.runsConceded; s.ballsBowled += oversToBalls(b.overs); s.bowlInn += 1;
        if (b.wickets > s.bestWkts || (b.wickets === s.bestWkts && b.runsConceded < s.bestRuns)) {
          s.bestWkts = b.wickets; s.bestRuns = b.runsConceded;
        }
      });
    });

    // Compute rank by extractor (higher = better unless asc=true)
    const rankBy = (extractor: (s: RankAgg) => number, asc = false, minThreshold?: (s: RankAgg) => boolean) => {
      const arr = Object.entries(allStats)
        .filter(([_, s]) => !minThreshold || minThreshold(s))
        .map(([pid, s]) => ({ pid, val: extractor(s) }))
        .filter(a => a.val !== Infinity && !isNaN(a.val))
        .sort((a, b) => asc ? a.val - b.val : b.val - a.val);
      const idx = arr.findIndex(a => a.pid === selectedPlayerId);
      return { rank: idx >= 0 ? idx + 1 : null, total: arr.length, value: idx >= 0 ? arr[idx].val : 0 };
    };

    const rankings: Record<string, { label: string; group: 'Batting' | 'Bowling'; data: { rank: number | null; total: number; value: number }; format?: (v: number) => string }> = {
      runs: { label: 'Most Runs', group: 'Batting', data: rankBy(s => s.runs) },
      highest: { label: 'Highest Score', group: 'Batting', data: rankBy(s => s.highest) },
      sixes: { label: 'Most 6s', group: 'Batting', data: rankBy(s => s.sixes) },
      fours: { label: 'Most 4s', group: 'Batting', data: rankBy(s => s.fours) },
      fifties: { label: 'Most 50s', group: 'Batting', data: rankBy(s => s.fifties) },
      thirties: { label: 'Most 30+', group: 'Batting', data: rankBy(s => s.thirties) },
      mostFoursInn: { label: 'Most 4s in Innings', group: 'Batting', data: rankBy(s => s.mostFoursInn) },
      mostSixesInn: { label: 'Most 6s in Innings', group: 'Batting', data: rankBy(s => s.mostSixesInn) },
      avg: { label: 'Best Average', group: 'Batting', data: rankBy(s => (s.inn - s.no) > 0 ? s.runs / (s.inn - s.no) : 0, false, s => s.inn >= 3), format: v => v.toFixed(2) },
      sr: { label: 'Best Strike Rate', group: 'Batting', data: rankBy(s => s.balls > 0 ? (s.runs / s.balls) * 100 : 0, false, s => s.balls >= 30), format: v => v.toFixed(2) },
      ducks: { label: 'Most Ducks', group: 'Batting', data: rankBy(s => s.ducks) },
      balls: { label: 'Most Balls Faced', group: 'Batting', data: rankBy(s => s.balls) },
      wkts: { label: 'Most Wickets', group: 'Bowling', data: rankBy(s => s.wkts) },
      maidens: { label: 'Most Maidens', group: 'Bowling', data: rankBy(s => s.maidens) },
      hattricks: { label: 'Most Hat-tricks', group: 'Bowling', data: rankBy(s => s.hattricks) },
      bestBowl: { label: 'Best Bowling Figures', group: 'Bowling', data: rankBy(s => s.bestWkts * 1000 - s.bestRuns) },
      bowlAvg: { label: 'Best Bowling Avg', group: 'Bowling', data: rankBy(s => s.wkts > 0 ? s.runsConceded / s.wkts : 999, true, s => s.wkts >= 3), format: v => v.toFixed(2) },
      bowlEcon: { label: 'Best Economy', group: 'Bowling', data: rankBy(s => s.ballsBowled > 0 ? s.runsConceded / (s.ballsBowled / 6) : 999, true, s => s.ballsBowled >= 24), format: v => v.toFixed(2) },
      bowlSR: { label: 'Best Bowling SR', group: 'Bowling', data: rankBy(s => s.wkts > 0 ? s.ballsBowled / s.wkts : 999, true, s => s.wkts >= 3), format: v => v.toFixed(2) },
      runsConceded: { label: 'Most Runs Conceded', group: 'Bowling', data: rankBy(s => s.runsConceded) },
    };

    // Match log
    const log: any[] = [];
    filtered.forEach(m => {
      const myBat = [...(m.innings1?.batting || []), ...(m.innings2?.batting || [])].filter(b => b.playerId === selectedPlayerId);
      const myBowl = [...(m.innings1?.bowling || []), ...(m.innings2?.bowling || [])].filter(b => b.playerId === selectedPlayerId);
      if (myBat.length === 0 && myBowl.length === 0) return;
      const mRuns = myBat.reduce((s, b) => s + b.runs, 0);
      const mBalls = myBat.reduce((s, b) => s + b.balls, 0);
      const mFours = myBat.reduce((s, b) => s + b.fours, 0);
      const mSixes = myBat.reduce((s, b) => s + b.sixes, 0);
      const mOvers = myBowl.reduce((s, b) => s + b.overs, 0);
      const mWkts = myBowl.reduce((s, b) => s + b.wickets, 0);
      const mRC = myBowl.reduce((s, b) => s + b.runsConceded, 0);
      log.push({ date: m.date, title: m.title, runs: mRuns, balls: mBalls, fours: mFours, sixes: mSixes, overs: ballsToOvers(oversToBalls(mOvers)), wkts: mWkts, runsConceded: mRC });
    });

    return { overall: overallStats, perTeam: perTeamArr, matchLog: log, byPosition, rankings };
  }, [selectedPlayerId, matches, filterLeague, filterSeason, teams]);

  const selectedPlayer = players.find(p => p.id === selectedPlayerId);

  const handleBack = () => {
    setSelectedPlayerId(null);
    if (onClearInitial) onClearInitial();
  };

  if (selectedPlayerId && selectedPlayer && overall) {
    const { bat, bowl } = overall;
    return (
      <div className="space-y-6 pb-10">
        <button onClick={handleBack} className="flex items-center text-sm text-primary hover:text-primary/80 font-medium transition-colors">
          <ArrowLeft size={16} className="mr-1" /> Back to Players
        </button>

        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="cricket-gradient p-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 gold-gradient rounded-full flex items-center justify-center text-2xl font-bold text-foreground shadow-lg">
                {selectedPlayer.name.charAt(0)}
              </div>
              <div>
                <h2 className="text-2xl font-bold text-primary-foreground">{selectedPlayer.name}</h2>
                <p className="text-primary-foreground/60 text-sm">Career Statistics</p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted/30 border-b border-border flex flex-wrap gap-3">
            <select className="p-2 text-sm border border-border rounded-lg bg-card text-foreground" value={filterLeague} onChange={e => setFilterLeague(e.target.value)}>
              <option value="all">All Leagues</option>
              {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select className="p-2 text-sm border border-border rounded-lg bg-card text-foreground" value={filterSeason} onChange={e => setFilterSeason(e.target.value)}>
              <option value="all">All Seasons</option>
              {allSeasons.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Batting Stats */}
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="p-4 bg-muted/30 border-b border-border">
            <h3 className="font-bold text-foreground flex items-center"><Activity size={18} className="mr-2 text-primary" /> Batting</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                  <th className="p-3 text-left pl-4">Inn</th><th className="p-3 text-right">NO</th><th className="p-3 text-right">Runs</th>
                  <th className="p-3 text-right">Balls</th><th className="p-3 text-right">HS</th><th className="p-3 text-right">Avg</th>
                  <th className="p-3 text-right">SR</th><th className="p-3 text-right">4s</th><th className="p-3 text-right">6s</th>
                  <th className="p-3 text-right">50s</th><th className="p-3 text-right">30+</th><th className="p-3 text-right pr-4">Ducks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-3 pl-4 font-medium">{bat.inn}</td>
                  <td className="p-3 text-right">{bat.no}</td>
                  <td className="p-3 text-right font-bold">{bat.runs}</td>
                  <td className="p-3 text-right">{bat.balls}</td>
                  <td className="p-3 text-right font-semibold">{bat.highest}</td>
                  <td className="p-3 text-right">{getBatAvg(bat.runs, bat.inn, bat.no)}</td>
                  <td className="p-3 text-right">{getBatSR(bat.runs, bat.balls)}</td>
                  <td className="p-3 text-right">{bat.fours}</td>
                  <td className="p-3 text-right">{bat.sixes}</td>
                  <td className="p-3 text-right">{bat.fifties}</td>
                  <td className="p-3 text-right">{bat.thirties}</td>
                  <td className="p-3 text-right pr-4">{bat.ducks}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bowling Stats */}
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="p-4 bg-muted/30 border-b border-border">
            <h3 className="font-bold text-foreground flex items-center"><Target size={18} className="mr-2 text-destructive" /> Bowling</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                  <th className="p-3 text-left pl-4">Inn</th><th className="p-3 text-right">O</th><th className="p-3 text-right">M</th>
                  <th className="p-3 text-right">R</th><th className="p-3 text-right">W</th><th className="p-3 text-right">Avg</th>
                  <th className="p-3 text-right">Econ</th><th className="p-3 text-right">SR</th><th className="p-3 text-right">Best</th>
                  <th className="p-3 text-right pr-4">HT</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-3 pl-4 font-medium">{bowl.inn}</td>
                  <td className="p-3 text-right">{ballsToOvers(bowl.ballsBowled)}</td>
                  <td className="p-3 text-right">{bowl.maidens}</td>
                  <td className="p-3 text-right">{bowl.runs}</td>
                  <td className="p-3 text-right font-bold">{bowl.wkts}</td>
                  <td className="p-3 text-right">{getBowlAvg(bowl.runs, bowl.wkts)}</td>
                  <td className="p-3 text-right">{getBowlEcon(bowl.runs, bowl.ballsBowled)}</td>
                  <td className="p-3 text-right">{getBowlSR(bowl.ballsBowled, bowl.wkts)}</td>
                  <td className="p-3 text-right font-semibold">{bowl.bestWkts}/{bowl.bestRuns}</td>
                  <td className="p-3 text-right pr-4">{bowl.hattricks}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Best Leaderboard Rankings — top 3 best + view all */}
        {rankings && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-4 bg-muted/30 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-foreground flex items-center"><Trophy size={18} className="mr-2 text-accent" /> Best Rankings</h3>
              <button onClick={() => setAllRankingsOpen(true)}
                className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1">
                View all <ChevronRight size={14} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
              {Object.entries(rankings)
                .filter(([_, r]) => r.data.rank !== null)
                .sort((a, b) => (a[1].data.rank || 9999) - (b[1].data.rank || 9999))
                .slice(0, 3)
                .map(([key, r]) => (
                  <div key={key} className="bg-gradient-to-br from-primary/10 to-accent/10 rounded-xl p-4 border border-primary/20">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">{r.label}</p>
                    <p className="text-2xl font-extrabold text-foreground mt-1">#{r.data.rank} <span className="text-sm text-muted-foreground font-medium">/ {r.data.total}</span></p>
                    <p className="text-xs text-muted-foreground mt-1">{r.format ? r.format(r.data.value) : r.data.value}</p>
                  </div>
                ))}
              {Object.values(rankings).every(r => r.data.rank === null) && (
                <p className="col-span-full text-sm text-muted-foreground text-center py-4">No ranking data yet.</p>
              )}
            </div>
          </div>
        )}

        {/* All Rankings Drawer (slide-in) */}
        {allRankingsOpen && (
          <div className="fixed inset-0 z-50 bg-foreground/50 backdrop-blur-sm flex justify-end" onClick={() => setAllRankingsOpen(false)}>
            <div className="bg-card w-full sm:max-w-md h-full overflow-y-auto border-l border-border animate-in slide-in-from-right duration-300" onClick={e => e.stopPropagation()}>
              <div className="cricket-gradient p-4 flex items-center justify-between sticky top-0 z-10">
                <h3 className="text-lg font-bold text-primary-foreground flex items-center gap-2"><Trophy size={18} className="text-accent" /> All Rankings</h3>
                <button onClick={() => setAllRankingsOpen(false)} className="p-1.5 hover:bg-primary-foreground/10 rounded-lg"><X size={18} className="text-primary-foreground" /></button>
              </div>
              <div className="p-4 space-y-4">
                {(['Batting', 'Bowling'] as const).map(group => (
                  <div key={group}>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">{group}</p>
                    <div className="space-y-2">
                      {Object.entries(rankings).filter(([_, r]) => r.group === group).map(([key, r]) => (
                        <div key={key} className="flex items-center justify-between p-3 bg-muted/30 rounded-xl border border-border">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{r.label}</p>
                            <p className="text-xs text-muted-foreground">Value: {r.format ? r.format(r.data.value) : r.data.value}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-foreground">#{r.data.rank ?? '—'}</p>
                            <p className="text-[10px] text-muted-foreground">of {r.data.total}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Stats by Batting Position */}
        {byPosition && byPosition.length > 0 && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-4 bg-muted/30 border-b border-border">
              <h3 className="font-bold text-foreground flex items-center"><Activity size={18} className="mr-2 text-primary" /> Runs by Batting Position</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[500px]">
                <thead>
                  <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                    <th className="p-3 text-left pl-4">Position</th>
                    <th className="p-3 text-right">Inn</th>
                    <th className="p-3 text-right">Runs</th>
                    <th className="p-3 text-right">Balls</th>
                    <th className="p-3 text-right">HS</th>
                    <th className="p-3 text-right pr-4">Avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {byPosition.map(p => (
                    <tr key={p.position} className="hover:bg-muted/30">
                      <td className="p-3 pl-4 font-bold text-foreground">#{p.position}</td>
                      <td className="p-3 text-right">{p.inn}</td>
                      <td className="p-3 text-right font-bold">{p.runs}</td>
                      <td className="p-3 text-right">{p.balls}</td>
                      <td className="p-3 text-right">{p.highest}</td>
                      <td className="p-3 text-right pr-4">{p.inn > 0 ? (p.runs / p.inn).toFixed(2) : '0.00'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Per-team Stats */}
        {perTeam.length > 0 && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-4 bg-muted/30 border-b border-border">
              <h3 className="font-bold text-foreground flex items-center"><Shield size={18} className="mr-2 text-accent" /> Stats per Team</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                    <th className="p-3 text-left pl-4">Team</th>
                    <th className="p-3 text-right">Inn</th>
                    <th className="p-3 text-right">Runs</th>
                    <th className="p-3 text-right">Avg</th>
                    <th className="p-3 text-right">SR</th>
                    <th className="p-3 text-right">HS</th>
                    <th className="p-3 text-right">Wkts</th>
                    <th className="p-3 text-right">Econ</th>
                    <th className="p-3 text-right pr-4">Best</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {perTeam.map(t => (
                    <tr key={t.teamId} className="hover:bg-muted/30">
                      <td className="p-3 pl-4 font-semibold text-foreground">{t.teamName}</td>
                      <td className="p-3 text-right">{t.bat.inn}</td>
                      <td className="p-3 text-right font-bold">{t.bat.runs}</td>
                      <td className="p-3 text-right">{getBatAvg(t.bat.runs, t.bat.inn, t.bat.no)}</td>
                      <td className="p-3 text-right">{getBatSR(t.bat.runs, t.bat.balls)}</td>
                      <td className="p-3 text-right">{t.bat.highest}</td>
                      <td className="p-3 text-right font-bold">{t.bowl.wkts}</td>
                      <td className="p-3 text-right">{getBowlEcon(t.bowl.runs, t.bowl.ballsBowled)}</td>
                      <td className="p-3 text-right pr-4 font-semibold">{t.bowl.bestWkts}/{t.bowl.bestRuns}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Match Log — latest 5 by default */}
        {matchLog.length > 0 && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-4 bg-muted/30 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-foreground flex items-center"><Trophy size={18} className="mr-2 text-accent" /> Match Log</h3>
              <span className="text-xs text-muted-foreground">{showAllMatches ? `${matchLog.length} matches` : `Latest ${Math.min(5, matchLog.length)} of ${matchLog.length}`}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                    <th className="p-3 text-left pl-4">Match</th><th className="p-3 text-left">Date</th>
                    <th className="p-3 text-right">R</th><th className="p-3 text-right">B</th>
                    <th className="p-3 text-right">4s</th><th className="p-3 text-right">6s</th>
                    <th className="p-3 text-right">O</th><th className="p-3 text-right">W</th>
                    <th className="p-3 text-right pr-4">RC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(showAllMatches ? matchLog : matchLog.slice(0, 5)).map((ml, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 pl-4 font-medium text-foreground">{ml.title}</td>
                      <td className="p-3 text-muted-foreground">{ml.date}</td>
                      <td className="p-3 text-right font-bold">{ml.runs}</td>
                      <td className="p-3 text-right">{ml.balls}</td>
                      <td className="p-3 text-right">{ml.fours}</td>
                      <td className="p-3 text-right">{ml.sixes}</td>
                      <td className="p-3 text-right">{ml.overs}</td>
                      <td className="p-3 text-right font-bold">{ml.wkts}</td>
                      <td className="p-3 text-right pr-4">{ml.runsConceded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {matchLog.length > 5 && (
              <button onClick={() => setShowAllMatches(!showAllMatches)}
                className="w-full p-3 text-sm font-semibold text-primary border-t border-border hover:bg-muted/40 transition-colors flex items-center justify-center gap-1">
                {showAllMatches ? 'Show latest 5' : `Show all ${matchLog.length} matches`} <ChevronDown size={16} className={showAllMatches ? 'rotate-180 transition-transform' : 'transition-transform'} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <h2 className="text-2xl font-bold text-foreground">Player Profiles</h2>
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          className="w-full pl-10 pr-4 py-3 border border-border rounded-xl bg-card text-foreground text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all"
          placeholder="Search players..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredPlayers.map(p => (
          <button key={p.id} onClick={() => setSelectedPlayerId(p.id)}
            className="bg-card border border-border rounded-xl p-4 text-left hover:border-primary/50 hover:shadow-md transition-all group">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                {p.name.charAt(0)}
              </div>
              <span className="font-semibold text-foreground">{p.name}</span>
            </div>
          </button>
        ))}
        {filteredPlayers.length === 0 && <p className="text-muted-foreground col-span-full text-center py-8">No players found.</p>}
      </div>
    </div>
  );
};

// --- LEADERBOARDS VIEW ---
interface LeaderboardsViewProps {
  matches: Match[];
  players: Player[];
  leagues: League[];
  teams: Team[];
  onSelectPlayer?: (playerId: string) => void;
}

type LB_Tab = 'batting' | 'bowling' | 'teams';

const LB_TOP_N = 10;

interface TeamStat {
  teamId: string; name: string;
  matches: number; wins: number; losses: number; ties: number;
  runsScored: number; runsConceded: number; wicketsTaken: number;
  fours: number; sixes: number; extras: number;
  highestTotal: number; lowestTotal: number;
  inningsPlayed: number; totalScore: number;
  bestStreak: number; currentStreak: number;
  biggestWinRuns: number; biggestWinWkts: number;
  mvps: number; winPct: number; avgScore: number;
}

interface BatStat {
  playerId: string; name: string;
  inn: number; no: number; runs: number; balls: number; fours: number; sixes: number;
  fifties: number; thirties: number; ducks: number; highest: number;
  mostFoursInn: number; mostSixesInn: number; mostBallsInn: number;
  notOuts: number; matches: number; firstInnHigh: number; secondInnHigh: number;
  highestSrInMatch30Plus: number; mostRunsInOver: number; mostRunsInMatch: number;
  fastestTo300?: number; fastestTo500?: number; fastestTo1000?: number;
  avgNum: number; srNum: number; boundaries: number; pctRunsInBoundaries: number;
  thirtyPlus: number; fiftyPlus: number;
}

interface BowlStat {
  playerId: string; name: string;
  inn: number; ballsBowled: number; runs: number; wkts: number; maidens: number; hattricks: number;
  bestWkts: number; bestRuns: number; highestRunsConceded: number;
  threeW: number; fourW: number; fiveW: number;
  matches: number; lowestRunsConceded: number;
  bestWktsInMatch: number;
  fastestTo30W?: number; fastestTo50W?: number; fastestTo100W?: number;
  econNum: number; avgNum: number; srNum: number; bestFiguresNum: number; worstFiguresNum: number;
}

interface CategoryDef<T> {
  key: string;
  label: string;
  group?: string;
  sort: (a: T, b: T) => number;
  cell?: (s: T) => string | number;
  cellLabel?: string;
}

const LeaderboardsView: React.FC<LeaderboardsViewProps> = ({ matches, players, leagues, teams, onSelectPlayer }) => {
  const [tab, setTab] = useState<LB_Tab>('batting');
  const [filterLeague, setFilterLeague] = useState('all');
  const [filterSeason, setFilterSeason] = useState('all');
  const [batCatKey, setBatCatKey] = useState('runs');
  const [bowlCatKey, setBowlCatKey] = useState('wkts');
  const [showAllBat, setShowAllBat] = useState(false);
  const [showAllBowl, setShowAllBowl] = useState(false);
  const [teamCatKey, setTeamCatKey] = useState('wins');
  const [showAllTeams, setShowAllTeams] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [posLeaderOpen, setPosLeaderOpen] = useState(false);
  const [posSelected, setPosSelected] = useState(1);

  const allSeasons = useMemo(() => {
    const s = new Set<string>();
    matches.forEach(m => s.add(m.season));
    return Array.from(s).sort();
  }, [matches]);

  const filteredMatches = useMemo(() =>
    matches.filter(m => {
      if (filterLeague !== 'all' && m.leagueId !== filterLeague) return false;
      if (filterSeason !== 'all' && m.season !== filterSeason) return false;
      return true;
    }), [matches, filterLeague, filterSeason]);

  const sortedFilteredMatches = useMemo(() =>
    [...filteredMatches].sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [filteredMatches]);

  const { batArr, bowlArr } = useMemo(() => {
    const batMap: Record<string, BatStat> = {};
    const bowlMap: Record<string, BowlStat> = {};
    const matchSetBat: Record<string, Set<string>> = {};
    const matchSetBowl: Record<string, Set<string>> = {};
    const matchRunsByPlayer: Record<string, Record<string, number>> = {}; // matchId -> playerId -> runs
    const matchWktsByPlayer: Record<string, Record<string, number>> = {};

    const ensureBat = (pid: string): BatStat => {
      if (!batMap[pid]) batMap[pid] = {
        playerId: pid, name: players.find(p => p.id === pid)?.name || 'Unknown',
        inn: 0, no: 0, runs: 0, balls: 0, fours: 0, sixes: 0, fifties: 0, thirties: 0, ducks: 0, highest: 0,
        mostFoursInn: 0, mostSixesInn: 0, mostBallsInn: 0, notOuts: 0, matches: 0,
        firstInnHigh: 0, secondInnHigh: 0, highestSrInMatch30Plus: 0, mostRunsInOver: 0, mostRunsInMatch: 0,
        avgNum: 0, srNum: 0, boundaries: 0, pctRunsInBoundaries: 0, thirtyPlus: 0, fiftyPlus: 0,
      };
      return batMap[pid];
    };
    const ensureBowl = (pid: string): BowlStat => {
      if (!bowlMap[pid]) bowlMap[pid] = {
        playerId: pid, name: players.find(p => p.id === pid)?.name || 'Unknown',
        inn: 0, ballsBowled: 0, runs: 0, wkts: 0, maidens: 0, hattricks: 0,
        bestWkts: 0, bestRuns: 0, highestRunsConceded: 0, threeW: 0, fourW: 0, fiveW: 0,
        matches: 0, lowestRunsConceded: Infinity, bestWktsInMatch: 0,
        econNum: 0, avgNum: 0, srNum: 0, bestFiguresNum: 0, worstFiguresNum: 0,
      };
      return bowlMap[pid];
    };

    filteredMatches.forEach(m => {
      [1, 2].forEach(innNum => {
        const inn = innNum === 1 ? m.innings1 : m.innings2;
        (inn?.batting || []).forEach(b => {
          if (!b.playerId) return;
          const s = ensureBat(b.playerId);
          s.inn += 1; s.runs += b.runs; s.balls += b.balls; s.fours += b.fours; s.sixes += b.sixes;
          if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt') { s.no += 1; s.notOuts += 1; }
          if (b.runs >= 50) { s.fifties += 1; s.fiftyPlus += 1; }
          if (b.runs >= 30) s.thirtyPlus += 1;
          if (b.runs >= 30 && b.runs < 50) s.thirties += 1;
          if (b.runs === 0 && b.dismissal !== 'Not Out' && b.dismissal !== 'Retired Hurt' && b.dismissal !== '') s.ducks += 1;
          if (b.runs > s.highest) s.highest = b.runs;
          if (b.fours > s.mostFoursInn) s.mostFoursInn = b.fours;
          if (b.sixes > s.mostSixesInn) s.mostSixesInn = b.sixes;
          if (b.balls > s.mostBallsInn) s.mostBallsInn = b.balls;
          if (innNum === 1 && b.runs > s.firstInnHigh) s.firstInnHigh = b.runs;
          if (innNum === 2 && b.runs > s.secondInnHigh) s.secondInnHigh = b.runs;
          if (b.runs >= 30 && b.balls > 0) {
            const sr = (b.runs / b.balls) * 100;
            if (sr > s.highestSrInMatch30Plus) s.highestSrInMatch30Plus = sr;
          }
          // track matches participated
          if (!matchSetBat[b.playerId]) matchSetBat[b.playerId] = new Set();
          matchSetBat[b.playerId].add(m.id);
          // aggregate runs in this match
          if (!matchRunsByPlayer[m.id]) matchRunsByPlayer[m.id] = {};
          matchRunsByPlayer[m.id][b.playerId] = (matchRunsByPlayer[m.id][b.playerId] || 0) + b.runs;
        });

        (inn?.bowling || []).forEach(b => {
          if (!b.playerId) return;
          const s = ensureBowl(b.playerId);
          const balls = oversToBalls(b.overs);
          s.inn += 1; s.ballsBowled += balls; s.runs += b.runsConceded; s.wkts += b.wickets;
          s.maidens += b.maidens; s.hattricks += b.hattricks;
          if (b.runsConceded > s.highestRunsConceded) s.highestRunsConceded = b.runsConceded;
          if (b.runsConceded < s.lowestRunsConceded && balls > 0) s.lowestRunsConceded = b.runsConceded;
          if (b.wickets >= 3) s.threeW += 1;
          if (b.wickets >= 4) s.fourW += 1;
          if (b.wickets >= 5) s.fiveW += 1;
          if (b.wickets > s.bestWkts || (b.wickets === s.bestWkts && b.runsConceded < s.bestRuns)) {
            s.bestWkts = b.wickets; s.bestRuns = b.runsConceded;
          }
          if (!matchSetBowl[b.playerId]) matchSetBowl[b.playerId] = new Set();
          matchSetBowl[b.playerId].add(m.id);
          if (!matchWktsByPlayer[m.id]) matchWktsByPlayer[m.id] = {};
          matchWktsByPlayer[m.id][b.playerId] = (matchWktsByPlayer[m.id][b.playerId] || 0) + b.wickets;
        });
      });
    });

    // mostRunsInMatch and bestWktsInMatch
    Object.entries(matchRunsByPlayer).forEach(([_mid, byP]) => {
      Object.entries(byP).forEach(([pid, runs]) => {
        const s = batMap[pid]; if (!s) return;
        if (runs > s.mostRunsInMatch) s.mostRunsInMatch = runs;
      });
    });
    Object.entries(matchWktsByPlayer).forEach(([_mid, byP]) => {
      Object.entries(byP).forEach(([pid, wk]) => {
        const s = bowlMap[pid]; if (!s) return;
        if (wk > s.bestWktsInMatch) s.bestWktsInMatch = wk;
      });
    });

    Object.entries(matchSetBat).forEach(([pid, set]) => { if (batMap[pid]) batMap[pid].matches = set.size; });
    Object.entries(matchSetBowl).forEach(([pid, set]) => { if (bowlMap[pid]) bowlMap[pid].matches = set.size; });

    // Fastest to N runs / wickets
    const innCount: Record<string, { runs: number; inn: number; r300: boolean; r500: boolean; r1000: boolean }> = {};
    const wktCount: Record<string, { wkts: number; inn: number; r30: boolean; r50: boolean; r100: boolean }> = {};
    sortedFilteredMatches.forEach(m => {
      [...(m.innings1?.batting || []), ...(m.innings2?.batting || [])].forEach(b => {
        if (!b.playerId) return;
        if (!innCount[b.playerId]) innCount[b.playerId] = { runs: 0, inn: 0, r300: false, r500: false, r1000: false };
        const c = innCount[b.playerId];
        c.runs += b.runs; c.inn += 1;
        if (!c.r300 && c.runs >= 300) { ensureBat(b.playerId).fastestTo300 = c.inn; c.r300 = true; }
        if (!c.r500 && c.runs >= 500) { ensureBat(b.playerId).fastestTo500 = c.inn; c.r500 = true; }
        if (!c.r1000 && c.runs >= 1000) { ensureBat(b.playerId).fastestTo1000 = c.inn; c.r1000 = true; }
      });
      [...(m.innings1?.bowling || []), ...(m.innings2?.bowling || [])].forEach(b => {
        if (!b.playerId) return;
        if (!wktCount[b.playerId]) wktCount[b.playerId] = { wkts: 0, inn: 0, r30: false, r50: false, r100: false };
        const c = wktCount[b.playerId];
        c.wkts += b.wickets; c.inn += 1;
        if (!c.r30 && c.wkts >= 30) { ensureBowl(b.playerId).fastestTo30W = c.inn; c.r30 = true; }
        if (!c.r50 && c.wkts >= 50) { ensureBowl(b.playerId).fastestTo50W = c.inn; c.r50 = true; }
        if (!c.r100 && c.wkts >= 100) { ensureBowl(b.playerId).fastestTo100W = c.inn; c.r100 = true; }
      });
    });

    // Derived numerics
    const batArr = Object.values(batMap).filter(s => s.inn > 0).map(s => {
      s.avgNum = s.inn - s.no > 0 ? s.runs / (s.inn - s.no) : 0;
      s.srNum = s.balls > 0 ? (s.runs / s.balls) * 100 : 0;
      s.boundaries = s.fours + s.sixes;
      s.pctRunsInBoundaries = s.runs > 0 ? ((s.fours * 4 + s.sixes * 6) / s.runs) * 100 : 0;
      return s;
    });
    const bowlArr = Object.values(bowlMap).filter(s => s.ballsBowled > 0).map(s => {
      s.econNum = s.ballsBowled > 0 ? s.runs / (s.ballsBowled / 6) : 999;
      s.avgNum = s.wkts > 0 ? s.runs / s.wkts : 999;
      s.srNum = s.wkts > 0 ? s.ballsBowled / s.wkts : 999;
      s.bestFiguresNum = s.bestWkts * 1000 - s.bestRuns;
      s.worstFiguresNum = s.highestRunsConceded;
      if (s.lowestRunsConceded === Infinity) s.lowestRunsConceded = 0;
      return s;
    });

    return { batArr, bowlArr };
  }, [filteredMatches, sortedFilteredMatches, players]);

  // Position leaders (1..11)
  const positionLeaders = useMemo(() => {
    const byPos: Record<number, Record<string, number>> = {};
    for (let i = 1; i <= 11; i++) byPos[i] = {};
    filteredMatches.forEach(m => {
      [(m.innings1?.batting || []), (m.innings2?.batting || [])].forEach(arr => {
        arr.forEach((b, idx) => {
          const pos = idx + 1;
          if (pos < 1 || pos > 11 || !b.playerId) return;
          byPos[pos][b.playerId] = (byPos[pos][b.playerId] || 0) + b.runs;
        });
      });
    });
    return byPos;
  }, [filteredMatches]);

  // ============ TEAM STATS ============
  const teamArr = useMemo(() => {
    const stats: Record<string, TeamStat> = {};
    const ensure = (tid: string): TeamStat => {
      if (!stats[tid]) stats[tid] = {
        teamId: tid, name: teams.find(t => t.id === tid)?.name || 'Unknown',
        matches: 0, wins: 0, losses: 0, ties: 0,
        runsScored: 0, runsConceded: 0, wicketsTaken: 0, fours: 0, sixes: 0, extras: 0,
        highestTotal: 0, lowestTotal: Infinity,
        inningsPlayed: 0, totalScore: 0,
        bestStreak: 0, currentStreak: 0,
        biggestWinRuns: 0, biggestWinWkts: 0, mvps: 0,
        winPct: 0, avgScore: 0,
      };
      return stats[tid];
    };

    filteredMatches.forEach(m => {
      const blank: Innings = { batting: [], bowling: [], extras: 0, battingTeamId: '' };
      const inn1 = m.innings1 || blank;
      const inn2 = m.innings2 || blank;
      const t1 = inn1.battingTeamId || m.team1Id || '';
      const t2 = inn2.battingTeamId || m.team2Id || '';
      if (!t1 && !t2) return;
      const s1 = ensure(t1); const s2 = ensure(t2);
      s1.matches += 1; s2.matches += 1;

      const result = getMatchResult(m);
      if (result?.isTie) { s1.ties += 1; s2.ties += 1; }
      else if (result) {
        if (result.winnerTeamId === t1) { s1.wins += 1; s2.losses += 1; }
        else if (result.winnerTeamId === t2) { s2.wins += 1; s1.losses += 1; }
        const winnerStat = ensure(result.winnerTeamId);
        if (result.marginRuns > 0) winnerStat.biggestWinRuns = Math.max(winnerStat.biggestWinRuns, result.marginRuns);
        if (result.marginWkts > 0) winnerStat.biggestWinWkts = Math.max(winnerStat.biggestWinWkts, result.marginWkts);
      }

      const aggInnings = (inn: Innings, ownId: string, oppId: string) => {
        const own = ensure(ownId); const opp = ensure(oppId);
        const batting = inn.batting || [];
        if (batting.length > 0) {
          const total = batting.reduce((s, b) => s + (b.runs || 0), 0) + (inn.extras || 0);
          own.inningsPlayed += 1; own.totalScore += total;
          if (total > own.highestTotal) own.highestTotal = total;
          if (total < own.lowestTotal) own.lowestTotal = total;
        }
        batting.forEach(b => {
          own.runsScored += b.runs || 0; own.fours += b.fours || 0; own.sixes += b.sixes || 0;
        });
        own.extras += inn.extras || 0;
        (inn.bowling || []).forEach(b => {
          opp.wicketsTaken += b.wickets || 0;
          opp.runsConceded += b.runsConceded || 0;
        });
      };
      aggInnings(inn1, t1, t2);
      aggInnings(inn2, t2, t1);

      // Attribute the MVP to the team the player turned out for in this match
      const playerTeam: Record<string, string> = {};
      ([[inn1, t1, t2], [inn2, t2, t1]] as [Innings, string, string][]).forEach(([inn, batTeam, bowlTeam]) => {
        (inn.batting || []).forEach(b => { if (b.playerId) playerTeam[b.playerId] = batTeam; });
        (inn.bowling || []).forEach(b => { if (b.playerId && !playerTeam[b.playerId]) playerTeam[b.playerId] = bowlTeam; });
      });
      const mvpTeam = m.mvpPlayerId ? playerTeam[m.mvpPlayerId] : '';
      if (mvpTeam) ensure(mvpTeam).mvps += 1;
    });

    // Win streaks (matches ordered by date)
    sortedFilteredMatches.forEach(m => {
      const result = getMatchResult(m);
      if (!result) return;
      if (result.isTie) {
        if (result.team1Id) ensure(result.team1Id).currentStreak = 0;
        if (result.team2Id) ensure(result.team2Id).currentStreak = 0;
        return;
      }
      const w = ensure(result.winnerTeamId);
      w.currentStreak += 1;
      if (w.currentStreak > w.bestStreak) w.bestStreak = w.currentStreak;
      ensure(result.loserTeamId).currentStreak = 0;
    });

    return Object.values(stats)
      .map(s => {
        s.winPct = s.matches > 0 ? (s.wins / s.matches) * 100 : 0;
        s.avgScore = s.inningsPlayed > 0 ? s.totalScore / s.inningsPlayed : 0;
        if (s.lowestTotal === Infinity) s.lowestTotal = 0;
        return s;
      })
      .filter(s => s.matches > 0);
  }, [filteredMatches, sortedFilteredMatches, teams]);

  // ============ CATEGORY DEFINITIONS ============
  const batCategories: CategoryDef<BatStat>[] = [
    // Aggregate
    { key: 'runs', label: 'Most Runs', group: 'Aggregate', sort: (a, b) => b.runs - a.runs },
    { key: 'matches', label: 'Most Matches', group: 'Aggregate', sort: (a, b) => b.matches - a.matches, cell: s => s.matches, cellLabel: 'Matches' },
    { key: 'mostInnings', label: 'Most Innings', group: 'Aggregate', sort: (a, b) => b.inn - a.inn, cell: s => s.inn, cellLabel: 'Inn' },
    { key: 'balls', label: 'Most Balls Faced', group: 'Aggregate', sort: (a, b) => b.balls - a.balls },
    { key: 'fours', label: 'Most 4s (career)', group: 'Aggregate', sort: (a, b) => b.fours - a.fours },
    { key: 'sixes', label: 'Most 6s (career)', group: 'Aggregate', sort: (a, b) => b.sixes - a.sixes },
    { key: 'mostBoundaries', label: 'Most Boundaries (4s+6s)', group: 'Aggregate', sort: (a, b) => b.boundaries - a.boundaries, cell: s => s.boundaries, cellLabel: 'Bdry' },
    { key: 'mostNotOuts', label: 'Most Not Outs', group: 'Aggregate', sort: (a, b) => b.notOuts - a.notOuts, cell: s => s.notOuts, cellLabel: 'NO' },
    // Single-innings records
    { key: 'highest', label: 'Highest Score', group: 'Single Innings', sort: (a, b) => b.highest - a.highest, cell: s => s.highest, cellLabel: 'HS' },
    { key: 'most4sInn', label: 'Most 4s in an Innings', group: 'Single Innings', sort: (a, b) => b.mostFoursInn - a.mostFoursInn, cell: s => s.mostFoursInn, cellLabel: '4s/Inn' },
    { key: 'most6sInn', label: 'Most 6s in an Innings', group: 'Single Innings', sort: (a, b) => b.mostSixesInn - a.mostSixesInn, cell: s => s.mostSixesInn, cellLabel: '6s/Inn' },
    { key: 'mostBallsInInn', label: 'Most Balls in an Innings', group: 'Single Innings', sort: (a, b) => b.mostBallsInn - a.mostBallsInn, cell: s => s.mostBallsInn, cellLabel: 'B/Inn' },
    { key: 'highestSrInMatch30Plus', label: 'Highest SR in Inn (30+ runs)', group: 'Single Innings', sort: (a, b) => b.highestSrInMatch30Plus - a.highestSrInMatch30Plus, cell: s => s.highestSrInMatch30Plus.toFixed(2), cellLabel: 'SR' },
    { key: 'highestRunsPerMatch', label: 'Most Runs in a Match', group: 'Single Innings', sort: (a, b) => b.mostRunsInMatch - a.mostRunsInMatch, cell: s => s.mostRunsInMatch, cellLabel: 'Runs' },
    { key: 'highestFirstInn', label: 'Highest 1st-Innings Score', group: 'Single Innings', sort: (a, b) => b.firstInnHigh - a.firstInnHigh, cell: s => s.firstInnHigh, cellLabel: 'HS' },
    { key: 'highestSecondInn', label: 'Highest 2nd-Innings Score', group: 'Single Innings', sort: (a, b) => b.secondInnHigh - a.secondInnHigh, cell: s => s.secondInnHigh, cellLabel: 'HS' },
    // Score milestones
    { key: 'fifties', label: 'Most 50s', group: 'Milestones', sort: (a, b) => b.fifties - a.fifties, cell: s => s.fifties, cellLabel: '50s' },
    { key: 'thirties', label: 'Most 30+ scores (30-49)', group: 'Milestones', sort: (a, b) => b.thirties - a.thirties, cell: s => s.thirties, cellLabel: '30s' },
    { key: 'mostFiftyPlus', label: 'Most 50+ Innings', group: 'Milestones', sort: (a, b) => b.fiftyPlus - a.fiftyPlus, cell: s => s.fiftyPlus, cellLabel: '50+' },
    { key: 'mostThirtyPlus', label: 'Most 30+ Innings (incl 50+)', group: 'Milestones', sort: (a, b) => b.thirtyPlus - a.thirtyPlus, cell: s => s.thirtyPlus, cellLabel: '30+' },
    { key: 'ducks', label: 'Most Ducks', group: 'Milestones', sort: (a, b) => b.ducks - a.ducks, cell: s => s.ducks, cellLabel: 'Ducks' },
    // Rates
    { key: 'avg', label: 'Best Average', group: 'Rates', sort: (a, b) => b.avgNum - a.avgNum, cell: s => s.avgNum.toFixed(2), cellLabel: 'Avg' },
    { key: 'sr', label: 'Best Strike Rate', group: 'Rates', sort: (a, b) => b.srNum - a.srNum, cell: s => s.srNum.toFixed(2), cellLabel: 'SR' },
    { key: 'lowestAvg', label: 'Lowest Average', group: 'Rates', sort: (a, b) => a.avgNum - b.avgNum, cell: s => s.avgNum.toFixed(2), cellLabel: 'Avg' },
    { key: 'lowestSr', label: 'Lowest Strike Rate', group: 'Rates', sort: (a, b) => a.srNum - b.srNum, cell: s => s.srNum.toFixed(2), cellLabel: 'SR' },
    { key: 'pctRunsInBoundaries', label: '% Runs in Boundaries', group: 'Rates', sort: (a, b) => b.pctRunsInBoundaries - a.pctRunsInBoundaries, cell: s => s.pctRunsInBoundaries.toFixed(1) + '%', cellLabel: '%' },
    // Speed-to milestones
    { key: 'fastestTo300', label: 'Fastest to 300 Runs', group: 'Speed Records', sort: (a, b) => (a.fastestTo300 ?? 9999) - (b.fastestTo300 ?? 9999), cell: s => s.fastestTo300 !== undefined ? `${s.fastestTo300} inn` : '—', cellLabel: 'Inn' },
    { key: 'fastestTo500', label: 'Fastest to 500 Runs', group: 'Speed Records', sort: (a, b) => (a.fastestTo500 ?? 9999) - (b.fastestTo500 ?? 9999), cell: s => s.fastestTo500 !== undefined ? `${s.fastestTo500} inn` : '—', cellLabel: 'Inn' },
    { key: 'fastestTo1000', label: 'Fastest to 1000 Runs', group: 'Speed Records', sort: (a, b) => (a.fastestTo1000 ?? 9999) - (b.fastestTo1000 ?? 9999), cell: s => s.fastestTo1000 !== undefined ? `${s.fastestTo1000} inn` : '—', cellLabel: 'Inn' },
  ];

  const bowlCategories: CategoryDef<BowlStat>[] = [
    // Aggregate
    { key: 'wkts', label: 'Most Wickets', group: 'Aggregate', sort: (a, b) => b.wkts - a.wkts, cell: s => s.wkts, cellLabel: 'Wkts' },
    { key: 'mostMatchesBowled', label: 'Most Matches Bowled', group: 'Aggregate', sort: (a, b) => b.matches - a.matches, cell: s => s.matches, cellLabel: 'Matches' },
    { key: 'mostInn', label: 'Most Innings Bowled', group: 'Aggregate', sort: (a, b) => b.inn - a.inn, cell: s => s.inn, cellLabel: 'Inn' },
    { key: 'mostBallsBowled', label: 'Most Balls Bowled', group: 'Aggregate', sort: (a, b) => b.ballsBowled - a.ballsBowled, cell: s => s.ballsBowled, cellLabel: 'Balls' },
    { key: 'mostOversBowled', label: 'Most Overs Bowled', group: 'Aggregate', sort: (a, b) => b.ballsBowled - a.ballsBowled, cell: s => ballsToOvers(s.ballsBowled), cellLabel: 'O' },
    { key: 'maidens', label: 'Most Maidens', group: 'Aggregate', sort: (a, b) => b.maidens - a.maidens, cell: s => s.maidens, cellLabel: 'M' },
    { key: 'mostMaidenOvers', label: 'Most Maiden Overs (alt)', group: 'Aggregate', sort: (a, b) => b.maidens - a.maidens, cell: s => s.maidens, cellLabel: 'M' },
    { key: 'hattricks', label: 'Most Hat-tricks', group: 'Aggregate', sort: (a, b) => b.hattricks - a.hattricks, cell: s => s.hattricks, cellLabel: 'HT' },
    { key: 'runsConceded', label: 'Most Runs Conceded (career)', group: 'Aggregate', sort: (a, b) => b.runs - a.runs, cell: s => s.runs, cellLabel: 'R' },
    // Single innings records
    { key: 'bestFigures', label: 'Best Bowling Figures', group: 'Single Innings', sort: (a, b) => b.bestFiguresNum - a.bestFiguresNum, cell: s => `${s.bestWkts}/${s.bestRuns}`, cellLabel: 'Best' },
    { key: 'highestRunsInning', label: 'Most Runs Conceded in Inn', group: 'Single Innings', sort: (a, b) => b.highestRunsConceded - a.highestRunsConceded, cell: s => s.highestRunsConceded, cellLabel: 'R' },
    { key: 'lowestRunsConceded', label: 'Most Economical Spell', group: 'Single Innings', sort: (a, b) => a.lowestRunsConceded - b.lowestRunsConceded, cell: s => s.lowestRunsConceded, cellLabel: 'R' },
    { key: 'highestWktsInMatch', label: 'Most Wkts in a Match', group: 'Single Innings', sort: (a, b) => b.bestWktsInMatch - a.bestWktsInMatch, cell: s => s.bestWktsInMatch, cellLabel: 'W' },
    { key: 'most3WktHaul', label: 'Most 3-Wkt Hauls', group: 'Single Innings', sort: (a, b) => b.threeW - a.threeW, cell: s => s.threeW, cellLabel: '3W' },
    { key: 'most4WktHaul', label: 'Most 4-Wkt Hauls', group: 'Single Innings', sort: (a, b) => b.fourW - a.fourW, cell: s => s.fourW, cellLabel: '4W' },
    { key: 'most5WktHaul', label: 'Most 5-Wkt Hauls', group: 'Single Innings', sort: (a, b) => b.fiveW - a.fiveW, cell: s => s.fiveW, cellLabel: '5W' },
    // Rates
    { key: 'econ', label: 'Best Economy', group: 'Rates', sort: (a, b) => a.econNum - b.econNum, cell: s => s.econNum.toFixed(2), cellLabel: 'Econ' },
    { key: 'avg', label: 'Best Average', group: 'Rates', sort: (a, b) => a.avgNum - b.avgNum, cell: s => s.avgNum.toFixed(2), cellLabel: 'Avg' },
    { key: 'sr', label: 'Best Strike Rate', group: 'Rates', sort: (a, b) => a.srNum - b.srNum, cell: s => s.srNum.toFixed(2), cellLabel: 'SR' },
    { key: 'worstEcon', label: 'Worst Economy', group: 'Rates', sort: (a, b) => b.econNum - a.econNum, cell: s => s.econNum.toFixed(2), cellLabel: 'Econ' },
    { key: 'worstAvg', label: 'Worst Average', group: 'Rates', sort: (a, b) => b.avgNum - a.avgNum, cell: s => s.avgNum.toFixed(2), cellLabel: 'Avg' },
    { key: 'worstFigures', label: 'Worst Innings Figures', group: 'Rates', sort: (a, b) => b.worstFiguresNum - a.worstFiguresNum, cell: s => s.highestRunsConceded, cellLabel: 'R' },
    // Speed-to milestones
    { key: 'fastestTo30Wkts', label: 'Fastest to 30 Wickets', group: 'Speed Records', sort: (a, b) => (a.fastestTo30W ?? 9999) - (b.fastestTo30W ?? 9999), cell: s => s.fastestTo30W !== undefined ? `${s.fastestTo30W} inn` : '—', cellLabel: 'Inn' },
    { key: 'fastestTo50Wkts', label: 'Fastest to 50 Wickets', group: 'Speed Records', sort: (a, b) => (a.fastestTo50W ?? 9999) - (b.fastestTo50W ?? 9999), cell: s => s.fastestTo50W !== undefined ? `${s.fastestTo50W} inn` : '—', cellLabel: 'Inn' },
    { key: 'fastestTo100Wkts', label: 'Fastest to 100 Wickets', group: 'Speed Records', sort: (a, b) => (a.fastestTo100W ?? 9999) - (b.fastestTo100W ?? 9999), cell: s => s.fastestTo100W !== undefined ? `${s.fastestTo100W} inn` : '—', cellLabel: 'Inn' },
  ];

  const teamCategories: CategoryDef<TeamStat>[] = [
    { key: 'wins', label: 'Most Matches Won', group: 'Results', sort: (a, b) => b.wins - a.wins, cell: s => s.wins, cellLabel: 'W' },
    { key: 'winPct', label: 'Best Win %', group: 'Results', sort: (a, b) => b.winPct - a.winPct, cell: s => s.winPct.toFixed(1) + '%', cellLabel: 'Win%' },
    { key: 'bestStreak', label: 'Best Win Streak', group: 'Results', sort: (a, b) => b.bestStreak - a.bestStreak, cell: s => s.bestStreak, cellLabel: 'Streak' },
    { key: 'losses', label: 'Most Matches Lost', group: 'Results', sort: (a, b) => b.losses - a.losses, cell: s => s.losses, cellLabel: 'L' },
    { key: 'ties', label: 'Most Matches Tied', group: 'Results', sort: (a, b) => b.ties - a.ties, cell: s => s.ties, cellLabel: 'T' },
    { key: 'matches', label: 'Most Matches Played', group: 'Results', sort: (a, b) => b.matches - a.matches, cell: s => s.matches, cellLabel: 'P' },
    { key: 'highestTotal', label: 'Highest Team Total', group: 'Team Totals', sort: (a, b) => b.highestTotal - a.highestTotal, cell: s => s.highestTotal, cellLabel: 'Score' },
    { key: 'lowestTotal', label: 'Lowest Team Total', group: 'Team Totals', sort: (a, b) => a.lowestTotal - b.lowestTotal, cell: s => s.lowestTotal, cellLabel: 'Score' },
    { key: 'avgScore', label: 'Best Average Score', group: 'Team Totals', sort: (a, b) => b.avgScore - a.avgScore, cell: s => s.avgScore.toFixed(1), cellLabel: 'Avg' },
    { key: 'lowestAvgScore', label: 'Lowest Average Score', group: 'Team Totals', sort: (a, b) => a.avgScore - b.avgScore, cell: s => s.avgScore.toFixed(1), cellLabel: 'Avg' },
    { key: 'runsScored', label: 'Most Runs Scored', group: 'Bat & Ball', sort: (a, b) => b.runsScored - a.runsScored, cell: s => s.runsScored, cellLabel: 'Runs' },
    { key: 'runsConceded', label: 'Most Runs Conceded', group: 'Bat & Ball', sort: (a, b) => b.runsConceded - a.runsConceded, cell: s => s.runsConceded, cellLabel: 'Runs' },
    { key: 'wicketsTaken', label: 'Most Wickets Taken', group: 'Bat & Ball', sort: (a, b) => b.wicketsTaken - a.wicketsTaken, cell: s => s.wicketsTaken, cellLabel: 'Wkts' },
    { key: 'fours', label: 'Most 4s Scored', group: 'Bat & Ball', sort: (a, b) => b.fours - a.fours, cell: s => s.fours, cellLabel: '4s' },
    { key: 'sixes', label: 'Most 6s Scored', group: 'Bat & Ball', sort: (a, b) => b.sixes - a.sixes, cell: s => s.sixes, cellLabel: '6s' },
    { key: 'extras', label: 'Most Extras', group: 'Bat & Ball', sort: (a, b) => b.extras - a.extras, cell: s => s.extras, cellLabel: 'Extras' },
    { key: 'biggestWinRuns', label: 'Biggest Win (Runs)', group: 'Records', sort: (a, b) => b.biggestWinRuns - a.biggestWinRuns, cell: s => s.biggestWinRuns, cellLabel: 'Margin' },
    { key: 'biggestWinWkts', label: 'Biggest Win (Wickets)', group: 'Records', sort: (a, b) => b.biggestWinWkts - a.biggestWinWkts, cell: s => s.biggestWinWkts, cellLabel: 'Margin' },
    { key: 'mvps', label: 'Most Player of the Match', group: 'Records', sort: (a, b) => b.mvps - a.mvps, cell: s => s.mvps, cellLabel: 'MVPs' },
  ];

  const groupedTeams = useMemo(() => {
    const out: Record<string, CategoryDef<TeamStat>[]> = {};
    teamCategories.forEach(c => { const g = c.group || 'Other'; (out[g] = out[g] || []).push(c); });
    return out;
  }, [teamCategories]);

  const batCat = batCategories.find(c => c.key === batCatKey) || batCategories[0];
  const bowlCat = bowlCategories.find(c => c.key === bowlCatKey) || bowlCategories[0];

  const sortedBat = useMemo(() => [...batArr].sort(batCat.sort), [batArr, batCat]);
  const sortedBowl = useMemo(() => [...bowlArr].sort(bowlCat.sort), [bowlArr, bowlCat]);
  const teamCat = teamCategories.find(c => c.key === teamCatKey) || teamCategories[0];
  const sortedTeams = useMemo(() => [...teamArr].sort(teamCat.sort), [teamArr, teamCat]);
  const visibleTeams = showAllTeams ? sortedTeams : sortedTeams.slice(0, LB_TOP_N);

  const visibleBat = showAllBat ? sortedBat : sortedBat.slice(0, LB_TOP_N);
  const visibleBowl = showAllBowl ? sortedBowl : sortedBowl.slice(0, LB_TOP_N);

  const handlePlayerClick = (playerId: string) => onSelectPlayer?.(playerId);
  const chipClass = (active: boolean) => `px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${active ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`;

  // Quick-access chips (top of each tab) — most-used categories
  const batQuick = ['runs', 'highest', 'avg', 'sr', 'fours', 'sixes', 'fifties'];
  const bowlQuick = ['wkts', 'econ', 'avg', 'sr', 'bestFigures', 'maidens', 'hattricks'];
  const teamQuick = ['wins', 'winPct', 'highestTotal', 'runsScored', 'wicketsTaken', 'sixes', 'biggestWinRuns'];

  const groupedBat = useMemo(() => {
    const out: Record<string, CategoryDef<BatStat>[]> = {};
    batCategories.forEach(c => { const g = c.group || 'Other'; (out[g] = out[g] || []).push(c); });
    return out;
  }, [batCategories]);
  const groupedBowl = useMemo(() => {
    const out: Record<string, CategoryDef<BowlStat>[]> = {};
    bowlCategories.forEach(c => { const g = c.group || 'Other'; (out[g] = out[g] || []).push(c); });
    return out;
  }, [bowlCategories]);

  return (
    <div className="space-y-6 pb-10 relative">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Leaderboards</h2>
        <button onClick={() => setMoreOpen(true)} className="px-3 py-2 bg-accent/15 text-foreground rounded-xl text-xs font-semibold flex items-center gap-1 hover:bg-accent/25 border border-accent/30">
          <Sparkles size={14} className="text-accent" /> More Stats
        </button>
      </div>

      <div className="flex bg-muted rounded-xl p-1 max-w-lg">
        <button onClick={() => setTab('batting')} className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${tab === 'batting' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}>
          <Activity size={16} /> Batting
        </button>
        <button onClick={() => setTab('bowling')} className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${tab === 'bowling' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}>
          <Target size={16} /> Bowling
        </button>
        <button onClick={() => setTab('teams')} className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${tab === 'teams' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}>
          <Shield size={16} /> Teams
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterLeague} onChange={e => setFilterLeague(e.target.value)}>
          <option value="all">All Leagues</option>
          {leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select className="p-2.5 text-sm border border-border rounded-xl bg-card text-foreground" value={filterSeason} onChange={e => setFilterSeason(e.target.value)}>
          <option value="all">All Seasons</option>
          {allSeasons.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <MvpLeaderboardCard matches={filteredMatches} players={players} onSelectPlayer={onSelectPlayer} />

      {tab === 'batting' && (
        <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
          <div className="cricket-gradient p-5">
            <h3 className="text-xl font-bold flex items-center text-primary-foreground">
              <Activity className="mr-2 text-accent" size={22} /> {batCat.label}
            </h3>
          </div>
          <div className="p-4 bg-muted/30 border-b border-border flex flex-wrap gap-2">
            {batQuick.map(k => {
              const c = batCategories.find(cc => cc.key === k);
              if (!c) return null;
              return <span key={k} onClick={() => setBatCatKey(k)} className={chipClass(batCatKey === k)}>{c.label}</span>;
            })}
            <button onClick={() => setMoreOpen(true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 text-foreground border border-accent/30 hover:bg-accent/25 transition-all flex items-center gap-1">
              <Sparkles size={12} /> {batCategories.length - batQuick.length}+ more
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[820px]">
              <thead>
                <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                  <th className="p-3 pl-4">#</th><th className="p-3">Player</th><th className="p-3 text-right">Inn</th>
                  <th className="p-3 text-right">Runs</th><th className="p-3 text-right">Balls</th><th className="p-3 text-right">HS</th>
                  <th className="p-3 text-right">Avg</th><th className="p-3 text-right">SR</th>
                  <th className="p-3 text-right">4s</th><th className="p-3 text-right">6s</th>
                  {batCat.cell && <th className="p-3 text-right pr-4">{batCat.cellLabel || 'Stat'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleBat.length === 0 ? (
                  <tr><td colSpan={11} className="p-4 text-center text-muted-foreground">No batting data</td></tr>
                ) : visibleBat.map((b, i) => (
                  <tr key={i} className="hover:bg-primary/5 transition-colors cursor-pointer" onClick={() => handlePlayerClick(b.playerId)}>
                    <td className="p-3 pl-4 font-bold text-muted-foreground">{i + 1}</td>
                    <td className="p-3 font-semibold text-primary hover:underline">{b.name}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.inn}</td>
                    <td className="p-3 text-right font-bold text-foreground">{b.runs}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.balls}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.highest}</td>
                    <td className="p-3 text-right text-muted-foreground">{getBatAvg(b.runs, b.inn, b.no)}</td>
                    <td className="p-3 text-right text-muted-foreground">{getBatSR(b.runs, b.balls)}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.fours}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.sixes}</td>
                    {batCat.cell && <td className="p-3 text-right font-bold text-accent pr-4">{batCat.cell(b)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sortedBat.length > LB_TOP_N && (
            <button onClick={() => setShowAllBat(!showAllBat)} className="w-full p-3 text-sm font-semibold text-primary border-t border-border hover:bg-muted/40 transition-colors flex items-center justify-center gap-1">
              {showAllBat ? 'Show Top 10' : `Show All (${sortedBat.length})`} <ChevronDown size={16} className={showAllBat ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
          )}
        </div>
      )}

      {tab === 'bowling' && (
        <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
          <div className="cricket-gradient p-5">
            <h3 className="text-xl font-bold flex items-center text-primary-foreground">
              <Target className="mr-2 text-accent" size={22} /> {bowlCat.label}
            </h3>
          </div>
          <div className="p-4 bg-muted/30 border-b border-border flex flex-wrap gap-2">
            {bowlQuick.map(k => {
              const c = bowlCategories.find(cc => cc.key === k);
              if (!c) return null;
              return <span key={k} onClick={() => setBowlCatKey(k)} className={chipClass(bowlCatKey === k)}>{c.label}</span>;
            })}
            <button onClick={() => setMoreOpen(true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 text-foreground border border-accent/30 hover:bg-accent/25 transition-all flex items-center gap-1">
              <Sparkles size={12} /> {bowlCategories.length - bowlQuick.length}+ more
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[760px]">
              <thead>
                <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                  <th className="p-3 pl-4">#</th><th className="p-3">Player</th><th className="p-3 text-right">Inn</th>
                  <th className="p-3 text-right">O</th><th className="p-3 text-right">W</th>
                  <th className="p-3 text-right">R</th><th className="p-3 text-right">Avg</th>
                  <th className="p-3 text-right">Econ</th><th className="p-3 text-right">SR</th>
                  <th className="p-3 text-right">HT</th>
                  {bowlCat.cell && <th className="p-3 text-right pr-4">{bowlCat.cellLabel || 'Stat'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleBowl.length === 0 ? (
                  <tr><td colSpan={11} className="p-4 text-center text-muted-foreground">No bowling data</td></tr>
                ) : visibleBowl.map((b, i) => (
                  <tr key={i} className="hover:bg-primary/5 transition-colors cursor-pointer" onClick={() => handlePlayerClick(b.playerId)}>
                    <td className="p-3 pl-4 font-bold text-muted-foreground">{i + 1}</td>
                    <td className="p-3 font-semibold text-primary hover:underline">{b.name}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.inn}</td>
                    <td className="p-3 text-right text-muted-foreground">{ballsToOvers(b.ballsBowled)}</td>
                    <td className="p-3 text-right font-bold text-foreground">{b.wkts}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.runs}</td>
                    <td className="p-3 text-right text-muted-foreground">{getBowlAvg(b.runs, b.wkts)}</td>
                    <td className="p-3 text-right text-muted-foreground">{getBowlEcon(b.runs, b.ballsBowled)}</td>
                    <td className="p-3 text-right text-muted-foreground">{getBowlSR(b.ballsBowled, b.wkts)}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.hattricks}</td>
                    {bowlCat.cell && <td className="p-3 text-right font-bold text-accent pr-4">{bowlCat.cell(b)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sortedBowl.length > LB_TOP_N && (
            <button onClick={() => setShowAllBowl(!showAllBowl)} className="w-full p-3 text-sm font-semibold text-primary border-t border-border hover:bg-muted/40 transition-colors flex items-center justify-center gap-1">
              {showAllBowl ? 'Show Top 10' : `Show All (${sortedBowl.length})`} <ChevronDown size={16} className={showAllBowl ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
          )}
        </div>
      )}

      {tab === 'teams' && (
        <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
          <div className="cricket-gradient p-5">
            <h3 className="text-xl font-bold flex items-center text-primary-foreground">
              <Shield className="mr-2 text-accent" size={22} /> {teamCat.label}
            </h3>
          </div>
          <div className="p-4 bg-muted/30 border-b border-border flex flex-wrap gap-2">
            {teamQuick.map(k => {
              const c = teamCategories.find(cc => cc.key === k);
              if (!c) return null;
              return <span key={k} onClick={() => setTeamCatKey(k)} className={chipClass(teamCatKey === k)}>{c.label}</span>;
            })}
            <button onClick={() => setMoreOpen(true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 text-foreground border border-accent/30 hover:bg-accent/25 transition-all flex items-center gap-1">
              <Sparkles size={12} /> {teamCategories.length - teamQuick.length}+ more
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead>
                <tr className="bg-muted text-muted-foreground uppercase tracking-wider text-xs border-b border-border">
                  <th className="p-3 pl-4">#</th><th className="p-3">Team</th>
                  <th className="p-3 text-right">P</th><th className="p-3 text-right">W</th>
                  <th className="p-3 text-right">L</th><th className="p-3 text-right">T</th>
                  <th className="p-3 text-right">Win%</th>
                  {teamCat.cell && <th className="p-3 text-right pr-4">{teamCat.cellLabel || 'Stat'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleTeams.length === 0 ? (
                  <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">No team data</td></tr>
                ) : visibleTeams.map((t, i) => (
                  <tr key={t.teamId} className="hover:bg-primary/5 transition-colors">
                    <td className="p-3 pl-4 font-bold text-muted-foreground">{i + 1}</td>
                    <td className="p-3 font-semibold text-foreground">
                      <span className="inline-flex items-center gap-2">{i === 0 && <Trophy size={14} className="text-accent" />}{t.name}</span>
                    </td>
                    <td className="p-3 text-right text-muted-foreground">{t.matches}</td>
                    <td className="p-3 text-right font-bold text-foreground">{t.wins}</td>
                    <td className="p-3 text-right text-muted-foreground">{t.losses}</td>
                    <td className="p-3 text-right text-muted-foreground">{t.ties}</td>
                    <td className="p-3 text-right text-muted-foreground">{t.winPct.toFixed(1)}%</td>
                    {teamCat.cell && <td className="p-3 text-right font-bold text-accent pr-4">{teamCat.cell(t)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sortedTeams.length > LB_TOP_N && (
            <button onClick={() => setShowAllTeams(!showAllTeams)} className="w-full p-3 text-sm font-semibold text-primary border-t border-border hover:bg-muted/40 transition-colors flex items-center justify-center gap-1">
              {showAllTeams ? 'Show Top 10' : `Show All (${sortedTeams.length})`} <ChevronDown size={16} className={showAllTeams ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
          )}
        </div>
      )}

      {/* Slide-in Drawer with all stat categories grouped */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-foreground/50 backdrop-blur-sm flex justify-end animate-in fade-in duration-200" onClick={() => setMoreOpen(false)}>
          <div className="bg-card w-full sm:max-w-md h-full overflow-y-auto border-l border-border animate-in slide-in-from-right duration-300" onClick={e => e.stopPropagation()}>
            <div className="cricket-gradient p-4 flex items-center justify-between sticky top-0 z-10">
              <h3 className="text-lg font-bold text-primary-foreground flex items-center gap-2"><Sparkles size={18} className="text-accent" /> All Stats</h3>
              <button onClick={() => setMoreOpen(false)} className="p-1.5 hover:bg-primary-foreground/10 rounded-lg"><X size={18} className="text-primary-foreground" /></button>
            </div>

            <div className="p-4 space-y-5">
              <p className="text-xs text-muted-foreground">Tap a stat to switch the leaderboard view.</p>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-1"><Activity size={12} /> Batting Stats ({batCategories.length})</p>
                {Object.entries(groupedBat).map(([group, cats]) => (
                  <div key={group} className="mb-3">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {cats.map(c => (
                        <button key={c.key} onClick={() => { setTab('batting'); setBatCatKey(c.key); setMoreOpen(false); }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${batCatKey === c.key && tab === 'batting' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-primary/10'}`}>
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-destructive mb-2 flex items-center gap-1"><Target size={12} /> Bowling Stats ({bowlCategories.length})</p>
                {Object.entries(groupedBowl).map(([group, cats]) => (
                  <div key={group} className="mb-3">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {cats.map(c => (
                        <button key={c.key} onClick={() => { setTab('bowling'); setBowlCatKey(c.key); setMoreOpen(false); }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${bowlCatKey === c.key && tab === 'bowling' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-primary/10'}`}>
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-accent mb-2">Position Records</p>
                <button onClick={() => { setPosLeaderOpen(true); setMoreOpen(false); }}
                  className="w-full p-3 rounded-xl text-sm font-semibold bg-accent/10 text-foreground hover:bg-accent/20 border border-accent/30 transition-all">
                  Highest Runs by Batting Position (1–11)
                </button>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-1"><Shield size={12} /> Team Stats ({teamCategories.length})</p>
                {Object.entries(groupedTeams).map(([group, cats]) => (
                  <div key={group} className="mb-3">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {cats.map(c => (
                        <button key={c.key} onClick={() => { setTab('teams'); setTeamCatKey(c.key); setMoreOpen(false); }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${teamCatKey === c.key && tab === 'teams' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-primary/10'}`}>
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Position Leaderboard Drawer */}
      {posLeaderOpen && (
        <div className="fixed inset-0 z-50 bg-foreground/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setPosLeaderOpen(false)}>
          <div className="bg-card w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl border border-border max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="cricket-gradient p-4 flex items-center justify-between sticky top-0 z-10">
              <h3 className="text-lg font-bold text-primary-foreground">Runs by Position</h3>
              <button onClick={() => setPosLeaderOpen(false)} className="p-1.5 hover:bg-primary-foreground/10 rounded-lg"><X size={18} className="text-primary-foreground" /></button>
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-1.5 mb-4">
                {Array.from({ length: 11 }, (_, i) => i + 1).map(pos => (
                  <button key={pos} onClick={() => setPosSelected(pos)}
                    className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${posSelected === pos ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-muted/70'}`}>
                    {pos}
                  </button>
                ))}
              </div>
              <h4 className="text-sm font-semibold text-foreground mb-2">Top scorers at position #{posSelected}</h4>
              <div className="space-y-1.5">
                {Object.entries(positionLeaders[posSelected] || {})
                  .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([pid, runs], i) => {
                    const name = players.find(p => p.id === pid)?.name || 'Unknown';
                    return (
                      <button key={pid} onClick={() => { handlePlayerClick(pid); setPosLeaderOpen(false); }}
                        className="w-full flex items-center justify-between p-2.5 bg-muted/30 rounded-lg hover:bg-primary/5 text-left">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">{i + 1}</span>
                          <span className="text-sm font-semibold text-foreground">{name}</span>
                        </div>
                        <span className="text-sm font-bold text-foreground">{runs} runs</span>
                      </button>
                    );
                  })}
                {Object.keys(positionLeaders[posSelected] || {}).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No data for this position.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// ---- MVP Leaderboard Card ----
interface MvpCardProps {
  matches: Match[];
  players: Player[];
  onSelectPlayer?: (playerId: string) => void;
}

const MvpLeaderboardCard: React.FC<MvpCardProps> = ({ matches, players, onSelectPlayer }) => {
  const [expanded, setExpanded] = useState(false);

  const ranked = useMemo(() => {
    const counts: Record<string, number> = {};
    matches.forEach(m => {
      if (m.mvpPlayerId) counts[m.mvpPlayerId] = (counts[m.mvpPlayerId] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([playerId, count]) => ({
        playerId,
        count,
        name: players.find(p => p.id === playerId)?.name || 'Unknown',
      }))
      .sort((a, b) => b.count - a.count);
  }, [matches, players]);

  if (ranked.length === 0) return null;

  const visible = expanded ? ranked : ranked.slice(0, 5);

  return (
    <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
      <div className="p-4 flex items-center justify-between bg-gradient-to-r from-accent/20 to-accent/5 border-b border-border">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-accent" />
          <h3 className="font-bold text-foreground">Most Player of the Match Awards</h3>
        </div>
        <span className="text-xs text-muted-foreground">{ranked.length} players</span>
      </div>
      <div className="divide-y divide-border">
        {visible.map((row, i) => (
          <button
            key={row.playerId}
            onClick={() => onSelectPlayer?.(row.playerId)}
            className="w-full flex items-center justify-between p-3 hover:bg-muted/40 transition-colors text-left">
            <div className="flex items-center gap-3 min-w-0">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                i === 0 ? 'bg-accent text-accent-foreground' :
                i === 1 ? 'bg-muted text-foreground' :
                i === 2 ? 'bg-primary/15 text-primary' : 'bg-muted/50 text-muted-foreground'
              }`}>{i + 1}</span>
              <span className="font-medium text-foreground truncate">{row.name}</span>
              {i === 0 && <Award size={14} className="text-accent shrink-0" />}
            </div>
            <span className="text-sm font-bold text-foreground">{row.count} <span className="text-xs font-normal text-muted-foreground">MVP{row.count !== 1 ? 's' : ''}</span></span>
          </button>
        ))}
      </div>
      {ranked.length > 5 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full py-2.5 text-sm font-semibold text-primary hover:bg-primary/5 border-t border-border transition-colors">
          {expanded ? 'Show Less' : `Show All (${ranked.length})`}
        </button>
      )}
    </div>
  );
};

// --- DASHBOARD VIEW ---
interface DashboardViewProps {
  matches: Match[];
  teams: Team[];
  leagues: League[];
  onAddMatch: () => void;
  onViewMatch: (id: string) => void;
  onDeleteMatch: (id: string) => void;
  onEditMatch: (id: string) => void;
  onOpenBackup?: () => void;
}

const DashboardView: React.FC<DashboardViewProps> = ({
  matches,
  teams,
  leagues,
  onAddMatch,
  onViewMatch,
  onDeleteMatch,
  onEditMatch,
  onOpenBackup,
}) => {
  const [search, setSearch] = useState('');
  const [leagueFilter, setLeagueFilter] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const seasons = useMemo(
    () => Array.from(new Set(matches.map(m => m.season))).sort(),
    [matches]
  );

  const filteredMatches = useMemo(
    () =>
      matches.filter(match => {
        const league = leagues.find(l => l.id === match.leagueId)?.name || '';
        const team1 = teams.find(t => t.id === match.team1Id)?.name || '';
        const team2 = teams.find(t => t.id === match.team2Id)?.name || '';
        const haystack = `${match.title} ${match.date} ${match.season} ${league} ${team1} ${team2}`.toLowerCase();
        if (leagueFilter !== 'all' && match.leagueId !== leagueFilter) return false;
        if (seasonFilter !== 'all' && match.season !== seasonFilter) return false;
        return haystack.includes(search.toLowerCase());
      }),
    [matches, leagues, teams, search, leagueFilter, seasonFilter]
  );

  const activeFilterCount =
    (leagueFilter !== 'all' ? 1 : 0) + (seasonFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground">Recent Matches</h2>
          <p className="text-xs text-muted-foreground">Tap any match card to view full scorecard</p>
        </div>
        <button
          onClick={onAddMatch}
          className="px-4 py-2.5 cricket-gradient text-primary-foreground rounded-xl hover:opacity-90 active:scale-95 text-xs sm:text-sm font-semibold flex items-center shadow-md transition-all shrink-0"
        >
          <Plus size={16} className="mr-1" /> Add Match
        </button>
      </div>

      {/* Compact search with expandable filters */}
      <div className="bg-card border border-border rounded-2xl p-3 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className="w-full pl-9 pr-3 py-2.5 border border-border rounded-xl bg-background text-foreground text-sm outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Search matches, teams, leagues..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={() => setFiltersOpen(o => !o)}
            className={`relative px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 border transition-all ${
              filtersOpen || activeFilterCount > 0
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-foreground border-border hover:bg-muted'
            }`}
          >
            {filtersOpen ? <X size={16} /> : <SlidersHorizontal size={16} />}
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && !filtersOpen && (
              <span className="ml-0.5 bg-primary-foreground text-primary text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
        {filtersOpen && (
          <div className="grid gap-2 sm:grid-cols-2 animate-in fade-in slide-in-from-top-1 duration-200">
            <div>
              <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-1 block">
                League
              </label>
              <select
                className="w-full p-2.5 border border-border rounded-xl bg-background text-foreground text-sm"
                value={leagueFilter}
                onChange={e => setLeagueFilter(e.target.value)}
              >
                <option value="all">All Leagues</option>
                {leagues.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-1 block">
                Season
              </label>
              <select
                className="w-full p-2.5 border border-border rounded-xl bg-background text-foreground text-sm"
                value={seasonFilter}
                onChange={e => setSeasonFilter(e.target.value)}
              >
                <option value="all">All Seasons</option>
                {seasons.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {activeFilterCount > 0 && (
              <button
                onClick={() => {
                  setLeagueFilter('all');
                  setSeasonFilter('all');
                }}
                className="sm:col-span-2 text-xs font-semibold text-primary hover:underline text-left"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {matches.length === 0 ? (
        <div className="text-center p-10 bg-card rounded-2xl border border-border space-y-4">
          <Trophy className="mx-auto h-14 w-14 text-muted-foreground/30" />
          <div>
            <p className="text-foreground font-bold text-lg">No matches stored on this device yet</p>
            <p className="text-muted-foreground text-xs mt-1">
              Record a new match scorecard or upload your previous backup file.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              onClick={onAddMatch}
              className="px-4 py-2.5 cricket-gradient text-primary-foreground rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus size={15} /> Add First Match
            </button>
            {onOpenBackup && (
              <button
                onClick={onOpenBackup}
                className="px-4 py-2.5 bg-muted hover:bg-muted/80 text-foreground border border-border rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Upload size={15} className="text-primary" /> Upload Previous Data
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredMatches.map(match => {
            const league =
              leagues.find(l => l.id === match.leagueId)?.name || 'Unknown League';
            const team1 = teams.find(t => t.id === match.team1Id)?.name || 'Team 1';
            const team2 = teams.find(t => t.id === match.team2Id)?.name || 'Team 2';
            const inn1Team =
              teams.find(t => t.id === match.innings1?.battingTeamId)?.name || team1;
            const inn2Team =
              teams.find(t => t.id === match.innings2?.battingTeamId)?.name || team2;
            const result = getMatchResult(match);
            const winnerName =
              result && !result.isTie
                ? teams.find(t => t.id === result.winnerTeamId)?.name || ''
                : '';

            return (
              <div
                key={match.id}
                onClick={() => onViewMatch(match.id)}
                className="glass-card p-4 sm:p-5 rounded-2xl flex flex-col space-y-3.5 relative hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary block truncate">
                      {league} — {match.season}
                    </span>
                    <h3 className="font-bold text-base sm:text-lg text-foreground mt-0.5 truncate">
                      {match.title}
                    </h3>
                    {match.date && (
                      <span className="text-xs text-muted-foreground flex items-center mt-0.5">
                        <Calendar size={12} className="mr-1" />
                        {match.date}
                      </span>
                    )}
                  </div>

                  {/* Always-visible mobile action buttons */}
                  <div
                    className="flex space-x-1.5 shrink-0"
                    onClick={e => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onViewMatch(match.id)}
                      className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 active:scale-90 transition-all"
                      title="View Scorecard"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      onClick={() => onEditMatch(match.id)}
                      className="p-2 bg-accent/15 text-accent rounded-xl hover:bg-accent/25 active:scale-90 transition-all"
                      title="Edit Match"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => onDeleteMatch(match.id)}
                      className="p-2 bg-destructive/10 text-destructive rounded-xl hover:bg-destructive/20 active:scale-90 transition-all"
                      title="Delete Match"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="bg-muted/50 p-3.5 rounded-xl flex justify-between items-center">
                  <div className="text-center flex-1 min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground truncate">
                      {inn1Team}
                    </p>
                    <p className="font-extrabold text-lg sm:text-xl text-foreground mt-0.5">
                      {calcTeamScore(match.innings1?.batting, match.innings1?.extras)}
                    </p>
                  </div>
                  <div className="px-3 text-muted-foreground/40 font-black text-xs">VS</div>
                  <div className="text-center flex-1 min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground truncate">
                      {inn2Team}
                    </p>
                    <p className="font-extrabold text-lg sm:text-xl text-foreground mt-0.5">
                      {calcTeamScore(match.innings2?.batting, match.innings2?.extras)}
                    </p>
                  </div>
                </div>

                {result && (
                  <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold">
                    <Trophy size={14} className="text-accent shrink-0" />
                    {result.isTie ? (
                      <span className="text-muted-foreground">Match Tied</span>
                    ) : (
                      <span className="text-accent truncate">
                        {winnerName} won{' '}
                        {result.marginRuns > 0
                          ? `by ${result.marginRuns} run${result.marginRuns === 1 ? '' : 's'}`
                          : `by ${result.marginWkts} wicket${result.marginWkts === 1 ? '' : 's'}`}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filteredMatches.length === 0 && (
            <p className="text-center text-muted-foreground py-8 md:col-span-2">
              No matches found matching your filter.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

// --- ADD MATCH VIEW ---
interface AddMatchViewProps {
  players: Player[];
  teams: Team[];
  leagues: League[];
  onAddMatch: (match: Match) => Promise<void> | void;
  onUpdateMatch?: (match: Match) => Promise<void> | void;
  onAddPlayer: (name: string) => Promise<Player> | Player | string;
  onBack: () => void;
  onAddTeam: (name: string) => Promise<Team>;
  onAddLeague: (name: string) => Promise<League>;
  editingMatch?: Match | null;
}

const AM_emptyBatting = (): BattingEntry => ({
  playerId: '',
  playerName: '',
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  dismissal: 'Not Out',
  outById: '',
});
const AM_emptyBowling = (): BowlingEntry => ({
  playerId: '',
  playerName: '',
  overs: 0,
  maidens: 0,
  runsConceded: 0,
  wickets: 0,
  hattricks: 0,
});

const AM_numToInput = (n: number) => (n === 0 ? '' : String(n));

const AddMatchView: React.FC<AddMatchViewProps> = ({
  players,
  teams,
  leagues,
  onAddMatch,
  onUpdateMatch,
  onAddPlayer,
  onBack,
  onAddTeam,
  onAddLeague,
  editingMatch,
}) => {
  const isEditing = !!editingMatch;

  const [title, setTitle] = useState(editingMatch?.title || '');
  const [date, setDate] = useState(
    editingMatch?.date || new Date().toISOString().split('T')[0]
  );
  const [leagueId, setLeagueId] = useState(editingMatch?.leagueId || leagues[0]?.id || '');
  const [season, setSeason] = useState(editingMatch?.season || 'Season 1');
  const [team1Id, setTeam1Id] = useState(editingMatch?.team1Id || teams[0]?.id || '');
  const [team2Id, setTeam2Id] = useState(editingMatch?.team2Id || teams[1]?.id || '');
  const [newTeamName, setNewTeamName] = useState('');
  const [newLeagueName, setNewLeagueName] = useState('');
  const [inn1Extras, setInn1Extras] = useState(editingMatch?.innings1?.extras || 0);
  const [inn2Extras, setInn2Extras] = useState(editingMatch?.innings2?.extras || 0);

  const [inn1Batting, setInn1Batting] = useState<BattingEntry[]>(
    editingMatch?.innings1?.batting?.length ? editingMatch.innings1.batting : [AM_emptyBatting()]
  );
  const [inn1Bowling, setInn1Bowling] = useState<BowlingEntry[]>(
    editingMatch?.innings1?.bowling?.length ? editingMatch.innings1.bowling : [AM_emptyBowling()]
  );
  const [inn2Batting, setInn2Batting] = useState<BattingEntry[]>(
    editingMatch?.innings2?.batting?.length ? editingMatch.innings2.batting : [AM_emptyBatting()]
  );
  const [inn2Bowling, setInn2Bowling] = useState<BowlingEntry[]>(
    editingMatch?.innings2?.bowling?.length ? editingMatch.innings2.bowling : [AM_emptyBowling()]
  );

  const [inn1Open, setInn1Open] = useState(true);
  const [inn2Open, setInn2Open] = useState(true);

  const [mvpOverride, setMvpOverride] = useState<string>(editingMatch?.mvpPlayerId || '');
  const [submitting, setSubmitting] = useState(false);

  const matchPlayerIds = useMemo(() => {
    const ids = new Set<string>();
    [...inn1Batting, ...inn2Batting].forEach(b => b.playerId && ids.add(b.playerId));
    [...inn1Bowling, ...inn2Bowling].forEach(b => b.playerId && ids.add(b.playerId));
    return Array.from(ids);
  }, [inn1Batting, inn2Batting, inn1Bowling, inn2Bowling]);

  const handleAddTeam = async () => {
    if (newTeamName.trim()) {
      try {
        const created = await onAddTeam(newTeamName.trim());
        if (!team1Id) setTeam1Id(created.id);
        else if (!team2Id) setTeam2Id(created.id);
        setNewTeamName('');
      } catch {
        // handled in hook
      }
    }
  };

  const handleAddLeague = async () => {
    if (newLeagueName.trim()) {
      try {
        const created = await onAddLeague(newLeagueName.trim());
        if (!leagueId) setLeagueId(created.id);
        setNewLeagueName('');
      } catch {
        // handled in hook
      }
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!title.trim() || !team1Id || !team2Id || !leagueId) {
      toast({
        title: 'Missing Match Details',
        description: 'Please fill in match title, league, and both teams.',
        variant: 'destructive',
      });
      return;
    }
    setSubmitting(true);
    try {
      const hasBatStats = (b: BattingEntry) =>
        !!b.playerName?.trim() ||
        !!b.playerId ||
        !!(b.runs || b.balls || b.fours || b.sixes || (b.dismissal && b.dismissal !== 'Not Out'));
      const hasBowlStats = (b: BowlingEntry) =>
        !!b.playerName?.trim() ||
        !!b.playerId ||
        !!(b.overs || b.runsConceded || b.wickets || b.maidens || b.hattricks);

      const resolvePlayerId = async (entry: BattingEntry | BowlingEntry) => {
        if (entry.playerId) return entry.playerId;
        const name = entry.playerName?.trim();
        if (!name) return '';
        const player = await onAddPlayer(name);
        return typeof player === 'string' ? player : player.id;
      };
      const resolveBatting = async (rows: BattingEntry[]) =>
        Promise.all(
          rows.filter(hasBatStats).map(async b => ({
            ...b,
            playerId: await resolvePlayerId(b),
          }))
        );
      const resolveBowling = async (rows: BowlingEntry[]) =>
        Promise.all(
          rows.filter(hasBowlStats).map(async b => ({
            ...b,
            playerId: await resolvePlayerId(b),
          }))
        );

      const [safeInn1Batting, safeInn2Batting, safeInn1Bowling, safeInn2Bowling] =
        await Promise.all([
          resolveBatting(inn1Batting),
          resolveBatting(inn2Batting),
          resolveBowling(inn1Bowling),
          resolveBowling(inn2Bowling),
        ]);

      const baseMatch: Match = {
        id: editingMatch?.id || generateId(),
        leagueId,
        season,
        date,
        title: title.trim(),
        team1Id,
        team2Id,
        innings1: {
          battingTeamId: team1Id,
          extras: inn1Extras,
          batting: safeInn1Batting,
          bowling: safeInn1Bowling,
        },
        innings2: {
          battingTeamId: team2Id,
          extras: inn2Extras,
          batting: safeInn2Batting,
          bowling: safeInn2Bowling,
        },
      };
      const finalMvp = mvpOverride || computeAutomaticMvp(baseMatch);
      const match: Match = { ...baseMatch, mvpPlayerId: finalMvp };
      if (isEditing && onUpdateMatch) await onUpdateMatch(match);
      else await onAddMatch(match);
    } finally {
      setTimeout(() => setSubmitting(false), 800);
    }
  };

  const updateBatting = (
    setter: React.Dispatch<React.SetStateAction<BattingEntry[]>>,
    index: number,
    field: string,
    value: any
  ) => {
    setter(prev =>
      prev.map((b, i) =>
        i === index
          ? {
              ...b,
              [field]:
                field === 'playerId' || field === 'dismissal' || field === 'outById'
                  ? value
                  : value === ''
                  ? 0
                  : Number(value) || 0,
            }
          : b
      )
    );
  };

  const updateBattingPlayer = (
    setter: React.Dispatch<React.SetStateAction<BattingEntry[]>>,
    index: number,
    id: string,
    name?: string
  ) => {
    setter(prev =>
      prev.map((b, i) =>
        i === index
          ? { ...b, playerId: id, playerName: name ?? players.find(p => p.id === id)?.name ?? '' }
          : b
      )
    );
  };

  const updateBowling = (
    setter: React.Dispatch<React.SetStateAction<BowlingEntry[]>>,
    index: number,
    field: string,
    value: any
  ) => {
    setter(prev =>
      prev.map((b, i) =>
        i === index
          ? {
              ...b,
              [field]: field === 'playerId' ? value : value === '' ? 0 : Number(value) || 0,
            }
          : b
      )
    );
  };

  const updateBowlingPlayer = (
    setter: React.Dispatch<React.SetStateAction<BowlingEntry[]>>,
    index: number,
    id: string,
    name?: string
  ) => {
    setter(prev =>
      prev.map((b, i) =>
        i === index
          ? { ...b, playerId: id, playerName: name ?? players.find(p => p.id === id)?.name ?? '' }
          : b
      )
    );
  };

  const AM_inputClass =
    'w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all';
  const AM_selectClass =
    'w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all';
  const AM_numInputClass =
    'w-full p-2 border border-border rounded-lg focus:ring-2 focus:ring-primary/30 outline-none text-sm text-center bg-card text-foreground';
  const AM_smallNumInputClass =
    'w-full px-1 py-2 border border-border rounded-lg focus:ring-2 focus:ring-primary/30 outline-none text-xs text-center bg-card text-foreground';

  const team1Name = teams.find(t => t.id === team1Id)?.name || 'Team 1';
  const team2Name = teams.find(t => t.id === team2Id)?.name || 'Team 2';

  const renderInningsForm = (
    label: string,
    teamName: string,
    isOpen: boolean,
    setIsOpen: (v: boolean) => void,
    batting: BattingEntry[],
    setBatting: React.Dispatch<React.SetStateAction<BattingEntry[]>>,
    bowling: BowlingEntry[],
    setBowling: React.Dispatch<React.SetStateAction<BowlingEntry[]>>,
    extras: number,
    setExtras: (v: number) => void
  ) => (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full cricket-gradient p-4 flex items-center justify-between"
      >
        <h3 className="text-base sm:text-lg font-bold text-primary-foreground">
          {label} ({teamName})
        </h3>
        {isOpen ? (
          <ChevronUp className="text-primary-foreground" size={20} />
        ) : (
          <ChevronDown className="text-primary-foreground" size={20} />
        )}
      </button>
      {isOpen && (
        <div className="p-3.5 sm:p-4 space-y-5">
          {/* Extras */}
          <div className="flex items-center gap-3 p-3 bg-accent/10 rounded-xl border border-accent/20">
            <label className="text-sm font-semibold text-foreground whitespace-nowrap">
              Extras:
            </label>
            <input
              type="number"
              inputMode="numeric"
              placeholder="0"
              className={AM_numInputClass + ' max-w-[90px]'}
              value={AM_numToInput(extras)}
              onChange={e => setExtras(e.target.value === '' ? 0 : Number(e.target.value) || 0)}
            />
          </div>

          {/* Batting */}
          <div>
            <h4 className="font-semibold text-foreground mb-3 text-xs uppercase tracking-wider">
              Batting
            </h4>
            <div className="space-y-2.5">
              {batting.map((b, i) => (
                <div key={i} className="p-3 bg-muted/30 rounded-xl space-y-2 border border-border/50">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1 min-w-0">
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        Batter #{i + 1}
                      </label>
                      <Autocomplete
                        value={b.playerId}
                        displayValue={b.playerName}
                        onChange={(v, name) => updateBattingPlayer(setBatting, i, v, name)}
                        placeholder="Player name"
                        players={players}
                        onAddNewPlayer={onAddPlayer}
                      />
                    </div>
                    <button
                      onClick={() => setBatting(prev => prev.filter((_, idx) => idx !== i))}
                      className="p-2.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        R
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.runs)}
                        onChange={e => updateBatting(setBatting, i, 'runs', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        B
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.balls)}
                        onChange={e => updateBatting(setBatting, i, 'balls', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        4s
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.fours)}
                        onChange={e => updateBatting(setBatting, i, 'fours', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        6s
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.sixes)}
                        onChange={e => updateBatting(setBatting, i, 'sixes', e.target.value)}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        Dismissal
                      </label>
                      <select
                        className={AM_selectClass}
                        value={b.dismissal}
                        onChange={e => updateBatting(setBatting, i, 'dismissal', e.target.value)}
                      >
                        {DISMISSAL_TYPES.map(d => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setBatting(prev => [...prev, AM_emptyBatting()])}
              className="mt-3 py-2 px-3 bg-primary/10 rounded-xl text-xs font-semibold text-primary hover:bg-primary/20 flex items-center transition-colors"
            >
              <Plus size={15} className="mr-1" /> Add Batter
            </button>
          </div>

          {/* Bowling */}
          <div className="border-t border-border pt-4">
            <h4 className="font-semibold text-foreground mb-3 text-xs uppercase tracking-wider">
              Bowling
            </h4>
            <div className="space-y-2.5">
              {bowling.map((b, i) => (
                <div key={i} className="p-3 bg-muted/30 rounded-xl space-y-2 border border-border/50">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1 min-w-0">
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        Bowler #{i + 1}
                      </label>
                      <Autocomplete
                        value={b.playerId}
                        displayValue={b.playerName}
                        onChange={(v, name) => updateBowlingPlayer(setBowling, i, v, name)}
                        placeholder="Player name"
                        players={players}
                        onAddNewPlayer={onAddPlayer}
                      />
                    </div>
                    <button
                      onClick={() => setBowling(prev => prev.filter((_, idx) => idx !== i))}
                      className="p-2.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-12 gap-1.5">
                    <div className="col-span-3">
                      <label className="text-[10px] text-muted-foreground font-medium mb-1 block">
                        O
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.overs)}
                        onChange={e => updateBowling(setBowling, i, 'overs', e.target.value)}
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-muted-foreground font-medium mb-1 block">
                        R
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_numInputClass}
                        value={AM_numToInput(b.runsConceded)}
                        onChange={e =>
                          updateBowling(setBowling, i, 'runsConceded', e.target.value)
                        }
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground font-medium mb-1 block">
                        W
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_smallNumInputClass}
                        value={AM_numToInput(b.wickets)}
                        onChange={e => updateBowling(setBowling, i, 'wickets', e.target.value)}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground font-medium mb-1 block">
                        M
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_smallNumInputClass}
                        value={AM_numToInput(b.maidens)}
                        onChange={e => updateBowling(setBowling, i, 'maidens', e.target.value)}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground font-medium mb-1 block">
                        HT
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className={AM_smallNumInputClass}
                        value={AM_numToInput(b.hattricks)}
                        onChange={e => updateBowling(setBowling, i, 'hattricks', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setBowling(prev => [...prev, AM_emptyBowling()])}
              className="mt-3 py-2 px-3 bg-primary/10 rounded-xl text-xs font-semibold text-primary hover:bg-primary/20 flex items-center transition-colors"
            >
              <Plus size={15} className="mr-1" /> Add Bowler
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center space-x-3">
        <button
          onClick={onBack}
          className="p-2 hover:bg-muted rounded-xl transition-colors"
        >
          <ArrowLeft size={20} className="text-foreground" />
        </button>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {isEditing ? 'Edit Match' : 'Add New Match'}
        </h2>
      </div>

      <div className="bg-card rounded-2xl border border-border p-4 sm:p-5 space-y-4">
        <h3 className="font-bold text-foreground text-base sm:text-lg">Match Details</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Match Title
            </label>
            <input
              className={AM_inputClass}
              placeholder="e.g. Qualifier 1 / Final"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Date
            </label>
            <input
              type="date"
              className={AM_inputClass}
              value={date}
              onChange={e => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              League
            </label>
            <select
              className={AM_selectClass}
              value={leagueId}
              onChange={e => setLeagueId(e.target.value)}
            >
              <option value="">Select League</option>
              {leagues.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Season
            </label>
            <select
              className={AM_selectClass}
              value={season}
              onChange={e => setSeason(e.target.value)}
            >
              {SEASON_OPTIONS.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-xs text-muted-foreground font-medium mb-1 flex items-center gap-1">
              <Award size={12} className="text-accent" /> Player of the Match
            </label>
            <select
              className={AM_selectClass}
              value={mvpOverride}
              onChange={e => setMvpOverride(e.target.value)}
            >
              <option value="">Auto (best impact)</option>
              {matchPlayerIds.map(pid => {
                const p = players.find(pp => pp.id === pid);
                return p ? (
                  <option key={pid} value={pid}>
                    {p.name}
                  </option>
                ) : null;
              })}
            </select>
            <p className="text-[11px] text-muted-foreground mt-1">
              Leave on Auto to pick the top performer, or override manually.
            </p>
          </div>
        </div>

        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Quick Add League
            </label>
            <input
              className={AM_inputClass}
              placeholder="New league name"
              value={newLeagueName}
              onChange={e => setNewLeagueName(e.target.value)}
            />
          </div>
          <button
            onClick={handleAddLeague}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Add
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Team 1 (Bats 1st)
            </label>
            <select
              className={AM_selectClass}
              value={team1Id}
              onChange={e => setTeam1Id(e.target.value)}
            >
              <option value="">Select Team</option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Team 2 (Bats 2nd)
            </label>
            <select
              className={AM_selectClass}
              value={team2Id}
              onChange={e => setTeam2Id(e.target.value)}
            >
              <option value="">Select Team</option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              Quick Add Team
            </label>
            <input
              className={AM_inputClass}
              placeholder="New team name"
              value={newTeamName}
              onChange={e => setNewTeamName(e.target.value)}
            />
          </div>
          <button
            onClick={handleAddTeam}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Add
          </button>
        </div>
      </div>

      {renderInningsForm(
        'Innings 1',
        team1Name,
        inn1Open,
        setInn1Open,
        inn1Batting,
        setInn1Batting,
        inn1Bowling,
        setInn1Bowling,
        inn1Extras,
        setInn1Extras
      )}
      {renderInningsForm(
        'Innings 2',
        team2Name,
        inn2Open,
        setInn2Open,
        inn2Batting,
        setInn2Batting,
        inn2Bowling,
        setInn2Bowling,
        inn2Extras,
        setInn2Extras
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full py-3.5 cricket-gradient text-primary-foreground rounded-xl font-bold text-base sm:text-lg hover:opacity-90 shadow-lg transition-all active:scale-[0.99] flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <Save size={20} className="mr-2" />{' '}
        {submitting ? 'Saving...' : isEditing ? 'Update Scorecard' : 'Save Scorecard'}
      </button>
    </div>
  );
};

// --- SQUAD VIEW ---
interface SquadViewProps {
  teams: Team[];
  players: Player[];
  leagues: League[];
  matches: Match[];
  onSelectPlayer?: (playerId: string) => void;
}

const SquadView: React.FC<SquadViewProps> = ({
  teams,
  players,
  leagues,
  matches,
  onSelectPlayer,
}) => {
  const { data: squads = [] } = useSquads();
  const upsertSquadMut = useUpsertSquad();
  const deleteSquadMut = useDeleteSquad();

  const [editingSquad, setEditingSquad] = useState<{
    teamId: string;
    leagueId: string | null;
    season: string;
    playerIds: string[];
  } | null>(null);
  const [viewingSquadId, setViewingSquadId] = useState<string | null>(null);
  const [autoBuilding, setAutoBuilding] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const startNewSquad = () => {
    setEditingSquad({
      teamId: teams[0]?.id || '',
      leagueId: leagues[0]?.id || null,
      season: 'Season 1',
      playerIds: [],
    });
  };

  const startEditExisting = (squad: Squad) => {
    setEditingSquad({
      teamId: squad.teamId,
      leagueId: squad.leagueId,
      season: squad.season,
      playerIds: [...squad.playerIds],
    });
  };

  const handleSave = () => {
    if (!editingSquad || !editingSquad.teamId) return;
    upsertSquadMut.mutate(editingSquad, {
      onSuccess: () => {
        setEditingSquad(null);
        toast({ title: 'Squad Saved', description: 'Team squad updated locally.' });
      },
    });
  };

  const togglePlayer = (pid: string) => {
    if (!editingSquad) return;
    setEditingSquad({
      ...editingSquad,
      playerIds: editingSquad.playerIds.includes(pid)
        ? editingSquad.playerIds.filter(id => id !== pid)
        : [...editingSquad.playerIds, pid],
    });
  };

  const autoBuildSquads = async () => {
    const planned = buildAutoSquads(matches);
    if (planned.length === 0) {
      toast({
        title: 'No Match Data',
        description: 'Record at least one match first to auto-build squads.',
        variant: 'destructive',
      });
      return;
    }
    setAutoBuilding(true);
    let created = 0;
    let merged = 0;
    try {
      for (const p of planned) {
        const existing = squads.find(s => s.teamId === p.teamId && s.season === p.season);
        const mergedIds = existing
          ? Array.from(new Set([...existing.playerIds, ...p.playerIds]))
          : p.playerIds;
        if (existing && mergedIds.length === existing.playerIds.length) continue;
        if (existing) merged += 1;
        else created += 1;
        await upsertSquadMut.mutateAsync({
          teamId: p.teamId,
          leagueId: existing?.leagueId ?? null,
          season: p.season,
          playerIds: mergedIds,
        });
      }
      toast({
        title: 'Squads Auto-Built',
        description: `${created} created, ${merged} updated from match scorecards.`,
      });
    } finally {
      setAutoBuilding(false);
    }
  };

  const computeBest = (squad: Squad) => {
    const relMatches = matches.filter(
      m =>
        (m.team1Id === squad.teamId || m.team2Id === squad.teamId) &&
        (squad.leagueId ? m.leagueId === squad.leagueId : true) &&
        m.season === squad.season
    );

    const playerScores: Record<
      string,
      {
        runs: number;
        wkts: number;
        balls: number;
        ballsBowled: number;
        runsConceded: number;
        inn: number;
        no: number;
        score: number;
      }
    > = {};

    squad.playerIds.forEach(pid => {
      playerScores[pid] = {
        runs: 0,
        wkts: 0,
        balls: 0,
        ballsBowled: 0,
        runsConceded: 0,
        inn: 0,
        no: 0,
        score: 0,
      };
    });

    relMatches.forEach(m => {
      [...m.innings1.batting, ...m.innings2.batting].forEach(b => {
        if (playerScores[b.playerId]) {
          playerScores[b.playerId].runs += b.runs;
          playerScores[b.playerId].balls += b.balls;
          playerScores[b.playerId].inn += 1;
          if (b.dismissal === 'Not Out' || b.dismissal === 'Retired Hurt')
            playerScores[b.playerId].no += 1;
        }
      });
      [...m.innings1.bowling, ...m.innings2.bowling].forEach(b => {
        if (playerScores[b.playerId]) {
          playerScores[b.playerId].wkts += b.wickets;
          playerScores[b.playerId].ballsBowled += oversToBalls(b.overs);
          playerScores[b.playerId].runsConceded += b.runsConceded;
        }
      });
    });

    Object.keys(playerScores).forEach(pid => {
      playerScores[pid].score = playerScores[pid].runs + playerScores[pid].wkts * 20;
    });

    return Object.entries(playerScores)
      .map(([pid, s]) => ({
        playerId: pid,
        ...s,
        name: players.find(p => p.id === pid)?.name || 'Unknown',
      }))
      .sort((a, b) => b.score - a.score);
  };

  const computeLifetime = (playerIds: string[]) => {
    const stats: Record<string, { runs: number; wkts: number; inn: number }> = {};
    playerIds.forEach(pid => (stats[pid] = { runs: 0, wkts: 0, inn: 0 }));
    matches.forEach(m => {
      [...m.innings1.batting, ...m.innings2.batting].forEach(b => {
        if (stats[b.playerId]) {
          stats[b.playerId].runs += b.runs;
          stats[b.playerId].inn += 1;
        }
      });
      [...m.innings1.bowling, ...m.innings2.bowling].forEach(b => {
        if (stats[b.playerId]) stats[b.playerId].wkts += b.wickets;
      });
    });
    return stats;
  };

  const viewingSquad = squads.find(s => s.id === viewingSquadId);

  if (viewingSquad) {
    const team = teams.find(t => t.id === viewingSquad.teamId);
    const league = leagues.find(l => l.id === viewingSquad.leagueId);
    const ranked = computeBest(viewingSquad);
    const lifetime = computeLifetime(viewingSquad.playerIds);
    return (
      <div className="space-y-6 pb-10">
        <button
          onClick={() => setViewingSquadId(null)}
          className="flex items-center text-sm text-primary font-medium"
        >
          <X size={16} className="mr-1" /> Close
        </button>
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="cricket-gradient p-5">
            <h2 className="text-xl font-bold text-primary-foreground">
              {team?.name} — {viewingSquad.season}
            </h2>
            <p className="text-sm text-primary-foreground/70">
              {league?.name || 'No league'} · {viewingSquad.playerIds.length} players
            </p>
          </div>
          <div className="p-4">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center">
              <Award size={16} className="mr-2 text-accent" /> Best Performers (this season)
            </h3>
            <div className="space-y-2">
              {ranked.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No players in squad.
                </p>
              )}
              {ranked.map((r, i) => {
                const lt = lifetime[r.playerId] || { runs: 0, wkts: 0, inn: 0 };
                return (
                  <button
                    key={r.playerId}
                    onClick={() => onSelectPlayer && onSelectPlayer(r.playerId)}
                    className="w-full flex items-center justify-between p-3 bg-muted/30 rounded-xl hover:bg-primary/5 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          i === 0
                            ? 'bg-accent text-accent-foreground'
                            : i < 3
                            ? 'bg-primary/10 text-primary'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div>
                        <span className="font-semibold text-foreground block">{r.name}</span>
                        <span className="text-[10px] text-muted-foreground">
                          Lifetime: <b className="text-foreground">{lt.runs}</b> R ·{' '}
                          <b className="text-foreground">{lt.wkts}</b> W
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground flex gap-3 items-center">
                      <span>
                        <b className="text-foreground">{r.runs}</b> R
                      </span>
                      <span>
                        <b className="text-foreground">{r.wkts}</b> W
                      </span>
                      <ChevronRight size={14} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (editingSquad) {
    return (
      <div className="space-y-5 pb-10">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">Edit Squad</h2>
          <button
            onClick={() => setEditingSquad(null)}
            className="p-2 hover:bg-muted rounded-lg"
          >
            <X size={20} />
          </button>
        </div>
        <div className="bg-card rounded-2xl border border-border p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground font-medium mb-1 block">
                Team
              </label>
              <select
                className="w-full p-2.5 border border-border rounded-xl text-sm bg-card text-foreground"
                value={editingSquad.teamId}
                onChange={e => setEditingSquad({ ...editingSquad, teamId: e.target.value })}
              >
                <option value="">Select Team</option>
                {teams.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium mb-1 block">
                Season
              </label>
              <select
                className="w-full p-2.5 border border-border rounded-xl text-sm bg-card text-foreground"
                value={editingSquad.season}
                onChange={e => setEditingSquad({ ...editingSquad, season: e.target.value })}
              >
                {SEASON_OPTIONS.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              League (optional)
            </label>
            <select
              className="w-full p-2.5 border border-border rounded-xl text-sm bg-card text-foreground"
              value={editingSquad.leagueId || ''}
              onChange={e =>
                setEditingSquad({ ...editingSquad, leagueId: e.target.value || null })
              }
            >
              <option value="">No League</option>
              {leagues.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border p-5">
          <h3 className="font-bold text-foreground mb-3 flex items-center">
            <Users size={18} className="mr-2 text-primary" /> Players (
            {editingSquad.playerIds.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-96 overflow-y-auto">
            {players.map(p => {
              const sel = editingSquad.playerIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => togglePlayer(p.id)}
                  className={`p-2.5 text-sm rounded-lg text-left transition-all border ${
                    sel
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/30 text-foreground border-border hover:border-primary/40'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={!editingSquad.teamId || upsertSquadMut.isPending}
          className="w-full py-3.5 cricket-gradient text-primary-foreground rounded-xl font-bold text-lg hover:opacity-90 shadow-lg transition-all disabled:opacity-50"
        >
          {upsertSquadMut.isPending ? 'Saving...' : 'Save Squad'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">Team Squads</h2>
        <div className="flex gap-2">
          <button
            onClick={autoBuildSquads}
            disabled={autoBuilding}
            className="px-3 py-2 bg-accent/15 text-foreground border border-accent/30 rounded-xl text-xs sm:text-sm font-semibold flex items-center hover:bg-accent/25 disabled:opacity-50"
          >
            <Wand2 size={15} className="mr-1.5 text-accent" />{' '}
            {autoBuilding ? 'Building...' : 'Auto-Build'}
          </button>
          <button
            onClick={startNewSquad}
            className="px-3.5 py-2 bg-primary text-primary-foreground rounded-xl text-xs sm:text-sm font-semibold flex items-center hover:opacity-90"
          >
            <Plus size={16} className="mr-1" /> New Squad
          </button>
        </div>
      </div>

      {squads.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border p-10 text-center">
          <Users size={48} className="mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">
            No squads yet. Tap "Auto-Build" to generate squads from your match scorecards, or create one manually.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {squads.map(s => {
            const team = teams.find(t => t.id === s.teamId);
            const league = leagues.find(l => l.id === s.leagueId);
            return (
              <div
                key={s.id}
                className="bg-card rounded-2xl border border-border p-4 hover:border-primary/40 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-foreground text-lg">
                      {team?.name || 'Unknown'}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {league?.name || 'No league'} · {s.season} · {s.playerIds.length} players
                    </p>
                  </div>
                  {pendingDeleteId === s.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          deleteSquadMut.mutate(s.id);
                          setPendingDeleteId(null);
                        }}
                        className="px-2 py-1 bg-destructive text-destructive-foreground rounded-lg text-[10px] font-bold"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2 py-1 bg-muted text-foreground rounded-lg text-[10px] font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setPendingDeleteId(s.id)}
                      className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setViewingSquadId(s.id)}
                    className="flex-1 py-2 text-xs font-semibold bg-primary/10 text-primary rounded-lg hover:bg-primary/20"
                  >
                    <Award size={12} className="inline mr-1" /> View Best
                  </button>
                  <button
                    onClick={() => startEditExisting(s)}
                    className="flex-1 py-2 text-xs font-semibold bg-muted text-foreground rounded-lg hover:bg-muted/80"
                  >
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// --- MANAGE VIEW ---
interface ManageViewProps {
  players: Player[];
  teams: Team[];
  leagues: League[];
  matchesCount?: number;
  squadsCount?: number;
  onAddPlayer: (name: string) => void;
  onAddTeam: (name: string) => void;
  onAddLeague: (name: string) => void;
  onDeletePlayer: (id: string) => void;
  onDeleteTeam: (id: string) => void;
  onDeleteLeague: (id: string) => void;
  onDataChanged?: () => void;
}

const MG_Section = ({
  title,
  icon,
  items,
  onAdd,
  onDelete,
  inputVal,
  setInputVal,
  placeholder,
}: any) => {
  const MG_inputClass =
    'flex-1 p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-background text-foreground transition-all';

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
        <h3 className="font-bold text-foreground flex items-center text-base">
          {icon} {title}
        </h3>
        <span className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-0.5 rounded-full">
          {items.length}
        </span>
      </div>
      <div className="p-4">
        <div className="flex gap-2 mb-3">
          <input
            className={MG_inputClass}
            placeholder={placeholder}
            value={inputVal}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputVal(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'Enter') onAdd();
            }}
          />
          <button
            onClick={onAdd}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center shrink-0"
          >
            <Plus size={16} className="mr-1" /> Add
          </button>
        </div>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">None added yet.</p>
          ) : (
            items.map((item: any) => (
              <div
                key={item.id}
                className="flex justify-between items-center p-2.5 px-3 bg-muted/30 rounded-xl border border-border/50"
              >
                <span className="text-sm font-medium text-foreground truncate">{item.name}</span>
                <button
                  onClick={() => onDelete(item.id)}
                  className="p-1.5 text-destructive hover:bg-destructive/15 rounded-lg transition-all shrink-0"
                  title="Delete"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const ManageView: React.FC<ManageViewProps> = ({
  players,
  teams,
  leagues,
  matchesCount = 0,
  squadsCount = 0,
  onAddPlayer,
  onAddTeam,
  onAddLeague,
  onDeletePlayer,
  onDeleteTeam,
  onDeleteLeague,
  onDataChanged,
}) => {
  const [newPlayer, setNewPlayer] = useState('');
  const [newTeam, setNewTeam] = useState('');
  const [newLeague, setNewLeague] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [pasteJson, setPasteJson] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = String(ev.target?.result || '');
        const counts = importBackupJson(text, importMode);
        onDataChanged?.();
        toast({
          title: importMode === 'replace' ? 'Backup Restored' : 'Backup Merged',
          description: `${counts.matches} matches, ${counts.players} players, ${counts.teams} teams loaded.`,
        });
      } catch (err: any) {
        toast({
          title: 'Upload Failed',
          description: err?.message || 'Invalid backup file.',
          variant: 'destructive',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handlePasteRestore = () => {
    if (!pasteJson.trim()) return;
    try {
      const counts = importBackupJson(pasteJson.trim(), importMode);
      onDataChanged?.();
      setPasteJson('');
      setShowPaste(false);
      toast({
        title: importMode === 'replace' ? 'Backup Restored' : 'Backup Merged',
        description: `${counts.matches} matches, ${counts.players} players, ${counts.teams} teams loaded.`,
      });
    } catch (err: any) {
      toast({
        title: 'Restore Failed',
        description: err?.message || 'Invalid JSON data.',
        variant: 'destructive',
      });
    }
  };

  const handleCopyJson = async () => {
    const json = exportBackupJson();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = json;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Copied to Clipboard', description: 'Backup JSON copied.' });
  };

  const handleClearAll = () => {
    clearLocalDb();
    onDataChanged?.();
    setConfirmClear(false);
    toast({ title: 'All Data Cleared', description: 'Local storage has been reset.' });
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Data & Manage</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          All data is stored 100% locally on your device. Download a backup anytime or restore previous data.
        </p>
      </div>

      {/* Local Storage Backup & Restore Card */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="cricket-gradient p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database size={20} className="text-accent" />
            <div>
              <h3 className="font-bold text-primary-foreground text-base">
                Backup & Restore (Local Storage)
              </h3>
              <p className="text-xs text-primary-foreground/75">
                Download all stored data at once or upload previous backup JSON
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Storage Summary */}
          <div className="grid grid-cols-5 gap-2 text-center bg-muted/40 p-3 rounded-xl border border-border">
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Matches</p>
              <p className="text-sm font-extrabold text-foreground">{matchesCount}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Players</p>
              <p className="text-sm font-extrabold text-foreground">{players.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Teams</p>
              <p className="text-sm font-extrabold text-foreground">{teams.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Leagues</p>
              <p className="text-sm font-extrabold text-foreground">{leagues.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Squads</p>
              <p className="text-sm font-extrabold text-foreground">{squadsCount}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Download All Data */}
            <div className="p-4 rounded-xl bg-muted/25 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  Download Stored Data
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Exports all matches, scorecards, players, teams, leagues, and squads into a single JSON file.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={downloadBackupFile}
                  className="flex-1 py-2.5 px-3 cricket-gradient text-primary-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <Download size={15} /> Download All Data (.json)
                </button>
                <button
                  onClick={handleCopyJson}
                  className="py-2.5 px-3 bg-card hover:bg-muted text-foreground rounded-xl text-xs font-semibold border border-border flex items-center gap-1"
                >
                  {copied ? <Check size={14} className="text-primary" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Upload Previous Data */}
            <div className="p-4 rounded-xl bg-muted/25 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-accent">
                  Upload Previous Data
                </span>
                <div className="flex bg-muted p-0.5 rounded-lg text-[11px] font-semibold">
                  <button
                    onClick={() => setImportMode('merge')}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      importMode === 'merge' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    Merge
                  </button>
                  <button
                    onClick={() => setImportMode('replace')}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      importMode === 'replace'
                        ? 'bg-card text-destructive shadow-sm'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Replace
                  </button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Select a previously downloaded <code className="text-foreground">.json</code> backup file or paste JSON text.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <Upload size={15} /> Upload Backup (.json)
                </button>
                <button
                  onClick={() => setShowPaste(p => !p)}
                  className="py-2.5 px-3 bg-card hover:bg-muted text-foreground rounded-xl text-xs font-semibold border border-border"
                >
                  Paste JSON
                </button>
              </div>

              {showPaste && (
                <div className="space-y-2 pt-1">
                  <textarea
                    value={pasteJson}
                    onChange={e => setPasteJson(e.target.value)}
                    placeholder="Paste backup JSON content here..."
                    className="w-full h-24 p-2 text-xs font-mono bg-background border border-border rounded-xl text-foreground outline-none"
                  />
                  <button
                    onClick={handlePasteRestore}
                    className="w-full py-2 bg-accent text-accent-foreground rounded-xl text-xs font-bold"
                  >
                    Import Pasted Data
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Reset / Clear Option */}
          <div className="pt-2 border-t border-border flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Want to start fresh on this device?
            </span>
            {!confirmClear ? (
              <button
                onClick={() => setConfirmClear(true)}
                className="text-xs font-semibold text-destructive hover:underline flex items-center gap-1"
              >
                <RotateCcw size={12} /> Clear All Local Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-destructive font-semibold flex items-center gap-1">
                  <AlertTriangle size={12} /> Confirm wipe?
                </span>
                <button
                  onClick={handleClearAll}
                  className="px-2.5 py-1 bg-destructive text-destructive-foreground rounded-lg text-xs font-bold"
                >
                  Yes, Wipe
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 bg-muted text-foreground rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Manage Entities Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <MG_Section
          title="Players"
          icon={<Users size={18} className="mr-2 text-primary" />}
          items={players}
          onAdd={() => {
            if (newPlayer.trim()) {
              onAddPlayer(newPlayer.trim());
              setNewPlayer('');
            }
          }}
          onDelete={onDeletePlayer}
          inputVal={newPlayer}
          setInputVal={setNewPlayer}
          placeholder="Player name"
        />
        <MG_Section
          title="Teams"
          icon={<Shield size={18} className="mr-2 text-primary" />}
          items={teams}
          onAdd={() => {
            if (newTeam.trim()) {
              onAddTeam(newTeam.trim());
              setNewTeam('');
            }
          }}
          onDelete={onDeleteTeam}
          inputVal={newTeam}
          setInputVal={setNewTeam}
          placeholder="Team name"
        />
        <MG_Section
          title="Leagues"
          icon={<Trophy size={18} className="mr-2 text-primary" />}
          items={leagues}
          onAdd={() => {
            if (newLeague.trim()) {
              onAddLeague(newLeague.trim());
              setNewLeague('');
            }
          }}
          onDelete={onDeleteLeague}
          inputVal={newLeague}
          setInputVal={setNewLeague}
          placeholder="League name"
        />
      </div>
    </div>
  );
};


type MainTab = 'dashboard' | 'leaderboards' | 'addMatch' | 'manage' | 'players' | 'squads' | 'compare' | 'teams';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [viewingMatchId, setViewingMatchId] = useState<string | null>(null);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [initialPlayerId, setInitialPlayerId] = useState<string | null>(null);
  const [pendingDeleteMatchId, setPendingDeleteMatchId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Backup/Restore Modal state
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [pasteJsonText, setPasteJsonText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    globalToastTrigger = (msg) => {
      const id = generateId();
      setToasts(prev => [...prev, { ...msg, id }]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 3200);
    };
    return () => {
      globalToastTrigger = null;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const { data: players = [] } = usePlayers();
  const { data: teams = [] } = useTeams();
  const { data: leagues = [] } = useLeagues();
  const { data: matches = [] } = useMatches();
  const { data: squads = [] } = useSquads();

  const addPlayerMut = useAddPlayer();
  const addTeamMut = useAddTeam();
  const addLeagueMut = useAddLeague();
  const addMatchMut = useAddMatch();
  const updateMatchMut = useUpdateMatch();
  const deleteMatchMut = useDeleteMatch();
  const deletePlayerMut = useDeletePlayer();
  const deleteTeamMut = useDeleteTeam();
  const deleteLeagueMut = useDeleteLeague();

  const handleAddPlayer = async (name: string) => ensurePlayerByName(name);

  const handleAddMatch = async (newMatch: Match) => {
    await addMatchMut.mutateAsync(newMatch);
    setActiveTab('dashboard');
  };

  const handleUpdateMatch = async (match: Match) => {
    await updateMatchMut.mutateAsync(match);
    setEditingMatchId(null);
    setActiveTab('dashboard');
  };

  const handleDeleteMatch = (id: string) => {
    setPendingDeleteMatchId(id);
  };

  const confirmDeleteMatch = () => {
    if (pendingDeleteMatchId) {
      deleteMatchMut.mutate(pendingDeleteMatchId);
      setPendingDeleteMatchId(null);
    }
  };

  const handleEditMatch = (id: string) => {
    setEditingMatchId(id);
    setActiveTab('addMatch');
  };

  const goToPlayerProfile = (playerId: string) => {
    setInitialPlayerId(playerId);
    setActiveTab('players');
  };

  const handleTabClick = (tabId: MainTab) => {
    setActiveTab(tabId);
    setEditingMatchId(null);
    if (tabId !== 'players') setInitialPlayerId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      try {
        const content = String(event.target?.result || '');
        const counts = importBackupJson(content, importMode);
        toast({
          title: importMode === 'replace' ? 'Data Restored' : 'Data Merged',
          description: `Loaded ${counts.matches} matches, ${counts.players} players, ${counts.teams} teams.`,
        });
        setBackupModalOpen(false);
      } catch (err: any) {
        toast({
          title: 'Import Failed',
          description: err?.message || 'Invalid backup JSON file.',
          variant: 'destructive',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handlePasteImport = () => {
    if (!pasteJsonText.trim()) return;
    try {
      const counts = importBackupJson(pasteJsonText.trim(), importMode);
      setPasteJsonText('');
      setShowPasteBox(false);
      setBackupModalOpen(false);
      toast({
        title: importMode === 'replace' ? 'Data Restored' : 'Data Merged',
        description: `Loaded ${counts.matches} matches, ${counts.players} players, ${counts.teams} teams.`,
      });
    } catch (err: any) {
      toast({
        title: 'Import Failed',
        description: err?.message || 'Invalid JSON data.',
        variant: 'destructive',
      });
    }
  };

  const handleCopyBackup = async () => {
    const json = exportBackupJson();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = json;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
    toast({ title: 'Backup Copied', description: 'All stored JSON data copied to clipboard.' });
  };

  const viewingMatch = viewingMatchId ? matches.find(m => m.id === viewingMatchId) : null;
  const editingMatch = editingMatchId ? matches.find(m => m.id === editingMatchId) : null;

  const tabs: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Matches', icon: <Activity size={18} /> },
    { id: 'leaderboards', label: 'Leaders', icon: <Trophy size={18} /> },
    { id: 'players', label: 'Players', icon: <User size={18} /> },
    { id: 'squads', label: 'Squads', icon: <Shield size={18} /> },
    { id: 'compare', label: 'Compare', icon: <Users size={18} /> },
    { id: 'teams', label: 'Teams', icon: <Swords size={18} /> },
    { id: 'manage', label: 'Data & Manage', icon: <Settings size={18} /> },
  ];

  return (
    <div className={darkMode ? 'dark' : ''}>
      <style>{`
        :root {
          --background: 150 10% 97%;
          --foreground: 210 20% 10%;
          --card: 0 0% 100%;
          --card-foreground: 210 20% 10%;
          --popover: 0 0% 100%;
          --popover-foreground: 210 20% 10%;
          --primary: 160 84% 29%;
          --primary-foreground: 0 0% 100%;
          --secondary: 150 15% 93%;
          --secondary-foreground: 210 20% 10%;
          --muted: 150 10% 94%;
          --muted-foreground: 210 10% 46%;
          --accent: 38 92% 50%;
          --accent-foreground: 0 0% 100%;
          --destructive: 0 72% 51%;
          --destructive-foreground: 0 0% 100%;
          --border: 150 10% 88%;
          --input: 150 10% 88%;
          --ring: 160 84% 29%;
          --cricket-green: 160 84% 29%;
          --cricket-dark: 160 60% 15%;
        }
        .dark {
          --background: 210 20% 6%;
          --foreground: 150 10% 95%;
          --card: 210 20% 9%;
          --card-foreground: 150 10% 95%;
          --popover: 210 20% 9%;
          --popover-foreground: 150 10% 95%;
          --primary: 160 70% 40%;
          --primary-foreground: 0 0% 100%;
          --secondary: 210 15% 15%;
          --secondary-foreground: 150 10% 95%;
          --muted: 210 15% 15%;
          --muted-foreground: 210 10% 55%;
          --accent: 38 92% 50%;
          --accent-foreground: 0 0% 100%;
          --destructive: 0 62.8% 45%;
          --destructive-foreground: 210 40% 98%;
          --border: 210 15% 18%;
          --input: 210 15% 18%;
          --ring: 160 70% 40%;
        }
        .bg-background { background-color: hsl(var(--background)); }
        .text-foreground { color: hsl(var(--foreground)); }
        .bg-card { background-color: hsl(var(--card)); }
        .text-card-foreground { color: hsl(var(--card-foreground)); }
        .bg-primary { background-color: hsl(var(--primary)); }
        .text-primary { color: hsl(var(--primary)); }
        .text-primary-foreground { color: hsl(var(--primary-foreground)); }
        .bg-muted { background-color: hsl(var(--muted)); }
        .text-muted-foreground { color: hsl(var(--muted-foreground)); }
        .bg-accent { background-color: hsl(var(--accent)); }
        .text-accent { color: hsl(var(--accent)); }
        .text-accent-foreground { color: hsl(var(--accent-foreground)); }
        .bg-destructive { background-color: hsl(var(--destructive)); }
        .text-destructive { color: hsl(var(--destructive)); }
        .text-destructive-foreground { color: hsl(var(--destructive-foreground)); }
        .border-border { border-color: hsl(var(--border)); }
        .cricket-gradient { background: linear-gradient(135deg, hsl(160, 60%, 15%), hsl(160, 84%, 29%)); }
        .gold-gradient { background: linear-gradient(135deg, hsl(38, 92%, 50%), hsl(45, 93%, 58%)); }
        .glass-card { background-color: hsl(var(--card) / 0.9); backdrop-filter: blur(8px); border: 1px solid hsl(var(--border)); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="min-h-screen bg-background text-foreground pb-24 lg:pb-10 select-none">
        {/* Toast Stack */}
        <div className="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`p-3 rounded-xl shadow-xl border text-xs pointer-events-auto transition-all ${
                t.variant === 'destructive'
                  ? 'bg-red-950/95 border-red-500/40 text-red-100'
                  : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-50'
              }`}
            >
              <p className="font-bold">{t.title}</p>
              {t.description && <p className="opacity-85 mt-0.5">{t.description}</p>}
            </div>
          ))}
        </div>

        {/* Sticky App Header */}
        <header className="cricket-gradient shadow-lg sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-3.5 py-3 flex items-center justify-between gap-2">
            <div
              className="flex items-center space-x-2.5 cursor-pointer"
              onClick={() => handleTabClick('dashboard')}
            >
              <div className="w-9 h-9 gold-gradient rounded-xl flex items-center justify-center shadow-md shrink-0">
                <Trophy size={19} className="text-slate-900" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-lg font-extrabold text-white tracking-tight leading-none">
                    CricScore
                  </h1>
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-white/15 text-white/90">
                    Offline
                  </span>
                </div>
                <p className="text-[11px] text-white/75 font-medium mt-0.5">
                  {matches.length} Matches • {players.length} Players
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setBackupModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-all active:scale-95"
                title="Download or Upload Data Backup"
              >
                <Database size={15} />
                <span>Backup</span>
              </button>

              <button
                onClick={() => setDarkMode(d => !d)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-all active:scale-95"
                title="Toggle Dark/Light Theme"
                aria-label="Toggle Theme"
              >
                {darkMode ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              <nav className="hidden lg:flex space-x-1 bg-white/10 rounded-xl p-1 ml-2">
                {tabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => handleTabClick(tab.id)}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-3.5 py-4 sm:px-4 sm:py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              matches={matches}
              teams={teams}
              leagues={leagues}
              onAddMatch={() => {
                setEditingMatchId(null);
                setActiveTab('addMatch');
              }}
              onViewMatch={setViewingMatchId}
              onDeleteMatch={handleDeleteMatch}
              onEditMatch={handleEditMatch}
              onOpenBackup={() => setBackupModalOpen(true)}
            />
          )}
          {activeTab === 'leaderboards' && (
            <LeaderboardsView
              matches={matches}
              players={players}
              leagues={leagues}
              teams={teams}
              onSelectPlayer={goToPlayerProfile}
            />
          )}
          {activeTab === 'players' && (
            <PlayerProfileView
              matches={matches}
              players={players}
              leagues={leagues}
              teams={teams}
              initialPlayerId={initialPlayerId}
              onClearInitial={() => setInitialPlayerId(null)}
            />
          )}
          {activeTab === 'squads' && (
            <SquadView
              teams={teams}
              players={players}
              leagues={leagues}
              matches={matches}
              onSelectPlayer={goToPlayerProfile}
            />
          )}
          {activeTab === 'compare' && (
            <ComparePlayersView
              matches={matches}
              players={players}
              leagues={leagues}
              onSelectPlayer={goToPlayerProfile}
            />
          )}
          {activeTab === 'teams' && (
            <CompareTeamsView
              matches={matches}
              teams={teams}
              players={players}
              leagues={leagues}
              onSelectPlayer={goToPlayerProfile}
            />
          )}
          {activeTab === 'addMatch' && (
            <AddMatchView
              players={players}
              teams={teams}
              leagues={leagues}
              onAddMatch={handleAddMatch}
              onUpdateMatch={handleUpdateMatch}
              onAddPlayer={handleAddPlayer}
              onBack={() => {
                setEditingMatchId(null);
                setActiveTab('dashboard');
              }}
              onAddTeam={name => addTeamMut.mutateAsync(name)}
              onAddLeague={name => addLeagueMut.mutateAsync(name)}
              editingMatch={editingMatch}
            />
          )}
          {activeTab === 'manage' && (
            <ManageView
              players={players}
              teams={teams}
              leagues={leagues}
              matchesCount={matches.length}
              squadsCount={squads.length}
              onAddPlayer={name => addPlayerMut.mutate(name)}
              onAddTeam={name => addTeamMut.mutate(name)}
              onAddLeague={name => addLeagueMut.mutate(name)}
              onDeletePlayer={id => deletePlayerMut.mutate(id)}
              onDeleteTeam={id => deleteTeamMut.mutate(id)}
              onDeleteLeague={id => deleteLeagueMut.mutate(id)}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border shadow-2xl">
          <div className="flex items-center justify-around px-1 py-1.5 overflow-x-auto no-scrollbar">
            {tabs.slice(0, 3).map(tab => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabClick(tab.id)}
                  className={`flex-1 min-w-[52px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-all active:scale-95 ${
                    active ? 'text-primary bg-primary/10' : 'text-muted-foreground'
                  }`}
                >
                  {tab.icon}
                  <span className="mt-0.5 truncate">{tab.label}</span>
                </button>
              );
            })}

            <button
              onClick={() => {
                setEditingMatchId(null);
                setActiveTab('addMatch');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`mx-1 w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg transition-all active:scale-90 shrink-0 ${
                activeTab === 'addMatch'
                  ? 'gold-gradient text-slate-900 ring-2 ring-amber-400'
                  : 'cricket-gradient text-white'
              }`}
              title="Add Match"
            >
              <Plus size={22} />
            </button>

            {tabs.slice(3).map(tab => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabClick(tab.id)}
                  className={`flex-1 min-w-[52px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-all active:scale-95 ${
                    active ? 'text-primary bg-primary/10' : 'text-muted-foreground'
                  }`}
                >
                  {tab.icon}
                  <span className="mt-0.5 truncate">{tab.id === 'manage' ? 'Manage' : tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {viewingMatch && (
          <ScorecardModal
            match={viewingMatch}
            players={players}
            teams={teams}
            leagues={leagues}
            onClose={() => setViewingMatchId(null)}
          />
        )}

        {pendingDeleteMatchId && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPendingDeleteMatchId(null)}
          >
            <div
              className="bg-card border border-border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-destructive/15 text-destructive flex items-center justify-center shrink-0">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-base">Delete Match Scorecard?</h3>
                  <p className="text-xs text-muted-foreground">
                    This will remove the match from your device storage.
                  </p>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setPendingDeleteMatchId(null)}
                  className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteMatch}
                  className="px-4 py-2 rounded-xl bg-destructive text-white text-xs font-semibold"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {backupModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setBackupModalOpen(false)}
          >
            <div
              className="bg-card w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-border overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="cricket-gradient p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database size={18} className="text-amber-400" />
                  <h3 className="font-bold text-white text-base">
                    Local Data Backup & Restore
                  </h3>
                </div>
                <button
                  onClick={() => setBackupModalOpen(false)}
                  className="p-1.5 rounded-lg text-white/80 hover:bg-white/10"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-4 gap-2 text-center bg-muted/40 p-3 rounded-xl border border-border">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Matches</p>
                    <p className="text-base font-extrabold text-foreground">{matches.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Players</p>
                    <p className="text-base font-extrabold text-foreground">{players.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Teams</p>
                    <p className="text-base font-extrabold text-foreground">{teams.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Squads</p>
                    <p className="text-base font-extrabold text-foreground">{squads.length}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    1. Export / Download All Data
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={downloadBackupFile}
                      className="flex-1 py-3 px-4 cricket-gradient text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                    >
                      <Download size={16} /> Download Backup (.json)
                    </button>
                    <button
                      onClick={handleCopyBackup}
                      className="py-3 px-3 bg-muted hover:bg-muted/80 text-foreground rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 border border-border"
                      title="Copy JSON to Clipboard"
                    >
                      {copiedJson ? <Check size={15} className="text-primary" /> : <Copy size={15} />}
                      <span>{copiedJson ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-border">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    2. Upload / Restore Previous Data
                  </p>

                  <div className="flex bg-muted p-1 rounded-xl text-xs font-semibold">
                    <button
                      onClick={() => setImportMode('merge')}
                      className={`flex-1 py-1.5 rounded-lg transition-all ${
                        importMode === 'merge'
                          ? 'bg-card text-primary shadow-sm'
                          : 'text-muted-foreground'
                      }`}
                    >
                      Merge with Current
                    </button>
                    <button
                      onClick={() => setImportMode('replace')}
                      className={`flex-1 py-1.5 rounded-lg transition-all ${
                        importMode === 'replace'
                          ? 'bg-card text-destructive shadow-sm'
                          : 'text-muted-foreground'
                      }`}
                    >
                      Replace All Data
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleFileUpload}
                  />

                  <div className="flex gap-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 py-3 px-4 bg-primary text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                    >
                      <Upload size={16} /> Upload Backup File (.json)
                    </button>
                    <button
                      onClick={() => setShowPasteBox(v => !v)}
                      className="py-3 px-3 bg-muted hover:bg-muted/80 text-foreground rounded-xl font-semibold text-xs border border-border"
                    >
                      Paste JSON
                    </button>
                  </div>

                  {showPasteBox && (
                    <div className="space-y-2 pt-1">
                      <textarea
                        value={pasteJsonText}
                        onChange={e => setPasteJsonText(e.target.value)}
                        placeholder="Paste your CricScore backup JSON here..."
                        className="w-full h-28 p-2.5 text-xs font-mono bg-background border border-border rounded-xl text-foreground outline-none"
                      />
                      <button
                        onClick={handlePasteImport}
                        className="w-full py-2.5 bg-accent text-white rounded-xl text-xs font-bold"
                      >
                        Restore from Pasted JSON
                      </button>
                    </div>
                  )}

                  {importMode === 'replace' && (
                    <p className="text-[11px] text-destructive flex items-center gap-1">
                      <AlertTriangle size={12} /> Replace mode overwrites current data on this device.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

