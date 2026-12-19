import React, { useMemo, useState } from 'react';
import { Swords, X, Plus } from 'lucide-react';
import type { Match, Team, League, Player } from '@/lib/cricket-utils';
import { TEAM_STAT_DEFS, computeTeamStats, formatTeamStat, type TeamStatDef } from '@/lib/team-stats';
import TeamProfileView from './TeamProfileView';

interface Props {
  matches: Match[];
  teams: Team[];
  players: Player[];
  leagues: League[];
  onSelectPlayer?: (playerId: string) => void;
}

const DEFAULT_STATS = ['matches', 'wins', 'winPct', 'runsScored', 'wicketsTaken', 'highestTotal', 'avgScore', 'econ'];

const CompareTeamsView: React.FC<Props> = ({ matches, teams, players, leagues, onSelectPlayer }) => {
  const [filterLeague, setFilterLeague] = useState('all');
  const [filterSeason, setFilterSeason] = useState('all');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedStats, setSelectedStats] = useState<string[]>(DEFAULT_STATS);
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
      if (v === 0 && !higher && def.key !== 'losses') return; // ignore zero averages for "lower is better", but allow 0 losses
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

export default CompareTeamsView;
