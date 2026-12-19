import React, { useMemo } from 'react';
import { ChevronLeft, Trophy, Activity, Target, Award, Users, Swords } from 'lucide-react';
import type { Match, Team, League, Player } from '@/lib/cricket-utils';
import { TEAM_STAT_DEFS, computeTeamStats, getMatchPlayerTeams, formatTeamStat } from '@/lib/team-stats';

interface Props {
  teamId: string;
  matches: Match[];
  teams: Team[];
  players: Player[];
  leagues: League[];
  onBack: () => void;
  onSelectPlayer?: (playerId: string) => void;
}

const TeamProfileView: React.FC<Props> = ({ teamId, matches, teams, players, leagues, onBack, onSelectPlayer }) => {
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

export default TeamProfileView;
