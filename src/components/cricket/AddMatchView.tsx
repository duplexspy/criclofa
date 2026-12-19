import React, { useState, useMemo } from 'react';
import { Plus, Trash2, ArrowLeft, Save, ChevronDown, ChevronUp, Award } from 'lucide-react';
import type { Match, Player, Team, League, BattingEntry, BowlingEntry } from '@/lib/cricket-utils';
import { generateId, DISMISSAL_TYPES, SEASON_OPTIONS, computeAutomaticMvp } from '@/lib/cricket-utils';
import { toast } from '@/hooks/use-toast';
import Autocomplete from './Autocomplete';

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

const emptyBatting = (): BattingEntry => ({
  playerId: '',
  playerName: '',
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  dismissal: 'Not Out',
  outById: '',
});
const emptyBowling = (): BowlingEntry => ({
  playerId: '',
  playerName: '',
  overs: 0,
  maidens: 0,
  runsConceded: 0,
  wickets: 0,
  hattricks: 0,
});

const numToInput = (n: number) => (n === 0 ? '' : String(n));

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
    editingMatch?.innings1?.batting?.length ? editingMatch.innings1.batting : [emptyBatting()]
  );
  const [inn1Bowling, setInn1Bowling] = useState<BowlingEntry[]>(
    editingMatch?.innings1?.bowling?.length ? editingMatch.innings1.bowling : [emptyBowling()]
  );
  const [inn2Batting, setInn2Batting] = useState<BattingEntry[]>(
    editingMatch?.innings2?.batting?.length ? editingMatch.innings2.batting : [emptyBatting()]
  );
  const [inn2Bowling, setInn2Bowling] = useState<BowlingEntry[]>(
    editingMatch?.innings2?.bowling?.length ? editingMatch.innings2.bowling : [emptyBowling()]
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

  const inputClass =
    'w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all';
  const selectClass =
    'w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all';
  const numInputClass =
    'w-full p-2 border border-border rounded-lg focus:ring-2 focus:ring-primary/30 outline-none text-sm text-center bg-card text-foreground';
  const smallNumInputClass =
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
              className={numInputClass + ' max-w-[90px]'}
              value={numToInput(extras)}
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
                        className={numInputClass}
                        value={numToInput(b.runs)}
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
                        className={numInputClass}
                        value={numToInput(b.balls)}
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
                        className={numInputClass}
                        value={numToInput(b.fours)}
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
                        className={numInputClass}
                        value={numToInput(b.sixes)}
                        onChange={e => updateBatting(setBatting, i, 'sixes', e.target.value)}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="text-xs text-muted-foreground font-medium mb-1 block">
                        Dismissal
                      </label>
                      <select
                        className={selectClass}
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
              onClick={() => setBatting(prev => [...prev, emptyBatting()])}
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
                        className={numInputClass}
                        value={numToInput(b.overs)}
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
                        className={numInputClass}
                        value={numToInput(b.runsConceded)}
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
                        className={smallNumInputClass}
                        value={numToInput(b.wickets)}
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
                        className={smallNumInputClass}
                        value={numToInput(b.maidens)}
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
                        className={smallNumInputClass}
                        value={numToInput(b.hattricks)}
                        onChange={e => updateBowling(setBowling, i, 'hattricks', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setBowling(prev => [...prev, emptyBowling()])}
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
              className={inputClass}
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
              className={inputClass}
              value={date}
              onChange={e => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1 block">
              League
            </label>
            <select
              className={selectClass}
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
              className={selectClass}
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
              className={selectClass}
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
              className={inputClass}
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
              className={selectClass}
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
              className={selectClass}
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
              className={inputClass}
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

export default AddMatchView;
