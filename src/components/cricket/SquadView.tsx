import React, { useState } from 'react';
import { Users, Plus, Trash2, X, Award, ChevronRight, Wand2 } from 'lucide-react';
import type { Player, Team, League, Match, Squad } from '@/lib/cricket-utils';
import { SEASON_OPTIONS, oversToBalls } from '@/lib/cricket-utils';
import { buildAutoSquads } from '@/lib/team-stats';
import { useSquads, useUpsertSquad, useDeleteSquad } from '@/hooks/use-cricket-data';
import { toast } from '@/hooks/use-toast';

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

export default SquadView;
