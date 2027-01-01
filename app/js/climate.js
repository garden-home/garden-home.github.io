// What a place changes to the maintenance guide: the usual frosts move the dates, and the days ahead tell what to protect or to water.
import { AppError } from './errors.js';
import { addTo } from './days.js';
import { cardsOf } from './guides.js';
import { groupOf, present } from './records.js';

// The place that was typed, with a comma or a point. The apps of maps copy both numbers at once, such as "48.8566, 2.3522": the first field then has the two.
/** @type {(latitude: string, longitude: string) => Position} */
export function positionOf(latitude, longitude) {
  const both = latitude.match(/^\s*(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)\s*$/);
  const [y, x] = (both ? [both[1], both[2]] : [latitude, longitude]).map((text) => (/^\s*[-+]?\d+([.,]\d+)?\s*°?\s*$/.test(text) ? parseFloat(text.replace(',', '.')) : NaN));
  if (!(Math.abs(y) <= 90 && Math.abs(x) <= 180)) throw new AppError('placeInvalid');
  return { latitude: y, longitude: x };
}

const COLD = 0; // °C, the lowest of the day
const AHEAD = 7; // days in which a frost is told
const DRY = { days: 7, ahead: 3, rain: 5, heat: 20 }; // less than so many mm over all these days, and so many °C soon

// How far from the usual frost a task starts. A late frost can always come: what it kills waits three weeks more.
/** @type {Record<NonNullable<Care['frost']>, [number, string]>} */
const MARGIN = { last: [0, 'day'], after: [3, 'week'], later: [7, 'week'], before: [-1, 'month'], first: [0, 'day'] };

const SETTLED = 10; // the last day of a month from which the whole month is taken: beyond, a season after a frost starts the next one

const shifted = (/** @type {number} */ month, /** @type {number} */ by) => ((month - 1 + by) % 12 + 12) % 12 + 1;

// The latest frost before the summer and the earliest one after it, as "MM-DD", among all these years. Null when it never froze.
/** @type {(days: { day: string, min: number }[], latitude: number) => Frosts} */
export function frostsOf(days, latitude) {
  const frozen = days.filter(({ min }) => min <= COLD).map(({ day }) => day.slice(5)).sort();
  const [start, end] = [frozen.filter((day) => day < '07'), frozen.filter((day) => day >= '07')];
  const [before, after] = latitude < 0 ? [end, start] : [start, end];
  return { last: before.at(-1) ?? null, first: after[0] ?? null };
}

// The months of a task at a place. "useless" is for what protects from a frost that does not come there.
/** @type {(task: Care, place: Place | null) => { season: Season | null, useless: boolean }} */
export function seasonAt({ season = null, frost }, place) {
  if (!season || !place) return { season, useless: false };
  const move = (/** @type {number} */ by) => ({ from: shifted(season.from, by), to: shifted(season.to, by) });
  const starting = (/** @type {number} */ month) => ({ season: move(month - season.from), useless: false });
  const usual = move(place.latitude < 0 ? 6 : 0);
  const { frosts } = place;
  if (!frost || !frosts) return { season: usual, useless: false };
  const late = frost !== 'before' && frost !== 'first';
  const day = late ? frosts.last : frosts.first;
  if (!day) return { season: usual, useless: !late && !frosts.last };
  const [distance, unit] = MARGIN[frost];
  const [, month, date] = addTo(`2001-${day === '02-29' ? '02-28' : day}`, distance, unit).split('-').map(Number);
  return starting(month + (late && date > SETTLED ? 1 : 0));
}

// The months of a repeated task: only the half of the earth changes them.
/** @type {(months: Season | undefined, place: Place | null) => Season | undefined} */
export const monthsAt = (months, place) => (months && place && place.latitude < 0 ? { from: shifted(months.from, 6), to: shifted(months.to, 6) } : months);

// What the weather asks for: the items to protect from the first frost that is forecast, and those to water.
/** @type {(home: Home, forecast: Weather[], today: string, areaId: string | null) => { frost: { day: string, min: number, items: Item[] } | null, dry: Item[] }} */
export function adviceOf(home, forecast, today, areaId = null) {
  const cards = new Map(cardsOf(home).map((card) => [card.id, card]));
  const needing = (/** @type {'tender' | 'thirsty'} */ need) => present(home.items).filter((item) => (!areaId || item.areaId === areaId) && cards.get(item.guide ?? '')?.[need]);
  // The name of a group is enough for what it contains.
  const about = (/** @type {'tender' | 'thirsty'} */ need) => needing(need).filter((item, _, all) => !all.some(({ id }) => id === groupOf(home, item)?.id));
  const between = (/** @type {number} */ from, /** @type {number} */ to) => forecast.filter(({ day }) => day >= addTo(today, from, 'day') && day < addTo(today, to, 'day'));
  const cold = between(0, AHEAD).find(({ min }) => min <= COLD);
  const tender = about('tender');
  const soon = between(0, DRY.ahead);
  const all = between(-DRY.days, DRY.ahead);
  // A forecast that is too old, or not whole, says nothing about dryness.
  const dry = all.length === DRY.days + DRY.ahead && all.reduce((sum, { rain }) => sum + rain, 0) < DRY.rain && soon.some(({ max }) => max >= DRY.heat);
  return { frost: cold && tender.length ? { day: cold.day, min: cold.min, items: tender } : null, dry: dry ? about('thirsty') : [] };
}
