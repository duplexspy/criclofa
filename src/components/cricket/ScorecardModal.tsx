import React from 'react';
import { X, Award } from 'lucide-react';
import type { Match, Player, Team, League, Innings } from '@/lib/cricket-utils';
import { calcTeamScore, getBatSR, getBowlEcon, oversToBalls } from '@/lib/cricket-utils';

interface ScorecardModalProps {
  match: Match;
  players: Player[];
  teams: Team[];
  leagues: League[];
  onClose: () => void;
}

const ScorecardModal: React.FC<ScorecardModalProps> = ({ match, players, teams, leagues, onClose }) => {
  const leagueName = leagues.find(l => l.id === match.leagueId)?.name;
  const mvpName = match.mvpPlayerId ? players.find(p => p.id === match.mvpPlayerId)?.name : null;

  const renderInnings = (innings: Innings) => {
    if (!innings || (innings.batting.length === 0 && innings.bowling.length === 0)) return null;
    const batTeamName = teams.find(t => t.id === innings.battingTeamId)?.name || 'Unknown Team';

    return (
      <div className="mb-6 border border-border rounded-xl overflow-hidden">
        <div className="cricket-gradient p-4 flex justify-between items-center">
          <h3 className="text-lg font-bold text-primary-foreground">{batTeamName} Innings</h3>
          <span className="font-bold gold-gradient text-foreground px-4 py-1.5 rounded-full text-sm shadow-sm">
            {calcTeamScore(innings.batting, innings.extras)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground border-b border-border text-xs uppercase tracking-wider">
                <th className="p-3 pl-4 font-semibold">#</th>
                <th className="p-3 font-semibold">Batter</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold text-right">R</th>
                <th className="p-3 font-semibold text-right">B</th>
                <th className="p-3 font-semibold text-right">4s</th>
                <th className="p-3 font-semibold text-right">6s</th>
                <th className="p-3 font-semibold text-right pr-4">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {innings.batting.map((b, i) => {
                const batterName = players.find(p => p.id === b.playerId)?.name || 'Unknown';
                const outByName = players.find(p => p.id === b.outById)?.name || '';
                const sr = getBatSR(b.runs, b.balls);
                const isMvp = match.mvpPlayerId === b.playerId;
                return (
                  <tr key={i} className={`transition-colors ${isMvp ? 'bg-accent/15 hover:bg-accent/20' : 'bg-card hover:bg-muted/50'}`}>
                    <td className="p-3 pl-4 text-muted-foreground">{i + 1}</td>
                    <td className="p-3 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        {isMvp && <Award size={14} className="text-accent shrink-0" />}
                        <span>{batterName}</span>
                        {isMvp && <span className="text-[10px] bg-accent text-accent-foreground px-1.5 py-0.5 rounded-full font-bold">MVP</span>}
                      </div>
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {b.dismissal === 'Not Out' ? <span className="text-primary font-semibold">Not Out</span> :
                        `${b.dismissal} ${outByName ? `(b. ${outByName})` : ''}`}
                    </td>
                    <td className="p-3 font-bold text-right text-foreground">{b.runs}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.balls}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.fours}</td>
                    <td className="p-3 text-right text-muted-foreground">{b.sixes}</td>
                    <td className="p-3 text-right text-muted-foreground pr-4">{sr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {innings.extras > 0 && (
          <div className="px-4 py-2 bg-accent/10 border-t border-border text-sm font-medium text-foreground">
            Extras: <span className="font-bold">{innings.extras}</span>
          </div>
        )}

        {innings.bowling.length > 0 && (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground border-b border-border text-xs uppercase tracking-wider">
                  <th className="p-3 font-semibold pl-4">Bowler</th>
                  <th className="p-3 font-semibold text-right">O</th>
                  <th className="p-3 font-semibold text-right">M</th>
                  <th className="p-3 font-semibold text-right">R</th>
                  <th className="p-3 font-semibold text-right">W</th>
                  <th className="p-3 font-semibold text-right pr-4">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {innings.bowling.map((b, i) => {
                  const bowlerName = players.find(p => p.id === b.playerId)?.name || 'Unknown';
                  const econ = getBowlEcon(b.runsConceded, oversToBalls(b.overs));
                  const isMvp = match.mvpPlayerId === b.playerId;
                  return (
                    <tr key={i} className={`transition-colors ${isMvp ? 'bg-accent/15 hover:bg-accent/20' : 'bg-card hover:bg-muted/50'}`}>
                      <td className="p-3 font-medium text-foreground pl-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isMvp && <Award size={14} className="text-accent shrink-0" />}
                          <span>{bowlerName}</span>
                          {isMvp && <span className="text-[10px] bg-accent text-accent-foreground px-1.5 py-0.5 rounded-full font-bold">MVP</span>}
                          {b.hattricks > 0 && <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-bold">Hat-trick!</span>}
                        </div>
                      </td>
                      <td className="p-3 text-right text-muted-foreground">{b.overs}</td>
                      <td className="p-3 text-right text-muted-foreground">{b.maidens}</td>
                      <td className="p-3 text-right text-muted-foreground">{b.runsConceded}</td>
                      <td className="p-3 font-bold text-right text-foreground">{b.wickets}</td>
                      <td className="p-3 text-right text-muted-foreground pr-4">{econ}</td>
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

  return (
    <div className="fixed inset-0 bg-foreground/60 backdrop-blur-sm z-50 flex justify-center items-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-border" onClick={e => e.stopPropagation()}>
        <div className="cricket-gradient p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-primary-foreground">{match.title}</h2>
            <p className="text-sm text-primary-foreground/70">{leagueName} • {match.season} • {match.date}</p>
          </div>
          <button onClick={onClose} className="p-2 text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 rounded-full transition-colors">
            <X size={24} />
          </button>
        </div>
        {mvpName && (
          <div className="px-6 py-3 bg-accent/15 border-b border-border flex items-center gap-2">
            <Award size={18} className="text-accent" />
            <span className="text-sm text-foreground"><b>Player of the Match:</b> {mvpName}</span>
          </div>
        )}
        <div className="p-6 overflow-y-auto">
          {renderInnings(match.innings1)}
          {renderInnings(match.innings2)}
        </div>
      </div>
    </div>
  );
};

export default ScorecardModal;
