import { describe, expect, it } from 'vitest';

import {
  ACHIEVEMENTS,
  WEEKLY_GOALS,
  challengeProgress,
} from './teamChallenges';

import type { TeamChallengesData } from './teams';

const data: TeamChallengesData = {
  weekStart: '2026-12-14T00:00:00Z',
  weekEnd: '2026-12-21T00:00:00Z',
  totalXp: 3500,
  totalMinutes: 350,
  totalSessions: 14,
  totalMembers: 3,
  weeklyXp: 1500,
  weeklyMinutes: 150,
  weeklySessions: 6,
  sharedSessions: 1,
  achievements: ['first_xp', 'friendship'],
  completedGoals: ['weekly_first_step'],
};

describe('team challenges', () => {
  it('defines five weekly goals', () => {
    expect(WEEKLY_GOALS).toHaveLength(5);
  });

  it('defines six permanent achievements', () => {
    expect(ACHIEVEMENTS).toHaveLength(6);
  });

  it('uses unique challenge IDs', () => {
    const ids = [
      ...WEEKLY_GOALS,
      ...ACHIEVEMENTS,
    ].map((item) => item.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('calculates partial weekly progress', () => {
    const goal = WEEKLY_GOALS.find(
      (item) => item.id === 'weekly_minutes',
    )!;

    expect(
      challengeProgress(goal, data, []).percent,
    ).toBe(50);
  });

  it('recognizes saved weekly goals', () => {
    const result = challengeProgress(
      WEEKLY_GOALS[0],
      data,
      data.completedGoals,
    );

    expect(result.completed).toBe(true);
    expect(result.percent).toBe(100);
  });

  it('does not exceed 100 percent', () => {
    const result = challengeProgress(
      WEEKLY_GOALS[0],
      { ...data, weeklySessions: 100 },
      [],
    );

    expect(result.percent).toBe(100);
  });

  it('handles negative progress', () => {
    const result = challengeProgress(
      WEEKLY_GOALS[0],
      { ...data, weeklySessions: -10 },
      [],
    );

    expect(result.percent).toBe(0);
  });

  it('handles invalid progress', () => {
    const result = challengeProgress(
      WEEKLY_GOALS[0],
      { ...data, weeklySessions: NaN },
      [],
    );

    expect(result.percent).toBe(0);
  });

  it('preserves achievements after a member leaves', () => {
    const achievement = ACHIEVEMENTS.find(
      (item) => item.id === 'friendship',
    )!;

    const result = challengeProgress(
      achievement,
      { ...data, totalMembers: 1 },
      data.achievements,
    );

    expect(result.completed).toBe(true);
    expect(result.percent).toBe(100);
  });

  it('counts shared sessions independently', () => {
    const goal = WEEKLY_GOALS.find(
      (item) => item.id === 'weekly_together',
    )!;

    const result = challengeProgress(
      goal,
      data,
      [],
    );

    expect(result.current).toBe(1);
    expect(result.completed).toBe(false);
  });

  it('requires server confirmation for completion', () => {
    const result = challengeProgress(
      WEEKLY_GOALS[0],
      data,
      [],
    );

    expect(result.completed).toBe(false);
  });
});
