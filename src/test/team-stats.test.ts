import { describe, it, expect } from 'vitest';
import { computeTeamStats, buildAutoSquads, getMatchPlayerTeams } from '@/lib/team-stats';
import type { Match, BattingEntry, BowlingEntry } from '@/lib/cricket-utils';

const bat = (pid: string, runs: number, out = true, fours = 0, sixes = 0): BattingEntry => ({
  playerId: pid, runs, balls: runs, fours, sixes, dismissal: out ? 'Bowled' : 'Not Out', outById: '',
});
const bowl = (pid: string, overs: number, runs: number, wkts: number): BowlingEntry => ({
  playerId: pid, overs, maidens: 0, runsConceded: runs, wickets: wkts, hattricks: 0,
});

const makeMatch = (over: Partial<Match>): Match => ({
  id: 'm', leagueId: '', season: 'Season 1', date: '2026-01-01', title: 'T',
  team1Id: 't1', team2Id: 't2',
  innings1: { battingTeamId: 't1', extras: 0, batting: [], bowling: [] },
  innings2: { battingTeamId: 't2', extras: 0, batting: [], bowling: [] },
  ...over,
});

describe('computeTeamStats', () => {
  it('counts wins, margins and streaks across matches', () => {
    const matches = [
      // Match 1: team1 bats first, 200 all out; team2 150 -> team1 win by 50 runs
      makeMatch({
        id: 'm1', date: '2026-01-01',
        innings1: { battingTeamId: 't1', extras: 0, batting: [bat('p1', 100), bat('p2', 80)], bowling: [bowl('p3', 4, 50, 2)] },
        innings2: { battingTeamId: 't2', extras: 0, batting: [bat('p3', 90), bat('p4', 40)], bowling: [bowl('p1', 4, 60, 3)] },
      }),
      // Match 2: team1 bats first 120; team2 chases 125/2 -> team2 win by 8 wickets
      makeMatch({
        id: 'm2', date: '2026-01-02',
        innings1: { battingTeamId: 't1', extras: 0, batting: [bat('p1', 60), bat('p2', 40)], bowling: [bowl('p3', 3, 40, 2)] },
        innings2: { battingTeamId: 't2', extras: 5, batting: [bat('p3', 70, false), bat('p4', 50, false)], bowling: [bowl('p1', 4, 60, 1)] },
      }),
    ];
    const t1 = computeTeamStats(matches, 't1');
    expect(t1.matches).toBe(2);
    expect(t1.wins).toBe(1);
    expect(t1.losses).toBe(1);
    expect(t1.winPct).toBeCloseTo(50);
    expect(t1.biggestWinRuns).toBe(50);
    expect(t1.runsScored).toBe(280);
    expect(t1.wicketsTaken).toBe(4);
    // p1: 100 (counts as a 100) + 60 (50); p2: 80 (50) + 40
    expect(t1.fifties).toBe(2);
    expect(t1.hundreds).toBe(1);

    const t2 = computeTeamStats(matches, 't2');
    expect(t2.wins).toBe(1);
    expect(t2.biggestWinWkts).toBe(10); // chase lost no wickets
    expect(t2.runsConceded).toBe(280); // 180 (match 1) + 100 (match 2)
    expect(t2.batSr).toBeCloseTo((210 + 110) / (210 + 110) * 100); // runs==balls in fixture
  });
});

describe('getMatchPlayerTeams + buildAutoSquads', () => {
  const match = makeMatch({
    id: 'm1',
    innings1: { battingTeamId: 't1', extras: 0, batting: [bat('p1', 10), bat('p2', 5)], bowling: [bowl('p3', 2, 10, 1)] },
    innings2: { battingTeamId: 't2', extras: 0, batting: [bat('p3', 20, false), bat('p4', 8, false)], bowling: [bowl('p1', 2, 20, 1)] },
  });

  it('maps each player to the team they turned out for', () => {
    const pt = getMatchPlayerTeams(match);
    expect(pt['p1']).toBe('t1');
    expect(pt['p2']).toBe('t1');
    expect(pt['p3']).toBe('t2'); // batted for t2 (bowling in inn1 ignored once set)
    expect(pt['p4']).toBe('t2');
  });

  it('builds one squad per team+season from match participation', () => {
    const squads = buildAutoSquads([match]);
    expect(squads).toHaveLength(2); // one entry per team for the season
  });

  it('collects batters and bowlers of each side', () => {
    const squads = buildAutoSquads([match]);
    const t1 = squads.find(s => s.teamId === 't1');
    const t2 = squads.find(s => s.teamId === 't2');
    expect(t1!.playerIds.sort()).toEqual(['p1', 'p2']); // p1 batted + bowled for t1
    expect(t2!.playerIds.sort()).toEqual(['p3', 'p4']);
  });
});
