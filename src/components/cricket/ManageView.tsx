import React, { useState, useRef } from 'react';
import {
  Plus,
  Trash2,
  Users,
  Shield,
  Trophy,
  Download,
  Upload,
  Database,
  Copy,
  Check,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import type { Player, Team, League } from '@/lib/cricket-utils';
import {
  downloadBackupFile,
  exportBackupJson,
  importBackupJson,
  clearLocalDb,
  resetLocalDb,
} from '@/hooks/use-cricket-data';
import { toast } from '@/hooks/use-toast';

interface ManageViewProps {
  players: Player[];
  teams: Team[];
  leagues: League[];
  matchesCount?: number;
  squadsCount?: number;
  onAddPlayer: (name: string) => void;
  onAddTeam: (name: string) => void;
  onAddLeague: (name: string) => void;
  onDeletePlayer: (id: string) => void;
  onDeleteTeam: (id: string) => void;
  onDeleteLeague: (id: string) => void;
  onDataChanged?: () => void;
}

const Section = ({
  title,
  icon,
  items,
  onAdd,
  onDelete,
  inputVal,
  setInputVal,
  placeholder,
}: any) => {
  const inputClass =
    'flex-1 p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-background text-foreground transition-all';

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
        <h3 className="font-bold text-foreground flex items-center text-base">
          {icon} {title}
        </h3>
        <span className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-0.5 rounded-full">
          {items.length}
        </span>
      </div>
      <div className="p-4">
        <div className="flex gap-2 mb-3">
          <input
            className={inputClass}
            placeholder={placeholder}
            value={inputVal}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputVal(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'Enter') onAdd();
            }}
          />
          <button
            onClick={onAdd}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center shrink-0"
          >
            <Plus size={16} className="mr-1" /> Add
          </button>
        </div>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">None added yet.</p>
          ) : (
            items.map((item: any) => (
              <div
                key={item.id}
                className="flex justify-between items-center p-2.5 px-3 bg-muted/30 rounded-xl border border-border/50"
              >
                <span className="text-sm font-medium text-foreground truncate">{item.name}</span>
                <button
                  onClick={() => onDelete(item.id)}
                  className="p-1.5 text-destructive hover:bg-destructive/15 rounded-lg transition-all shrink-0"
                  title="Delete"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const ManageView: React.FC<ManageViewProps> = ({
  players,
  teams,
  leagues,
  matchesCount = 0,
  squadsCount = 0,
  onAddPlayer,
  onAddTeam,
  onAddLeague,
  onDeletePlayer,
  onDeleteTeam,
  onDeleteLeague,
  onDataChanged,
}) => {
  const [newPlayer, setNewPlayer] = useState('');
  const [newTeam, setNewTeam] = useState('');
  const [newLeague, setNewLeague] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [pasteJson, setPasteJson] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (window as any).onNativeBackupFileLoaded = (text: string, mode?: 'replace' | 'merge') => {
      try {
        const effectiveMode = mode || importMode;
        const counts = importBackupJson(text, effectiveMode);
        onDataChanged?.();
        toast({
          title: effectiveMode === 'replace' ? 'Backup Restored' : 'Backup Merged',
          description: `${counts.matches} matches, ${counts.players} players, ${counts.teams} teams loaded.`,
        });
      } catch (err: any) {
        toast({
          title: 'Upload Failed',
          description: err?.message || 'Invalid backup file.',
          variant: 'destructive',
        });
      }
    };
    return () => {
      delete (window as any).onNativeBackupFileLoaded;
    };
  }, [importMode, onDataChanged]);

  const handleTriggerUpload = () => {
    if (typeof (window as any).Android?.pickBackupFile === 'function') {
      (window as any).Android.pickBackupFile(importMode);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = String(ev.target?.result || '');
        const counts = importBackupJson(text, importMode);
        onDataChanged?.();
        toast({
          title: importMode === 'replace' ? 'Backup Restored' : 'Backup Merged',
          description: `${counts.matches} matches, ${counts.players} players, ${counts.teams} teams loaded.`,
        });
      } catch (err: any) {
        toast({
          title: 'Upload Failed',
          description: err?.message || 'Invalid backup file.',
          variant: 'destructive',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handlePasteRestore = () => {
    if (!pasteJson.trim()) return;
    try {
      const counts = importBackupJson(pasteJson.trim(), importMode);
      onDataChanged?.();
      setPasteJson('');
      setShowPaste(false);
      toast({
        title: importMode === 'replace' ? 'Backup Restored' : 'Backup Merged',
        description: `${counts.matches} matches, ${counts.players} players, ${counts.teams} teams loaded.`,
      });
    } catch (err: any) {
      toast({
        title: 'Restore Failed',
        description: err?.message || 'Invalid JSON data.',
        variant: 'destructive',
      });
    }
  };

  const handleCopyJson = async () => {
    const json = exportBackupJson();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = json;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Copied to Clipboard', description: 'Backup JSON copied.' });
  };

  const handleClearAll = () => {
    clearLocalDb();
    onDataChanged?.();
    setConfirmClear(false);
    toast({ title: 'All Data Cleared', description: 'Local storage has been reset.' });
  };

  const handleResetSample = () => {
    resetLocalDb();
    onDataChanged?.();
    toast({ title: 'Sample Data Restored', description: 'Pre-loaded tournament, matches, and player stats.' });
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Data & Manage</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          All data is stored 100% locally on your device. Download a backup anytime or restore previous data.
        </p>
      </div>

      {/* Local Storage Backup & Restore Card */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="cricket-gradient p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database size={20} className="text-accent" />
            <div>
              <h3 className="font-bold text-primary-foreground text-base">
                Backup & Restore (Local Storage)
              </h3>
              <p className="text-xs text-primary-foreground/75">
                Download all stored data at once or upload previous backup JSON
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Storage Summary */}
          <div className="grid grid-cols-5 gap-2 text-center bg-muted/40 p-3 rounded-xl border border-border">
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Matches</p>
              <p className="text-sm font-extrabold text-foreground">{matchesCount}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Players</p>
              <p className="text-sm font-extrabold text-foreground">{players.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Teams</p>
              <p className="text-sm font-extrabold text-foreground">{teams.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Leagues</p>
              <p className="text-sm font-extrabold text-foreground">{leagues.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Squads</p>
              <p className="text-sm font-extrabold text-foreground">{squadsCount}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Download All Data */}
            <div className="p-4 rounded-xl bg-muted/25 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  Download Stored Data
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Exports all matches, scorecards, players, teams, leagues, and squads into a single JSON file.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={downloadBackupFile}
                  className="flex-1 py-2.5 px-3 cricket-gradient text-primary-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <Download size={15} /> Download All Data (.json)
                </button>
                <button
                  onClick={handleCopyJson}
                  className="py-2.5 px-3 bg-card hover:bg-muted text-foreground rounded-xl text-xs font-semibold border border-border flex items-center gap-1"
                >
                  {copied ? <Check size={14} className="text-primary" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Upload Previous Data */}
            <div className="p-4 rounded-xl bg-muted/25 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-accent">
                  Upload Previous Data
                </span>
                <div className="flex bg-muted p-0.5 rounded-lg text-[11px] font-semibold">
                  <button
                    onClick={() => setImportMode('merge')}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      importMode === 'merge' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    Merge
                  </button>
                  <button
                    onClick={() => setImportMode('replace')}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      importMode === 'replace'
                        ? 'bg-card text-destructive shadow-sm'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Replace
                  </button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Select a previously downloaded <code className="text-foreground">.json</code> backup file or paste JSON text.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleTriggerUpload}
                  className="flex-1 py-2.5 px-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <Upload size={15} /> Upload Backup (.json)
                </button>
                <button
                  onClick={() => setShowPaste(p => !p)}
                  className="py-2.5 px-3 bg-card hover:bg-muted text-foreground rounded-xl text-xs font-semibold border border-border"
                >
                  Paste JSON
                </button>
              </div>

              {showPaste && (
                <div className="space-y-2 pt-1">
                  <textarea
                    value={pasteJson}
                    onChange={e => setPasteJson(e.target.value)}
                    placeholder="Paste backup JSON content here..."
                    className="w-full h-24 p-2 text-xs font-mono bg-background border border-border rounded-xl text-foreground outline-none"
                  />
                  <button
                    onClick={handlePasteRestore}
                    className="w-full py-2 bg-accent text-accent-foreground rounded-xl text-xs font-bold"
                  >
                    Import Pasted Data
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Reset / Clear Option */}
          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={handleResetSample}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <RotateCcw size={12} /> Restore Sample Tournament Data
            </button>
            {!confirmClear ? (
              <button
                onClick={() => setConfirmClear(true)}
                className="text-xs font-semibold text-destructive hover:underline flex items-center gap-1"
              >
                <RotateCcw size={12} /> Clear All Local Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-destructive font-semibold flex items-center gap-1">
                  <AlertTriangle size={12} /> Confirm wipe?
                </span>
                <button
                  onClick={handleClearAll}
                  className="px-2.5 py-1 bg-destructive text-destructive-foreground rounded-lg text-xs font-bold"
                >
                  Yes, Wipe
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 bg-muted text-foreground rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Manage Entities Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Section
          title="Players"
          icon={<Users size={18} className="mr-2 text-primary" />}
          items={players}
          onAdd={() => {
            if (newPlayer.trim()) {
              onAddPlayer(newPlayer.trim());
              setNewPlayer('');
            }
          }}
          onDelete={onDeletePlayer}
          inputVal={newPlayer}
          setInputVal={setNewPlayer}
          placeholder="Player name"
        />
        <Section
          title="Teams"
          icon={<Shield size={18} className="mr-2 text-primary" />}
          items={teams}
          onAdd={() => {
            if (newTeam.trim()) {
              onAddTeam(newTeam.trim());
              setNewTeam('');
            }
          }}
          onDelete={onDeleteTeam}
          inputVal={newTeam}
          setInputVal={setNewTeam}
          placeholder="Team name"
        />
        <Section
          title="Leagues"
          icon={<Trophy size={18} className="mr-2 text-primary" />}
          items={leagues}
          onAdd={() => {
            if (newLeague.trim()) {
              onAddLeague(newLeague.trim());
              setNewLeague('');
            }
          }}
          onDelete={onDeleteLeague}
          inputVal={newLeague}
          setInputVal={setNewLeague}
          placeholder="League name"
        />
      </div>
    </div>
  );
};

export default ManageView;
