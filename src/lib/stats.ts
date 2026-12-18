import { dayKey, shiftDayKey } from './format';
import type { LogRow, Title } from './types';

/** Number of consecutive days (ending today or yesterday) that have at least one watch log. */
export function computeStreak(days: string[], today: string = dayKey()): number {
  const set = new Set(days);
  let cursor = today;
  if (!set.has(cursor)) {
    cursor = shiftDayKey(today, -1);
    if (!set.has(cursor)) return 0;
  }
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = shiftDayKey(cursor, -1);
  }
  return streak;
}

export interface ActivityDay {
  key: string;
  xp: number;
  count: number;
}

/** XP and watch count for each of the last `days` days (oldest first, today last). */
export function computeActivity(logs: LogRow[], days = 14, today: string = dayKey()): ActivityDay[] {
  const map = new Map<string, { xp: number; count: number }>();
  for (const l of logs) {
    const cur = map.get(l.day) || { xp: 0, count: 0 };
    cur.xp += Number(l.points);
    cur.count += 1;
    map.set(l.day, cur);
  }
  const out: ActivityDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = shiftDayKey(today, -i);
    const v = map.get(key);
    out.push({ key, xp: v?.xp ?? 0, count: v?.count ?? 0 });
  }
  return out;
}

export interface GenreCount {
  genre: string;
  count: number;
}

/** Genre distribution among titles the user has actually started watching. */
export function genreBreakdown(titles: Title[]): GenreCount[] {
  const engaged = titles.filter((t) => (t.type === 'movie' ? t.watched === 1 : t.watched_episodes > 0));
  const map = new Map<string, number>();
  for (const t of engaged) {
    const g = t.genre || 'سایر';
    map.set(g, (map.get(g) || 0) + 1);
  }
  return [...map.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre, 'fa'));
}

/** Titles with the highest personal rating. */
export function topRated(titles: Title[], limit = 5): Title[] {
  return titles
    .filter((t) => t.rating > 0)
    .sort((a, b) => b.rating - a.rating || (b.year ?? 0) - (a.year ?? 0))
    .slice(0, limit);
}

/** Series currently in progress, most recently watched first. */
export function continueWatching(titles: Title[]): Title[] {
  return titles
    .filter((t) => t.status === 'watching')
    .sort((a, b) => (b.last_episode_at || '').localeCompare(a.last_episode_at || ''));
}
