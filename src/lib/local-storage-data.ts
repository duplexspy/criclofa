import type { Player, Team, League, Match, Squad } from './cricket-utils';

const STORAGE_KEY_PLAYERS = 'cricket_app_players';
const STORAGE_KEY_TEAMS = 'cricket_app_teams';
const STORAGE_KEY_LEAGUES = 'cricket_app_leagues';
const STORAGE_KEY_MATCHES = 'cricket_app_matches';
const STORAGE_KEY_SQUADS = 'cricket_app_squads';

export const INITIAL_TEAMS: Team[] = [
  { id: 'team-ind', name: 'India' },
  { id: 'team-aus', name: 'Australia' },
  { id: 'team-eng', name: 'England' },
  { id: 'team-sa', name: 'South Africa' },
];

export const INITIAL_LEAGUES: League[] = [
  { id: 'league-cwc', name: 'Cricket World Cup', seasons: ['Season 1', 'Season 2'] },
  { id: 'league-t20', name: 'Premier Cricket League', seasons: ['Season 1', 'Season 2'] },
];

export const INITIAL_PLAYERS: Player[] = [
  { id: 'player-vk', name: 'Virat Kohli' },
  { id: 'player-rs', name: 'Rohit Sharma' },
  { id: 'player-jb', name: 'Jasprit Bumrah' },
  { id: 'player-kl', name: 'KL Rahul' },
  { id: 'player-ss', name: 'Steve Smith' },
  { id: 'player-dw', name: 'David Warner' },
  { id: 'player-ms', name: 'Mitchell Starc' },
  { id: 'player-pc', name: 'Pat Cummins' },
  { id: 'player-jr', name: 'Joe Root' },
  { id: 'player-bs', name: 'Ben Stokes' },
  { id: 'player-ja', name: 'Jofra Archer' },
  { id: 'player-kr', name: 'Kagiso Rabada' },
  { id: 'player-qdk', name: 'Quinton de Kock' },
];

export const INITIAL_MATCHES: Match[] = [
  {
    id: 'match-1',
    title: 'CWC Grand Final',
    leagueId: 'league-cwc',
    season: 'Season 1',
    date: '2026-03-22',
    team1Id: 'team-ind',
    team2Id: 'team-aus',
    mvpPlayerId: 'player-vk',
    innings1: {
      battingTeamId: 'team-ind',
      extras: 12,
      batting: [
        { playerId: 'player-rs', playerName: 'Rohit Sharma', runs: 74, balls: 52, fours: 8, sixes: 3, dismissal: 'Caught', outById: 'player-ms' },
        { playerId: 'player-vk', playerName: 'Virat Kohli', runs: 86, balls: 64, fours: 7, sixes: 2, dismissal: 'Not Out', outById: '' },
        { playerId: 'player-kl', playerName: 'KL Rahul', runs: 42, balls: 28, fours: 4, sixes: 1, dismissal: 'Bowled', outById: 'player-pc' },
      ],
      bowling: [
        { playerId: 'player-ms', playerName: 'Mitchell Starc', overs: 4, maidens: 0, runsConceded: 42, wickets: 1, hattricks: 0 },
        { playerId: 'player-pc', playerName: 'Pat Cummins', overs: 4, maidens: 0, runsConceded: 38, wickets: 1, hattricks: 0 },
      ],
    },
    innings2: {
      battingTeamId: 'team-aus',
      extras: 8,
      batting: [
        { playerId: 'player-dw', playerName: 'David Warner', runs: 38, balls: 26, fours: 5, sixes: 1, dismissal: 'Caught', outById: 'player-jb' },
        { playerId: 'player-ss', playerName: 'Steve Smith', runs: 68, balls: 54, fours: 6, sixes: 1, dismissal: 'Bowled', outById: 'player-jb' },
        { playerId: 'player-ms', playerName: 'Mitchell Starc', runs: 16, balls: 12, fours: 2, sixes: 0, dismissal: 'Run Out', outById: '' },
      ],
      bowling: [
        { playerId: 'player-jb', playerName: 'Jasprit Bumrah', overs: 4, maidens: 1, runsConceded: 24, wickets: 2, hattricks: 0 },
      ],
    },
  },
  {
    id: 'match-2',
    title: 'Premier League Super Clash',
    leagueId: 'league-t20',
    season: 'Season 1',
    date: '2026-04-10',
    team1Id: 'team-eng',
    team2Id: 'team-sa',
    mvpPlayerId: 'player-bs',
    innings1: {
      battingTeamId: 'team-eng',
      extras: 6,
      batting: [
        { playerId: 'player-jr', playerName: 'Joe Root', runs: 54, balls: 42, fours: 5, sixes: 1, dismissal: 'Caught', outById: 'player-kr' },
        { playerId: 'player-bs', playerName: 'Ben Stokes', runs: 78, balls: 46, fours: 6, sixes: 4, dismissal: 'Not Out', outById: '' },
      ],
      bowling: [
        { playerId: 'player-kr', playerName: 'Kagiso Rabada', overs: 4, maidens: 0, runsConceded: 32, wickets: 1, hattricks: 0 },
      ],
    },
    innings2: {
      battingTeamId: 'team-sa',
      extras: 10,
      batting: [
        { playerId: 'player-qdk', playerName: 'Quinton de Kock', runs: 62, balls: 44, fours: 7, sixes: 2, dismissal: 'Bowled', outById: 'player-ja' },
      ],
      bowling: [
        { playerId: 'player-ja', playerName: 'Jofra Archer', overs: 4, maidens: 0, runsConceded: 28, wickets: 1, hattricks: 0 },
        { playerId: 'player-bs', playerName: 'Ben Stokes', overs: 3, maidens: 0, runsConceded: 22, wickets: 1, hattricks: 0 },
      ],
    },
  },
];

export const INITIAL_SQUADS: Squad[] = [
  { id: 'squad-1', teamId: 'team-ind', leagueId: 'league-cwc', season: 'Season 1', playerIds: ['player-vk', 'player-rs', 'player-jb', 'player-kl'] },
  { id: 'squad-2', teamId: 'team-aus', leagueId: 'league-cwc', season: 'Season 1', playerIds: ['player-ss', 'player-dw', 'player-ms', 'player-pc'] },
  { id: 'squad-3', teamId: 'team-eng', leagueId: 'league-t20', season: 'Season 1', playerIds: ['player-jr', 'player-bs', 'player-ja'] },
  { id: 'squad-4', teamId: 'team-sa', leagueId: 'league-t20', season: 'Season 1', playerIds: ['player-kr', 'player-qdk'] },
];

const loadFromStorage = <T>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const saveToStorage = <T>(key: string, data: T): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save to localStorage:', e);
  }
};

export const localDb = {
  getPlayers: (): Player[] => loadFromStorage(STORAGE_KEY_PLAYERS, INITIAL_PLAYERS),
  savePlayers: (players: Player[]) => saveToStorage(STORAGE_KEY_PLAYERS, players),

  getTeams: (): Team[] => loadFromStorage(STORAGE_KEY_TEAMS, INITIAL_TEAMS),
  saveTeams: (teams: Team[]) => saveToStorage(STORAGE_KEY_TEAMS, teams),

  getLeagues: (): League[] => loadFromStorage(STORAGE_KEY_LEAGUES, INITIAL_LEAGUES),
  saveLeagues: (leagues: League[]) => saveToStorage(STORAGE_KEY_LEAGUES, leagues),

  getMatches: (): Match[] => loadFromStorage(STORAGE_KEY_MATCHES, INITIAL_MATCHES),
  saveMatches: (matches: Match[]) => saveToStorage(STORAGE_KEY_MATCHES, matches),

  getSquads: (): Squad[] => loadFromStorage(STORAGE_KEY_SQUADS, INITIAL_SQUADS),
  saveSquads: (squads: Squad[]) => saveToStorage(STORAGE_KEY_SQUADS, squads),
};
