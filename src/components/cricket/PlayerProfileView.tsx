import React, { useState, useMemo, useEffect } from 'react';
import { Search, Activity, Target, Trophy, ArrowLeft, Shield, ChevronRight, X, ChevronDown } from 'lucide-react';
import type { Match, Player, League, Team } from '@/lib/cricket-utils';
import { oversToBalls, ballsToOvers, getBatAvg, getBatSR, getBowlAvg, getBowlEcon, getBowlSR } from '@/lib/cricket-utils';

interface PlayerProfileViewProps {
  matches: Match[];
  players: Player[];
  leagues: League[];
  teams: Team[];
  initialPlayerId?: string | null;
  onClearInitial?: () => void;
}

const computeStats = (selectedPlayerId: string, matchesToScan: Match[]) => {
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

    const overallStats = computeStats(selectedPlayerId, filtered);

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
      const stats = computeStats(selectedPlayerId, teamMatchMap[tId]);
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
      const mBowlBalls = myBowl.reduce((s, b) => s + oversToBalls(b.overs), 0);
      const mWkts = myBowl.reduce((s, b) => s + b.wickets, 0);
      const mRC = myBowl.reduce((s, b) => s + b.runsConceded, 0);
      log.push({ date: m.date, title: m.title, runs: mRuns, balls: mBalls, fours: mFours, sixes: mSixes, overs: ballsToOvers(mBowlBalls), wkts: mWkts, runsConceded: mRC });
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

export default PlayerProfileView;
