import React, { useMemo, useState } from 'react';
import { Users, X, Plus, Activity, Target } from 'lucide-react';
import type { Match, Player, League } from '@/lib/cricket-utils';
import { oversToBalls, ballsToOvers } from '@/lib/cricket-utils';

interface Props {
  matches: Match[];
  players: Player[];
  leagues: League[];
  onSelectPlayer?: (id: string) => void;
}

type StatKind = 'batting' | 'bowling';

interface StatDef {
  key: string;
  label: string;
  kind: StatKind;
  group: string;
  format?: (v: number) => string;
  higherIsBetter?: boolean;
}

const STAT_DEFS: StatDef[] = [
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

const ComparePlayersView: React.FC<Props> = ({ matches, players, leagues, onSelectPlayer }) => {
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
    const out: Record<string, StatDef[]> = {};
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

  const getBestPidForStat = (def: StatDef): string | null => {
    if (selectedPlayerIds.length === 0) return null;
    const higher = def.higherIsBetter !== false;
    let bestPid: string | null = null;
    let bestVal = higher ? -Infinity : Infinity;
    selectedPlayerIds.forEach(pid => {
      const v = playerStats[pid]?.[def.key] ?? 0;
      if (v === 0 && !higher && def.key !== 'ducks') return; // ignore 0 averages for "lower is better", but allow 0 ducks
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

export default ComparePlayersView;
