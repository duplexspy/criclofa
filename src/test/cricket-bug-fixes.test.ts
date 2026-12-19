import { describe, it, expect } from 'vitest';
import { oversToBalls, ballsToOvers, getMatchResult } from '@/lib/cricket-utils';
import { computeTeamStats } from '@/lib/team-stats';
import type { Match } from '@/lib/cricket-utils';

describe('cricket overs calculation', () => {
  it('correctly converts overs to balls and back for fractional overs', () => {
    // 3.5 overs (23 balls) and 2.5 overs (17 balls) should equal 40 balls = 6.4 overs
    const spell1Balls = oversToBalls(3.5);
    const spell2Balls = oversToBalls(2.5);
    expect(spell1Balls).toBe(23);
    expect(spell2Balls).toBe(17);

    const totalBalls = spell1Balls + spell2Balls;
    expect(totalBalls).toBe(40);
    expect(ballsToOvers(totalBalls)).toBe('6.4');

    // Float addition 3.5 + 2.5 would have been 6.0 (36 balls), losing 4 balls!
    expect(3.5 + 2.5).toBe(6.0);
    expect(ballsToOvers(totalBalls)).not.toBe('6.0');
  });
});

describe('getMatchResult margin safety', () => {
  it('clamps margin wickets to non-negative', () => {
    const match: Match = {
      id: 'm1',
      leagueId: 'l1',
      season: 'Season 1',
      date: '2026-01-01',
      title: 'Final',
      team1Id: 't1',
      team2Id: 't2',
      innings1: {
        battingTeamId: 't1', extras: 0,
        batting: [{ playerId: 'p1', runs: 100, balls: 60, fours: 5, sixes: 2, dismissal: 'Bowled', outById: '' }],
        bowling: [],
      },
      innings2: {
        battingTeamId: 't2', extras: 0,
        batting: [
          { playerId: 'p2', runs: 105, balls: 50, fours: 6, sixes: 3, dismissal: 'Not Out', outById: '' },
        ],
        bowling: [],
      },
    };
    const res = getMatchResult(match);
    expect(res).not.toBeNull();
    expect(res!.winnerTeamId).toBe('t2');
    expect(res!.marginWkts).toBe(10);
  });
});

describe('undefeated teams', () => {
  it('identifies undefeated team with 0 losses', () => {
    const match: Match = {
      id: 'm1', leagueId: 'l1', season: 'Season 1', date: '2026-01-01', title: 'T',
      team1Id: 't1', team2Id: 't2',
      innings1: { battingTeamId: 't1', extras: 0, batting: [{ playerId: 'p1', runs: 120, balls: 60, fours: 5, sixes: 2, dismissal: 'Not Out', outById: '' }], bowling: [] },
      innings2: { battingTeamId: 't2', extras: 0, batting: [{ playerId: 'p2', runs: 80, balls: 60, fours: 2, sixes: 1, dismissal: 'Bowled', outById: '' }], bowling: [] },
    };
    const s1 = computeTeamStats([match], 't1');
    expect(s1.wins).toBe(1);
    expect(s1.losses).toBe(0);
    expect(s1.winPct).toBe(100);
  });
});
