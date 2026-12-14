import {
  PIECE_ORDER,
  PIECE_LABELS,
  ISLAND_THRESHOLDS,
} from './world';

export const TEAM_ISLAND_THRESHOLDS = [
  500,
  1000,
  1500,
  2000,
  3000,
  4000,
  5000,
  6000,
  7000,
  8000,
  9000,
  10000,
  12000,
  15000,
] as const;

export const TEAM_ISLAND_MAX_XP = 15000;

export function getTeamIslandProgress(totalXp: number) {
  const xp = Number.isFinite(totalXp)
    ? Math.max(0, totalXp)
    : 0;

  const unlocked = TEAM_ISLAND_THRESHOLDS.filter(
    (threshold) => xp >= threshold,
  ).length;

  const completed = unlocked === PIECE_ORDER.length;

  const progress = unlocked === 0
    ? 0
    : ISLAND_THRESHOLDS[unlocked - 1];

  const nextId = completed
    ? null
    : PIECE_ORDER[unlocked];

  const nextXp = completed
    ? null
    : TEAM_ISLAND_THRESHOLDS[unlocked];

  const previousXp = unlocked === 0
    ? 0
    : TEAM_ISLAND_THRESHOLDS[unlocked - 1];

  const nextPercent = completed
    ? 100
    : Math.min(
        100,
        (xp - previousXp) /
        ((nextXp ?? previousXp + 1) - previousXp) * 100,
      );

  return {
    xp,
    progress,
    unlocked,
    completed,
    nextId,
    nextName: nextId ? PIECE_LABELS[nextId] : null,
    nextXp,
    remainingXp: nextXp === null ? 0 : nextXp - xp,
    nextPercent,
    percent: Math.round(
      unlocked / PIECE_ORDER.length * 100,
    ),
    stage: xp >= 12000
      ? 3
      : xp >= 6000
        ? 2
        : xp >= 2000
          ? 1
          : 0,
  };
}
