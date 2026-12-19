import React, { useMemo, useState } from 'react';
import { Activity, Target, ChevronDown, Sparkles, X, Award, Trophy, Shield } from 'lucide-react';
import type { Match, Player, League, Team, Innings } from '@/lib/cricket-utils';
import { oversToBalls, ballsToOvers, getBatAvg, getBatSR, getBowlAvg, getBowlEcon, getBowlSR, getMatchResult } from '@/lib/cricket-utils';

interface LeaderboardsViewProps {
  matches: Match[];
  players: Player[];
  leagues: League[];
  teams: Team[];
  onSelectPlayer?: (playerId: string) => void;
}

type Tab = 'batting' | 'bowling' | 'teams';

const TOP_N = 10;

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
  const [tab, setTab] = useState<Tab>('batting');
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
    { key: 'bestFigures', label: 'Best Bowling Figures', group: 'Single Innings', sort: (a, b) => b.bestFiguresNum - a.bestFiguresNum, cell: s => (s.bestWkts === 0 && s.bestRuns === 0 ? '—' : `${s.bestWkts}/${s.bestRuns}`), cellLabel: 'Best' },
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
  const visibleTeams = showAllTeams ? sortedTeams : sortedTeams.slice(0, TOP_N);

  const visibleBat = showAllBat ? sortedBat : sortedBat.slice(0, TOP_N);
  const visibleBowl = showAllBowl ? sortedBowl : sortedBowl.slice(0, TOP_N);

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
          {sortedBat.length > TOP_N && (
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
          {sortedBowl.length > TOP_N && (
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
          {sortedTeams.length > TOP_N && (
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

export default LeaderboardsView;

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
