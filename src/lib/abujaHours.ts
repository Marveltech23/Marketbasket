// Delivery days: Wednesday and Saturday, Abuja time (UTC+1, no daylight saving).
// Order by Monday 8 PM for Wednesday, or by Thursday 8 PM for Saturday.
// The server sets the real date when payment is confirmed (next_delivery_date
// in migration 008); this copy is only for telling customers what to expect.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LAGOS_OFFSET = HOUR;
const DELIVERY_WEEKDAYS = [3, 6];

export interface DeliverySchedule {
  /** YYYY-MM-DD */
  nextDate: string;
  /** e.g. "Wednesday, 23 December" */
  nextLabel: string;
  /** e.g. "Monday 8 PM" */
  cutoffLabel: string;
  /** e.g. "Free delivery Wednesday & Saturday · Order by Monday 8 PM for Wednesday" */
  banner: string;
}

const weekday = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

const longDate = (ms: number) =>
  `${weekday(ms)}, ${new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;

export const getDeliverySchedule = (now: Date = new Date()): DeliverySchedule => {
  const local = now.getTime() + LAGOS_OFFSET; // read with UTC getters
  let day = Math.floor(local / DAY) * DAY;
  while (!DELIVERY_WEEKDAYS.includes(new Date(day).getUTCDay()) || local >= day - 2 * DAY + 20 * HOUR) {
    day += DAY;
  }
  const cutoffLabel = `${weekday(day - 2 * DAY)} 8 PM`;
  return {
    nextDate: new Date(day).toISOString().slice(0, 10),
    nextLabel: longDate(day),
    cutoffLabel,
    banner: `Free delivery every Wednesday & Saturday · Order by ${cutoffLabel} for ${weekday(day)}`,
  };
};

/** "2026-12-23" -> "Wednesday, 23 December", or "Wed 23 Dec" when short */
export const formatDeliveryDate = (isoDate?: string | null, short = false): string | null => {
  const ms = isoDate ? Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms)) return null;
  if (!short) return longDate(ms);
  return new Date(ms)
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace(',', '');
};
