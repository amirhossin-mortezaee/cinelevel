export const POINTS_MOVIE = 50;
export const POINTS_EPISODE = 10;
export const POINTS_REWATCH = 15;

export const LEVEL_TITLES = [
  'تازه‌کار',
  'بینندهٔ کنجکاو',
  'طرفدار',
  'سینمادوست',
  'سریال‌باز',
  'منتقد آماتور',
  'کارشناس فیلم',
  'استاد سینما',
  'افسانهٔ نقره‌ای',
  'افسانهٔ طلایی',
] as const;

export const LEVEL_EMOJIS = ['🌱', '👀', '🍿', '🎬', '📺', '✍️', '🎞️', '🏆', '🥈', '👑'] as const;

/**
 * XP needed (cumulative) to REACH the given level.
 * Level 1 starts at 0. Each level-up needs 50 more XP than the previous one:
 * L2: 100, L3: 250, L4: 450, L5: 700, L6: 1000, ...
 */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return 25 * (level - 1) * (level + 2);
}

export interface LevelInfo {
  level: number;
  title: string;
  emoji: string;
  xp: number;
  /** Cumulative XP at which this level started. */
  currentStart: number;
  /** Cumulative XP needed for the next level. */
  nextAt: number;
  /** XP earned inside the current level. */
  gainedInLevel: number;
  /** XP span of the current level. */
  span: number;
  /** 0..1 progress towards the next level. */
  progress: number;
  /** XP still needed for the next level. */
  remaining: number;
}

export function levelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.round(xp || 0));
  let level = 1;
  while (xpForLevel(level + 1) <= safeXp && level < 999) level++;
  const currentStart = xpForLevel(level);
  const nextAt = xpForLevel(level + 1);
  const span = nextAt - currentStart;
  const gainedInLevel = safeXp - currentStart;
  const idx = Math.min(level, LEVEL_TITLES.length) - 1;
  return {
    level,
    title: LEVEL_TITLES[idx],
    emoji: LEVEL_EMOJIS[idx],
    xp: safeXp,
    currentStart,
    nextAt,
    gainedInLevel,
    span,
    progress: span > 0 ? Math.min(1, gainedInLevel / span) : 1,
    remaining: Math.max(0, nextAt - safeXp),
  };
}
