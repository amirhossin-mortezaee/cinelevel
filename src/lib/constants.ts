import type { TitleStatus } from './types';

export const PALETTES: [string, string][] = [
  ['#F97316', '#B91C1C'],
  ['#F59E0B', '#92400E'],
  ['#10B981', '#065F46'],
  ['#3B82F6', '#1E40AF'],
  ['#8B5CF6', '#4C1D95'],
  ['#EC4899', '#831843'],
  ['#EF4444', '#7F1D1D'],
  ['#14B8A6', '#115E59'],
  ['#6366F1', '#312E81'],
  ['#EAB308', '#713F12'],
];

export function paletteFor(index: number): [string, string] {
  const n = PALETTES.length;
  return PALETTES[((Math.round(index) % n) + n) % n];
}

export const GENRES = [
  'درام',
  'کمدی',
  'اکشن',
  'علمی-تخیلی',
  'ترسناک',
  'معمایی',
  'جنایی',
  'عاشقانه',
  'بیوگرافی',
  'تاریخی',
  'فانتزی',
  'انیمیشن',
  'مستند',
  'ورزشی',
  'خانوادگی',
  'جنگی',
  'وسترن',
  'موزیکال',
  'سایر',
];

export const STATUS_LABEL: Record<TitleStatus, string> = {
  planned: 'می‌خوام ببینم',
  watching: 'در حال تماشا',
  completed: 'تمام‌شده',
  watched: 'دیده‌شده',
};

export const TYPE_LABEL = {
  movie: 'فیلم',
  series: 'سریال',
} as const;
