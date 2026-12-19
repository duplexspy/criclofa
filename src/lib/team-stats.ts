// Shared team-level statistics, used by the team comparison view, team profile and squads.
import type { Match } from './cricket-utils';
import { getMatchResult, oversToBalls } from './cricket-utils';

export interface TeamStats {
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

export const blankTeamStats = (teamId: string): TeamStats => ({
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
export const getMatchPlayerTeams = (m: Match): Record<string, string> => {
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
export const buildAutoSquads = (matches: Match[]): { teamId: string; season: string; playerIds: string[] }[] => {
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

export const computeTeamStats = (matches: Match[], teamId: string): TeamStats => {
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

export interface TeamStatDef {
  key: keyof TeamStats;
  label: string;
  group: string;
  format?: (v: number) => string;
  higherIsBetter?: boolean;
}

export const TEAM_STAT_DEFS: TeamStatDef[] = [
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

export const formatTeamStat = (def: TeamStatDef, v: number): string =>
  def.format ? def.format(v) : (Number.isInteger(v) ? String(v) : v.toFixed(2));
