import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy,
  Settings,
  Activity,
  User,
  Shield,
  Users,
  Swords,
  Plus,
  Download,
  Upload,
  Moon,
  Sun,
  Database,
  Copy,
  Check,
  X,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { Match } from '@/lib/cricket-utils';
import {
  usePlayers,
  useTeams,
  useLeagues,
  useMatches,
  useSquads,
  useAddPlayer,
  useAddTeam,
  useAddLeague,
  useAddMatch,
  useUpdateMatch,
  useDeleteMatch,
  useDeletePlayer,
  useDeleteTeam,
  useDeleteLeague,
  ensurePlayerByName,
  downloadBackupFile,
  exportBackupJson,
  importBackupJson,
} from '@/hooks/use-cricket-data';
import { toast } from '@/hooks/use-toast';
import DashboardView from './DashboardView';
import LeaderboardsView from './LeaderboardsView';
import AddMatchView from './AddMatchView';
import ManageView from './ManageView';
import ScorecardModal from './ScorecardModal';
import PlayerProfileView from './PlayerProfileView';
import SquadView from './SquadView';
import ComparePlayersView from './ComparePlayersView';
import CompareTeamsView from './CompareTeamsView';

type Tab = 'dashboard' | 'leaderboards' | 'addMatch' | 'manage' | 'players' | 'squads' | 'compare' | 'teams';

const THEME_KEY = 'cricscore_theme_mode';

const CricketApp: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [viewingMatchId, setViewingMatchId] = useState<string | null>(null);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [initialPlayerId, setInitialPlayerId] = useState<string | null>(null);
  const [pendingDeleteMatchId, setPendingDeleteMatchId] = useState<string | null>(null);

  // Quick Backup/Restore Modal state
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [pasteJsonText, setPasteJsonText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dark mode state (default dark for mobile comfort)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const { data: players = [], isLoading: loadingPlayers } = usePlayers();
  const { data: teams = [], isLoading: loadingTeams } = useTeams();
  const { data: leagues = [], isLoading: loadingLeagues } = useLeagues();
  const { data: matches = [], isLoading: loadingMatches } = useMatches();
  const { data: squads = [] } = useSquads();

  const addPlayerMut = useAddPlayer();
  const addTeamMut = useAddTeam();
  const addLeagueMut = useAddLeague();
  const addMatchMut = useAddMatch();
  const updateMatchMut = useUpdateMatch();
  const deleteMatchMut = useDeleteMatch();
  const deletePlayerMut = useDeletePlayer();
  const deleteTeamMut = useDeleteTeam();
  const deleteLeagueMut = useDeleteLeague();

  const refreshAllQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['players'] });
    queryClient.invalidateQueries({ queryKey: ['teams'] });
    queryClient.invalidateQueries({ queryKey: ['leagues'] });
    queryClient.invalidateQueries({ queryKey: ['matches'] });
    queryClient.invalidateQueries({ queryKey: ['squads'] });
  };

  const handleAddPlayer = async (name: string) => {
    const player = await ensurePlayerByName(name);
    queryClient.invalidateQueries({ queryKey: ['players'] });
    return player;
  };

  const handleAddMatch = async (newMatch: Match) => {
    await addMatchMut.mutateAsync(newMatch);
    setActiveTab('dashboard');
  };

  const handleUpdateMatch = async (match: Match) => {
    await updateMatchMut.mutateAsync(match);
    setEditingMatchId(null);
    setActiveTab('dashboard');
  };

  const handleDeleteMatch = (id: string) => {
    setPendingDeleteMatchId(id);
  };

  const confirmDeleteMatch = () => {
    if (pendingDeleteMatchId) {
      deleteMatchMut.mutate(pendingDeleteMatchId);
      setPendingDeleteMatchId(null);
    }
  };

  const handleEditMatch = (id: string) => {
    setEditingMatchId(id);
    setActiveTab('addMatch');
  };

  const goToPlayerProfile = (playerId: string) => {
    setInitialPlayerId(playerId);
    setActiveTab('players');
  };

  const handleTabClick = (tabId: Tab) => {
    setActiveTab(tabId);
    setEditingMatchId(null);
    if (tabId !== 'players') setInitialPlayerId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Listen for native Android file picker callback
  useEffect(() => {
    (window as any).onNativeBackupFileLoaded = (jsonText: string, mode?: 'replace' | 'merge') => {
      try {
        const effectiveMode = mode || importMode;
        const counts = importBackupJson(jsonText, effectiveMode);
        refreshAllQueries();
        toast({
          title: effectiveMode === 'replace' ? 'Data Restored' : 'Data Merged',
          description: `Loaded ${counts.matches} matches, ${counts.players} players, ${counts.teams} teams.`,
        });
        setBackupModalOpen(false);
      } catch (err: any) {
        toast({
          title: 'Import Failed',
          description: err?.message || 'Invalid backup JSON file.',
          variant: 'destructive',
        });
      }
    };
    return () => {
      delete (window as any).onNativeBackupFileLoaded;
    };
  }, [importMode]);

  const handleTriggerUpload = () => {
    if (typeof (window as any).Android?.pickBackupFile === 'function') {
      (window as any).Android.pickBackupFile(importMode);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      try {
        const content = String(event.target?.result || '');
        const counts = importBackupJson(content, importMode);
        refreshAllQueries();
        toast({
          title: importMode === 'replace' ? 'Data Restored' : 'Data Merged',
          description: `Loaded ${counts.matches} matches, ${counts.players} players, ${counts.teams} teams.`,
        });
        setBackupModalOpen(false);
      } catch (err: any) {
        toast({
          title: 'Import Failed',
          description: err?.message || 'Invalid backup JSON file.',
          variant: 'destructive',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handlePasteImport = () => {
    if (!pasteJsonText.trim()) return;
    try {
      const counts = importBackupJson(pasteJsonText.trim(), importMode);
      refreshAllQueries();
      setPasteJsonText('');
      setShowPasteBox(false);
      setBackupModalOpen(false);
      toast({
        title: importMode === 'replace' ? 'Data Restored' : 'Data Merged',
        description: `Loaded ${counts.matches} matches, ${counts.players} players, ${counts.teams} teams.`,
      });
    } catch (err: any) {
      toast({
        title: 'Import Failed',
        description: err?.message || 'Invalid JSON data.',
        variant: 'destructive',
      });
    }
  };

  const handleCopyBackup = async () => {
    const json = exportBackupJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
      toast({ title: 'Backup Copied', description: 'All stored JSON data copied to clipboard.' });
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = json;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
      toast({ title: 'Backup Copied', description: 'All stored JSON data copied to clipboard.' });
    }
  };

  const viewingMatch = viewingMatchId ? matches.find(m => m.id === viewingMatchId) : null;
  const editingMatch = editingMatchId ? matches.find(m => m.id === editingMatchId) : null;
  const isLoading = loadingPlayers || loadingTeams || loadingLeagues || loadingMatches;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Matches', icon: <Activity size={18} /> },
    { id: 'leaderboards', label: 'Leaders', icon: <Trophy size={18} /> },
    { id: 'players', label: 'Players', icon: <User size={18} /> },
    { id: 'squads', label: 'Squads', icon: <Shield size={18} /> },
    { id: 'compare', label: 'Compare', icon: <Users size={18} /> },
    { id: 'teams', label: 'Teams', icon: <Swords size={18} /> },
    { id: 'manage', label: 'Data & Manage', icon: <Settings size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-background pb-36 sm:pb-16 select-none">
      {/* Mobile-First Sticky App Header with Safe-Area Padding */}
      <header className="cricket-gradient shadow-lg sticky top-0 z-40 pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-6xl mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div
            className="flex items-center space-x-2.5 cursor-pointer"
            onClick={() => handleTabClick('dashboard')}
          >
            <img
              src="./logo.png"
              alt="Cricket logo"
              className="w-9 h-9 rounded-xl object-contain shadow-md shrink-0"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-extrabold text-primary-foreground tracking-tight leading-none">
                  Cricket
                </h1>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-primary-foreground/15 text-primary-foreground/90">
                  🦗
                </span>
              </div>
              <p className="text-[11px] text-primary-foreground/70 font-medium mt-0.5">
                {matches.length} Matches • {players.length} Players
              </p>
            </div>
          </div>

          {/* Quick Actions in Header (Backup/Restore + Theme + Desktop Nav) */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setBackupModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground text-xs font-semibold transition-all active:scale-95"
              title="Download or Upload Data Backup"
            >
              <Database size={15} />
              <span className="hidden xs:inline">Backup</span>
            </button>

            <button
              onClick={() => setDarkMode(d => !d)}
              className="p-2 rounded-xl bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground transition-all active:scale-95"
              title="Toggle Dark/Light Theme"
              aria-label="Toggle Theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <nav className="hidden lg:flex space-x-1 bg-primary-foreground/10 rounded-xl p-1 ml-2">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => handleTabClick(tab.id)}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? 'bg-primary-foreground text-foreground shadow-sm'
                      : 'text-primary-foreground/75 hover:text-primary-foreground hover:bg-primary-foreground/10'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-3.5 py-4 sm:px-4 sm:py-6">
        {isLoading ? (
          <div className="text-center py-20">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-muted-foreground">Loading local data...</p>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                matches={matches}
                teams={teams}
                leagues={leagues}
                onAddMatch={() => {
                  setEditingMatchId(null);
                  setActiveTab('addMatch');
                }}
                onViewMatch={setViewingMatchId}
                onDeleteMatch={handleDeleteMatch}
                onEditMatch={handleEditMatch}
                onOpenBackup={() => setBackupModalOpen(true)}
              />
            )}
            {activeTab === 'leaderboards' && (
              <LeaderboardsView
                matches={matches}
                players={players}
                leagues={leagues}
                teams={teams}
                onSelectPlayer={goToPlayerProfile}
              />
            )}
            {activeTab === 'players' && (
              <PlayerProfileView
                matches={matches}
                players={players}
                leagues={leagues}
                teams={teams}
                initialPlayerId={initialPlayerId}
                onClearInitial={() => setInitialPlayerId(null)}
              />
            )}
            {activeTab === 'squads' && (
              <SquadView
                teams={teams}
                players={players}
                leagues={leagues}
                matches={matches}
                onSelectPlayer={goToPlayerProfile}
              />
            )}
            {activeTab === 'compare' && (
              <ComparePlayersView
                matches={matches}
                players={players}
                leagues={leagues}
                onSelectPlayer={goToPlayerProfile}
              />
            )}
            {activeTab === 'teams' && (
              <CompareTeamsView
                matches={matches}
                teams={teams}
                players={players}
                leagues={leagues}
                onSelectPlayer={goToPlayerProfile}
              />
            )}
            {activeTab === 'addMatch' && (
              <AddMatchView
                players={players}
                teams={teams}
                leagues={leagues}
                onAddMatch={handleAddMatch}
                onUpdateMatch={handleUpdateMatch}
                onAddPlayer={handleAddPlayer}
                onBack={() => {
                  setEditingMatchId(null);
                  setActiveTab('dashboard');
                }}
                onAddTeam={name => addTeamMut.mutateAsync(name)}
                onAddLeague={name => addLeagueMut.mutateAsync(name)}
                editingMatch={editingMatch}
              />
            )}
            {activeTab === 'manage' && (
              <ManageView
                players={players}
                teams={teams}
                leagues={leagues}
                matchesCount={matches.length}
                squadsCount={squads.length}
                onAddPlayer={name => addPlayerMut.mutate(name)}
                onAddTeam={name => addTeamMut.mutate(name)}
                onAddLeague={name => addLeagueMut.mutate(name)}
                onDeletePlayer={id => deletePlayerMut.mutate(id)}
                onDeleteTeam={id => deleteTeamMut.mutate(id)}
                onDeleteLeague={id => deleteLeagueMut.mutate(id)}
                onDataChanged={refreshAllQueries}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar Elevated Above System Navigation */}
      <nav
        className="lg:hidden fixed left-2 right-2 max-w-xl mx-auto z-40 bg-card/95 backdrop-blur-md border border-border shadow-2xl rounded-2xl p-1"
        style={{
          bottom: 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 16px))',
        }}
      >
        <div className="flex items-center justify-around overflow-x-auto no-scrollbar">
          {tabs.slice(0, 3).map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.id)}
                className={`flex-1 min-w-[40px] flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-semibold transition-all active:scale-95 ${
                  active ? 'text-primary bg-primary/10 font-bold' : 'text-muted-foreground'
                }`}
              >
                {tab.icon}
                <span className="mt-0.5 truncate">{tab.label}</span>
              </button>
            );
          })}

          {/* Center Quick Add Match Button */}
          <button
            onClick={() => {
              setEditingMatchId(null);
              setActiveTab('addMatch');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`mx-0.5 w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg transition-all active:scale-90 shrink-0 ${
              activeTab === 'addMatch'
                ? 'gold-gradient text-slate-900 ring-2 ring-accent'
                : 'cricket-gradient text-primary-foreground'
            }`}
            title="Add Match"
          >
            <Plus size={20} />
          </button>

          {tabs.slice(3).map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.id)}
                className={`flex-1 min-w-[40px] flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-semibold transition-all active:scale-95 ${
                  active ? 'text-primary bg-primary/10 font-bold' : 'text-muted-foreground'
                }`}
              >
                {tab.icon}
                <span className="mt-0.5 truncate">{tab.id === 'manage' ? 'Manage' : tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Scorecard Modal */}
      {viewingMatch && (
        <ScorecardModal
          match={viewingMatch}
          players={players}
          teams={teams}
          leagues={leagues}
          onClose={() => setViewingMatchId(null)}
        />
      )}

      {/* Delete Match Confirmation Modal */}
      {pendingDeleteMatchId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingDeleteMatchId(null)}
        >
          <div
            className="bg-card border border-border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-destructive/15 text-destructive flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="font-bold text-foreground text-base">Delete Match Scorecard?</h3>
                <p className="text-xs text-muted-foreground">
                  This will remove the match from your device storage.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setPendingDeleteMatchId(null)}
                className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteMatch}
                className="px-4 py-2 rounded-xl bg-destructive text-destructive-foreground text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Backup & Restore Modal */}
      {backupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBackupModalOpen(false)}
        >
          <div
            className="bg-card w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-border overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="cricket-gradient p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database size={18} className="text-accent" />
                <h3 className="font-bold text-primary-foreground text-base">
                  Local Data Backup & Restore
                </h3>
              </div>
              <button
                onClick={() => setBackupModalOpen(false)}
                className="p-1.5 rounded-lg text-primary-foreground/80 hover:bg-primary-foreground/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-4 gap-2 text-center bg-muted/40 p-3 rounded-xl border border-border">
                <div>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground">Matches</p>
                  <p className="text-base font-extrabold text-foreground">{matches.length}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground">Players</p>
                  <p className="text-base font-extrabold text-foreground">{players.length}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground">Teams</p>
                  <p className="text-base font-extrabold text-foreground">{teams.length}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground">Squads</p>
                  <p className="text-base font-extrabold text-foreground">{squads.length}</p>
                </div>
              </div>

              {/* Download Section */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  1. Export / Download All Data
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={downloadBackupFile}
                    className="flex-1 py-3 px-4 cricket-gradient text-primary-foreground rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                  >
                    <Download size={16} /> Download Backup (.json)
                  </button>
                  <button
                    onClick={handleCopyBackup}
                    className="py-3 px-3 bg-muted hover:bg-muted/80 text-foreground rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 border border-border"
                    title="Copy JSON to Clipboard"
                  >
                    {copiedJson ? <Check size={15} className="text-primary" /> : <Copy size={15} />}
                    <span>{copiedJson ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Upload / Restore Section */}
              <div className="space-y-2.5 pt-2 border-t border-border">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  2. Upload / Restore Previous Data
                </p>

                <div className="flex bg-muted p-1 rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setImportMode('merge')}
                    className={`flex-1 py-1.5 rounded-lg transition-all ${
                      importMode === 'merge'
                        ? 'bg-card text-primary shadow-sm'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Merge with Current
                  </button>
                  <button
                    onClick={() => setImportMode('replace')}
                    className={`flex-1 py-1.5 rounded-lg transition-all ${
                      importMode === 'replace'
                        ? 'bg-card text-destructive shadow-sm'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Replace All Data
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleFileUpload}
                />

                <div className="flex gap-2">
                  <button
                    onClick={handleTriggerUpload}
                    className="flex-1 py-3 px-4 bg-primary text-primary-foreground rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                  >
                    <Upload size={16} /> Upload Backup File (.json)
                  </button>
                  <button
                    onClick={() => setShowPasteBox(v => !v)}
                    className="py-3 px-3 bg-muted hover:bg-muted/80 text-foreground rounded-xl font-semibold text-xs border border-border"
                  >
                    Paste JSON
                  </button>
                </div>

                {showPasteBox && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={pasteJsonText}
                      onChange={e => setPasteJsonText(e.target.value)}
                      placeholder="Paste your Cricket backup JSON here..."
                      className="w-full h-28 p-2.5 text-xs font-mono bg-background border border-border rounded-xl text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <button
                      onClick={handlePasteImport}
                      className="w-full py-2.5 bg-accent text-accent-foreground rounded-xl text-xs font-bold"
                    >
                      Restore from Pasted JSON
                    </button>
                  </div>
                )}

                {importMode === 'replace' && (
                  <p className="text-[11px] text-destructive flex items-center gap-1">
                    <AlertTriangle size={12} /> Replace mode overwrites current data on this device.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CricketApp;
