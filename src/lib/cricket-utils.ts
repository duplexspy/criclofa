// Cricket utility functions and types

export interface Player {
  id: string;
  name: string;
}

export interface BattingEntry {
  playerId: string;
  playerName?: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissal: string;
  outById: string;
}

export interface BowlingEntry {
  playerId: string;
  playerName?: string;
  overs: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  hattricks: number;
}

export interface Innings {
  battingTeamId: string;
  extras: number;
  batting: BattingEntry[];
  bowling: BowlingEntry[];
}

export interface Match {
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

export interface Team {
  id: string;
  name: string;
}

export interface League {
  id: string;
  name: string;
  seasons: string[];
}

export interface Squad {
  id: string;
  teamId: string;
  leagueId: string | null;
  season: string;
  playerIds: string[];
}

export const generateId = () => Math.random().toString(36).substr(2, 9);

export const oversToBalls = (overs: number): number => {
  const o = overs || 0;
  const completedOvers = Math.floor(o);
  const extraBalls = Math.round((o - completedOvers) * 10);
  return completedOvers * 6 + extraBalls;
};

export const ballsToOvers = (balls: number): string => {
  const b = balls || 0;
  return `${Math.floor(b / 6)}.${b % 6}`;
};

export const calcTeamScore = (battingArray?: BattingEntry[], extras: number = 0): string => {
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

export const getBatAvg = (runs: number, inn: number, no: number): string =>
  inn - no > 0 ? (runs / (inn - no)).toFixed(2) : runs > 0 ? 'NA' : '0.00';

export const getBatSR = (runs: number, balls: number): string =>
  balls > 0 ? ((runs / balls) * 100).toFixed(2) : '0.00';

export const getBowlAvg = (runs: number, wkts: number): string =>
  wkts > 0 ? (runs / wkts).toFixed(2) : 'NA';

export const getBowlEcon = (runs: number, balls: number): string =>
  balls > 0 ? (runs / (balls / 6)).toFixed(2) : '0.00';

export const getBowlSR = (balls: number, wkts: number): string =>
  wkts > 0 ? (balls / wkts).toFixed(2) : 'NA';

export const DISMISSAL_TYPES = ['Not Out', 'Bowled', 'Caught', 'LBW', 'Run Out', 'Stumped', 'Hit Wicket', 'Retired Hurt'];

export const computeAutomaticMvp = (match: Match): string => {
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

export const SEASON_OPTIONS = Array.from({ length: 60 }, (_, i) => `Season ${i + 1}`);

export interface MatchResult {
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
export const getMatchResult = (match: Match): MatchResult | null => {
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
