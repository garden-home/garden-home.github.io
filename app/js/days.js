// Days, as texts such as "2026-12-31": two of them are compared like any texts, and they do not depend on the time zone.

/** @param {number} n */
const two = (n) => String(n).padStart(2, '0');

// The day on this device.
export const localDay = (date = new Date()) => `${String(date.getFullYear()).padStart(4, '0')}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

/** @param {unknown} text */
export const isDay = (text) => typeof text === 'string' && /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

// Moves a day. A month that is too short gives its last day: one month after January 31 is February 28.
/**
 * @param {string} day
 * @param {number} count can be negative
 * @param {string} unit day, week, month or year
 */
export function addTo(day, count, unit) {
  const [year, month, date] = day.split('-').map(Number);
  if (unit === 'day' || unit === 'week') return new Date(Date.UTC(year, month - 1, date + count * (unit === 'week' ? 7 : 1))).toISOString().slice(0, 10);
  const months = year * 12 + month - 1 + count * (unit === 'year' ? 12 : 1);
  const last = new Date(Date.UTC(Math.floor(months / 12), months % 12 + 1, 0)).getUTCDate();
  return `${String(Math.floor(months / 12)).padStart(4, '0')}-${two(months % 12 + 1)}-${two(Math.min(date, last))}`;
}
