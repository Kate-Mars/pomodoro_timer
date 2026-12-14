import { describe, expect, it } from 'vitest';

import {
  rankMembers,
  teamProgress,
  formatStudyTime,
} from './teams';

import type { TeamMember } from './teams';

const members: TeamMember[] = [
  {
    userId: '1',
    name: 'Kate',
    xp: 1000,
    weeklyXp: 200,
    minutes: 100,
    sessions: 5,
    isMe: true,
    isOwner: true,
  },
  {
    userId: '2',
    name: 'Anna',
    xp: 800,
    weeklyXp: 500,
    minutes: 80,
    sessions: 4,
    isMe: false,
    isOwner: false,
  },
];

describe('team leaderboard', () => {
  it('sorts members by total XP', () => {
    expect(rankMembers(members, 'all')[0].name)
      .toBe('Kate');
  });

  it('sorts members by weekly XP', () => {
    expect(rankMembers(members, 'week')[0].name)
      .toBe('Anna');
  });

  it('does not mutate the source array', () => {
    rankMembers(members, 'week');

    expect(members[0].name).toBe('Kate');
  });

  it('handles an empty leaderboard', () => {
    expect(rankMembers([], 'week')).toEqual([]);
  });

  it('uses deterministic ordering for equal scores', () => {
    const tied = members.map((member) => ({
      ...member,
      xp: 500,
    }));

    expect(rankMembers(tied, 'all')[0].name)
      .toBe('Anna');
  });
});

describe('team levels', () => {
  it('starts at level one', () => {
    expect(teamProgress(0)).toEqual({
      level: 1,
      current: 0,
      target: 1000,
      percent: 0,
    });
  });

  it('calculates partial level progress', () => {
    expect(teamProgress(750).percent).toBe(75);
  });

  it('unlocks level two at 1000 XP', () => {
    expect(teamProgress(1000).level).toBe(2);
  });

  it('resets progress after reaching a new level', () => {
    expect(teamProgress(1000).current).toBe(0);
  });

  it('calculates higher levels', () => {
    expect(teamProgress(3450).level).toBe(4);
    expect(teamProgress(3450).current).toBe(450);
  });
});

describe('study time formatting', () => {
  it('formats zero minutes', () => {
    expect(formatStudyTime(0)).toBe('0 мин');
  });

  it('formats minutes', () => {
    expect(formatStudyTime(25)).toBe('25 мин');
  });

  it('formats hours and minutes', () => {
    expect(formatStudyTime(125)).toBe('2 ч 5 мин');
  });
});
