import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Plus,
  Eye,
  Trash2,
  Calendar,
  Pencil,
  Search,
  SlidersHorizontal,
  X,
  Upload,
} from 'lucide-react';
import type { Match, Team, League } from '@/lib/cricket-utils';
import { calcTeamScore, getMatchResult } from '@/lib/cricket-utils';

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

export default DashboardView;
