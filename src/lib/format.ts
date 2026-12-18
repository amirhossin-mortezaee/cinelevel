const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert latin digits in a string to Persian digits. */
export function faDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Format an integer with Persian digits and thousands separator. */
export function faNum(n: number): string {
  const rounded = Math.round(Number.isFinite(n) ? n : 0);
  const sign = rounded < 0 ? '−' : '';
  const withSep = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return sign + faDigits(withSep);
}

/** Convert Persian/Arabic digits typed by the user into latin digits. */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** Local date key: YYYY-MM-DD (local timezone, not UTC). */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Shift a day key by a number of days (can be negative). */
export function shiftDayKey(key: string, days: number): string {
  return dayKey(addDays(parseDayKey(key), days));
}

/** Persian (Jalali) calendar date, e.g. «۲۶ آذر». */
export function faDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' }).format(new Date(iso));
  } catch {
    return '';
  }
}

/** Persian date with weekday, e.g. «پنجشنبه ۲۶ آذر». */
export function faFullDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(iso));
  } catch {
    return '';
  }
}

/** Persian date and time, e.g. «۲۶ آذر، ۲۱:۳۰». */
export function faDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const date = new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' }).format(d);
    const time = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(d);
    return `${date}، ${time}`;
  } catch {
    return '';
  }
}

/** ISO string for a local day key at local midnight, ready for Intl formatting. */
export function dayIso(key: string): string {
  return parseDayKey(key).toISOString();
}

/** Persian digits for a "HH:mm" time string. */
export function faTime(time: string | null | undefined): string {
  return time ? faDigits(time) : '';
}

/** Friendly relative day label for a day key: امروز / دیروز / «۲۵ آذر». */
export function faDayLabel(key: string, todayKey: string = dayKey()): string {
  if (key === todayKey) return 'امروز';
  if (key === shiftDayKey(todayKey, -1)) return 'دیروز';
  return faDate(parseDayKey(key).toISOString());
}

/** Short weekday letter for charts, e.g. «پ». */
export function faWeekdayShort(key: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', { weekday: 'narrow' }).format(parseDayKey(key));
  } catch {
    return '';
  }
}

/** Day-of-month number in Persian digits for chart labels. */
export function faDayOfMonth(key: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', { day: 'numeric' }).format(parseDayKey(key));
  } catch {
    return '';
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '۰ کیلوبایت';
  if (bytes < 1024) return `${faNum(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${faDigits(Math.round(bytes / 1024))} کیلوبایت`;
  return `${faDigits((bytes / (1024 * 1024)).toFixed(1))} مگابایت`;
}
