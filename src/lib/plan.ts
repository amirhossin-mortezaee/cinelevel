import { dayIso, dayKey, faFullDate, faTime, shiftDayKey } from './format';
import type { Title } from './types';

/** Titles that have a scheduled watch day, earliest first (untimed entries come first within a day). */
export function sortPlanned(titles: Title[]): Title[] {
  return titles
    .filter((t) => !!t.plan_day)
    .sort((a, b) => {
      const byDay = (a.plan_day ?? '').localeCompare(b.plan_day ?? '');
      if (byDay !== 0) return byDay;
      return (a.plan_time ?? '00:00').localeCompare(b.plan_time ?? '00:00');
    });
}

/** Upcoming plans for the dashboard: overdue ones first, then the next scheduled days. */
export function upcomingPlans(titles: Title[], limit = 3): Title[] {
  return sortPlanned(titles).slice(0, limit);
}

export function isOverdue(planDay: string | null, today: string = dayKey()): boolean {
  return !!planDay && planDay < today;
}

/** Human label for a plan: «امروز • ساعت ۲۱:۳۰»، «فردا» یا «جمعه ۲۸ آذر • ساعت ۲۰:۰۰». */
export function planWhenLabel(planDay: string, planTime: string | null, today: string = dayKey()): string {
  const time = planTime ? `ساعت ${faTime(planTime)}` : '';
  if (planDay === today) return time ? `امروز • ${time}` : 'امروز';
  if (planDay === shiftDayKey(today, 1)) return time ? `فردا • ${time}` : 'فردا';
  const date = faFullDate(dayIso(planDay));
  return time ? `${date} • ${time}` : date;
}

export type PlanBucketKey = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later';

export const PLAN_BUCKETS: { key: PlanBucketKey; label: string }[] = [
  { key: 'overdue', label: 'عقب‌افتاده' },
  { key: 'today', label: 'امروز' },
  { key: 'tomorrow', label: 'فردا' },
  { key: 'week', label: 'تا یک هفتهٔ آینده' },
  { key: 'later', label: 'بعدتر' },
];

/** Bucket for a plan day: overdue / today / tomorrow / within a week / later. */
export function planBucket(day: string, today: string = dayKey()): PlanBucketKey {
  const tomorrow = shiftDayKey(today, 1);
  const weekEnd = shiftDayKey(today, 6);
  if (day < today) return 'overdue';
  if (day === today) return 'today';
  if (day === tomorrow) return 'tomorrow';
  if (day <= weekEnd) return 'week';
  return 'later';
}

export interface PlanGroup {
  key: PlanBucketKey;
  label: string;
  items: Title[];
}

/** Splits planned titles into overdue / today / tomorrow / this week / later buckets. */
export function groupPlans(titles: Title[]): PlanGroup[] {
  const today = dayKey();
  const groups: PlanGroup[] = PLAN_BUCKETS.map((b) => ({ key: b.key, label: b.label, items: [] }));
  const byKey = new Map(groups.map((g) => [g.key, g]));
  for (const t of sortPlanned(titles)) {
    byKey.get(planBucket(t.plan_day ?? '', today))!.items.push(t);
  }
  return groups.filter((g) => g.items.length > 0);
}
