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

export interface PlanGroup {
  key: 'overdue' | 'today' | 'tomorrow' | 'week' | 'later';
  label: string;
  items: Title[];
}

/** Splits planned titles into overdue / today / tomorrow / this week / later buckets. */
export function groupPlans(titles: Title[]): PlanGroup[] {
  const today = dayKey();
  const tomorrow = shiftDayKey(today, 1);
  const weekEnd = shiftDayKey(today, 6);
  const groups: PlanGroup[] = [
    { key: 'overdue', label: 'عقب‌افتاده', items: [] },
    { key: 'today', label: 'امروز', items: [] },
    { key: 'tomorrow', label: 'فردا', items: [] },
    { key: 'week', label: 'تا یک هفتهٔ آینده', items: [] },
    { key: 'later', label: 'بعدتر', items: [] },
  ];
  const byKey = new Map(groups.map((g) => [g.key, g]));
  for (const t of sortPlanned(titles)) {
    const day = t.plan_day ?? '';
    const bucket = day < today ? 'overdue' : day === today ? 'today' : day === tomorrow ? 'tomorrow' : day <= weekEnd ? 'week' : 'later';
    byKey.get(bucket)!.items.push(t);
  }
  return groups.filter((g) => g.items.length > 0);
}
