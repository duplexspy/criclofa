import { describe, it, expect } from 'vitest';
import { getMatchResult, calcTeamScore } from '@/lib/cricket-utils';
import type { Match } from '@/lib/cricket-utils';

const makeMatch = (over: Partial<Match>): Match => ({
  id: 'm1',
  leagueId: '',
  season: 'Season 1',
  date: '2026-01-01',
  title: 'Test Match',
  team1Id: 'team1',
  team2Id: 'team2',
  innings1: { battingTeamId: 'team1', extras: 0, batting: [], bowling: [] },
  innings2: { battingTeamId: 'team2', extras: 0, batting: [], bowling: [] },
  ...over,
});

const bat = (runs: number, out = true) => ({
  playerId: 'p1', runs, balls: runs, fours: 0, sixes: 0,
  dismissal: out ? 'Bowled' : 'Not Out', outById: '',
});

describe('getMatchResult', () => {
  it('awards the win to the team with the higher score, chasing side wins by wickets', () => {
    const match = makeMatch({
      innings1: { battingTeamId: 'team1', extras: 0, batting: [bat(100), bat(50)], bowling: [] },
      innings2: { battingTeamId: 'team2', extras: 0, batting: [bat(100), bat(50, false), bat(20, false)], bowling: [] },
    });
    const result = getMatchResult(match);
    expect(result).not.toBeNull();
    expect(result!.winnerTeamId).toBe('team2');
    expect(result!.loserTeamId).toBe('team1');
    expect(result!.marginRuns).toBe(0);
    expect(result!.marginWkts).toBe(9); // only one wicket lost
  });

  it('awards a defending-side win by runs and detects ties', () => {
    const defended = getMatchResult(makeMatch({
      innings1: { battingTeamId: 'team1', extras: 0, batting: [bat(120)], bowling: [] },
      innings2: { battingTeamId: 'team2', extras: 0, batting: [bat(100)], bowling: [] },
    }));
    expect(defended!.winnerTeamId).toBe('team1');
    expect(defended!.marginRuns).toBe(20);

    const tied = getMatchResult(makeMatch({
      innings1: { battingTeamId: 'team1', extras: 5, batting: [bat(95)], bowling: [] },
      innings2: { battingTeamId: 'team2', extras: 0, batting: [bat(100)], bowling: [] },
    }));
    expect(tied!.isTie).toBe(true);
  });

  it('returns null when no innings have runs', () => {
    expect(getMatchResult(makeMatch({}))).toBeNull();
  });

  it('calcTeamScore stays consistent with the winner logic', () => {
    const batting = [bat(50), bat(30), bat(10, false)];
    expect(calcTeamScore(batting, 10)).toBe('100/2');
  });
});
