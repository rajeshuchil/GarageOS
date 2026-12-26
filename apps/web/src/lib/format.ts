// All money is whole paise (₹1,250.50 is 125050), as in the database.
// Dates are calendar days written as "YYYY-MM-DD" in the garage's timezone, so they are
// formatted in UTC: the text never shifts with the computer's timezone.

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const dayFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options });

const fullDate = dayFormat({ day: '2-digit', month: 'short', year: 'numeric' });
const shortDate = dayFormat({ day: 'numeric', month: 'short' });
const longDate = dayFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const formatMoney = (paise: number) => rupees.format(paise / 100);

/** Short form for chart axes: ₹800, ₹25k, ₹1.5L. */
export function formatMoneyShort(paise: number) {
  const value = paise / 100;
  if (value >= 100_000) return `₹${+(value / 100_000).toFixed(1)}L`;
  if (value >= 1_000) return `₹${+(value / 1_000).toFixed(1)}k`;
  return `₹${value}`;
}

/** 26 Dec 2026 */
export const formatDate = (day: string) => fullDate.format(asDate(day));
/** 26 Dec */
export const formatShortDate = (day: string) => shortDate.format(asDate(day));
/** Saturday, 26 December 2026 */
export const formatLongDate = (day: string) => longDate.format(asDate(day));

export const formatKm = (km: number) => `${km.toLocaleString('en-IN')} km`;

/** 14 → "2 pm" */
export const formatHour = (hour: number) =>
  `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'am' : 'pm'}`;

/** KA19MC4821 → "KA 19 MC 4821" */
export const formatRegistration = (registration: string) =>
  registration
    .replace(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/, '$1 $2 $3 $4')
    // Bharat series, for people who move between states: 22 BH 1234 AA.
    .replace(/^(\d{2})BH(\d{4})([A-Z]{1,2})$/, '$1 BH $2 $3');

export function addDays(day: string, amount: number) {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) =>
  Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);

/** "today", "1 day ago", "in 3 days" */
export function relativeDay(day: string, today: string) {
  const diff = daysBetween(today, day);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

export const plural = (count: number, word: string, many = `${word}s`) =>
  `${count} ${count === 1 ? word : many}`;

/** "Asha Rao" -> "AR". */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

const moment = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
/** A stored moment in Indian time: "27 Dec, 5:30 pm". */
export const formatMoment = (iso: string) => moment.format(new Date(iso));

// <input type="datetime-local"> has no timezone of its own; the garage works in IST.
const IST_MS = 5.5 * 3600_000;
export const toLocalInput = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + IST_MS).toISOString().slice(0, 16) : '';
export const fromLocalInput = (value: string) =>
  value ? new Date(`${value}:00+05:30`).toISOString() : null;
