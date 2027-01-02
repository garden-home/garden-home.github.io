// What the screens share: the storage, the state of the interface and common texts.
import { localDay } from './days.js';
import { toast } from './dom.js';
import { KINDS, partOf, styleOf } from './drawing.js';
import { DURATIONS } from './durations.js';
import { AppError } from './errors.js';
import { noFilter } from './filter.js';
import { GROUPS, GUIDE } from './guide.js';
import { inEveryLanguage, locale, t } from './i18n.js';
import { photoStorage, pictureStorage } from './pictures.js';
import { assignedTo, peopleOf } from './people.js';
import { leftOf, periodOf } from './planning.js';
import { ACTIONS, areaOf, areas, FIRST_AREA, groupOf, iconOf, itemOf, PART_TRADES, PRIORITIES, roomOf, TRADES } from './records.js';
import { receiveForecast, receiveFrosts } from './openmeteo.js';
import { deviceStorage } from './storage.js';
import { createStore } from './store.js';
import { receivePhoto, synchronize, synchronizePhotos } from './sync.js';
import { createSyncer } from './syncer.js';
import { fold } from './text.js';
import { createWeather } from './weather.js';

export const storage = deviceStorage(localStorage);
export const store = createStore(storage);
export const pictures = pictureStorage(indexedDB);
export const photos = photoStorage(indexedDB);
export const syncer = createSyncer({ store, storage, synchronize, synchronizePhotos: (home, config) => synchronizePhotos(home, config, photos) });

// Asked only when the person chooses it. A rough position is enough, but not the one of a while ago: they are perhaps just back home.
/** @type {() => Promise<Position>} */
const locate = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) { reject(new AppError('placeUnknown')); return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => resolve(coords), ({ code }) => reject(code === 1 ? new AppError('placeRefused') : new AppError('placeUnknown')), { maximumAge: 300_000, timeout: 20_000 });
});
export const weather = createWeather({ storage, locate, receiveForecast, receiveFrosts });

// A photo, from this device or else from the shared ones: it is then kept. Null if it is on another device and nothing is shared.
/** @type {(id: string) => Promise<Blob | null>} */
export async function photoOf(id) {
  const kept = await photos.get(id);
  if (kept) return kept.blob;
  if (!syncer.config) return null;
  const blob = await receivePhoto(id, syncer.config);
  await photos.put({ id, blob });
  return blob;
}

// The person who uses this device, once they said so. It stays on the device.
const ME = 'garden-home-person';
/** @returns {Person | null} */
export const me = () => peopleOf(store.state).find(({ id, outside }) => !outside && id === storage.getItem(ME)) ?? null;
/** @param {string | null} id */
export const setMe = (id) => (id ? storage.setItem(ME, id) : storage.removeItem(ME));

/** @type {Interface} */
export const ui = {
  view: 'tasks',
  area: null, // id of the only area shown, or null for all of them
  coming: false, // whether the tasks of the month to come are shown
  later: false, // whether the tasks of a distant date are shown
  query: '', // what is searched among the items, in their list and on the plan
  model: false, // whether the plan is shown as a model
  level: null, // id of the level of the plan that is shown
  found: null, // id of an item or a problem to show on the plan
  placing: null, // id of the item or the problem being put on the plan
  agenda: false, // whether the journal shows the agenda
  filter: noFilter(), // what else the lists are limited to, besides the area
  day: null, // the day chosen in the agenda, or null for today
  // All are set by main.js.
  go: () => {},
  refresh: () => {},
  changeLanguage: () => {},
  showPart: () => {},
};

/** @param {unknown} error */
export const errorText = (error) => (error instanceof AppError
  ? t(`error.${error.code}`, ...error.details)
  : t('error.unexpected', error instanceof Error ? error.message : String(error)));

// Does something, or explains why it is not possible. Returns true on success.
/** @param {() => void} work */
export function tried(work) {
  try {
    work();
    return true;
  } catch (error) {
    toast(errorText(error));
    return false;
  }
}

// Changes the data, or explains why it is not possible. Returns true on success.
/** @param {(home: Home) => void} action */
export const attempt = (action) => tried(() => store.change(action));

// The first area has no name until it is renamed: its name follows the language.
/** @param {Area} area */
export const areaName = (area) => area.name || (area.id === FIRST_AREA ? t('area.garden') : '');

// The area shown. It can have been deleted since it was chosen.
export const shownArea = () => {
  if (!areas(store.state).some((area) => area.id === ui.area)) ui.area = null;
  return ui.area;
};

// The first levels have no name until they are renamed either.
/** @param {Level} level */
export const levelName = (level) => level.name || (level.floor === null ? t('drawing.outside') : t('drawing.ground'));
// A shape without a name is called by its kind.
/** @param {Pick<Shape, 'name' | 'kind'>} shape */
export const shapeName = ({ name, kind }) => name || t(`drawing.kind.${KINDS.includes(kind) ? kind : 'other'}`);
/** @type {(value: number, digits: number) => string} */
export const formatNumber = (value, digits) => value.toLocaleString(locale(), { maximumFractionDigits: digits });

/** @param {string} action */
export const actionName = (action) => t(`problem.action.${ACTIONS.includes(action) ? action : 'repair'}`);
/** @param {string} priority */
export const priorityName = (priority) => t(`problem.priority.${PRIORITIES.includes(priority) ? priority : 'normal'}`);

// Where an item is: "Roses · Greenhouse · Garden".
/** @type {(item: Item, told?: string[]) => string} "told" are the ids of what is already told around it */
export const itemPlace = (item, told = []) => [groupOf(store.state, item), roomOf(store.state, item), areaOf(store.state, item)].flatMap((place) => (!place || told.includes(place.id) ? [] : ['heldIn' in place || 'areaId' in place ? place.name : areaName(place)])).filter(Boolean).join(' · ');
// A trade that only a newer version knows is not shown.
/** @param {string | undefined} kind */
export const tradeName = (kind) => (kind && TRADES.includes(kind) ? t(`trade.${kind}`) : '');
// A front door, a window, a gate...
/** @param {Pick<Opening, 'kind' | 'style'>} opening */
export const openingName = (opening) => t(`drawing.${styleOf(opening)}`);
// A door, a window, a gate or a wall, with its rooms: "Window (Kitchen)". Empty once it was deleted.
/** @param {Part | undefined} part */
export function partName(part) {
  const found = partOf(store.state, part);
  if (!found) return '';
  const name = found.kind === 'wall' ? t('part.wall', (part?.side ?? 0) + 1) : t(`drawing.${found.style}`);
  return found.rooms.length ? `${name} (${found.rooms.map(shapeName).join(', ')})` : name;
}
// What a record is about: "Shutter · Window (Kitchen) · House", or "Hedge · Garden".
/** @type {(record: Subject & Located, told?: string[]) => string} */
export function whereabouts(record, told = []) {
  const item = itemOf(store.state, record);
  const part = partName(record.part);
  return [part && record.kind === PART_TRADES[partOf(store.state, record.part)?.kind ?? '']?.[0] ? '' : tradeName(record.kind), part, item && !told.includes(item.id) && item.name, item ? itemPlace(item, told) : !told.includes(areaOf(store.state, record).id) && areaName(areaOf(store.state, record))].filter(Boolean).join(' · ');
}

// The icon of the item that a record is about, if any.
/** @param {Subject} record */
export const itemIcon = (record) => { const item = itemOf(store.state, record); return item ? iconOf(store.state, item) : ''; };
// The same for a line of a list. The area is apart, and left out when the home has no other one.
/** @type {(record: Subject & Located, told?: string[]) => Where} "told" are the ids of what is already told around it */
export function whereOf(record, told = []) {
  const area = areaOf(store.state, record);
  const alone = areas(store.state).length === 1;
  return { glyph: record.itemId && told.includes(record.itemId) ? '' : itemIcon(record), area: alone || told.includes(area.id) ? undefined : { icon: area.icon, name: areaName(area) }, text: whereabouts(record, [...told, area.id]) };
}

// Who a task or a problem is for, unless it is the person of this device.
/** @param {Assigned} record */
export function forWhom(record) {
  const person = assignedTo(store.state, record);
  return person && person.id !== me()?.id ? person.name : '';
}

// The year is only useful when it is another one.
/** @param {string} day */
export const formatDay = (day) => new Date(day).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'long', year: day.startsWith(String(new Date().getFullYear())) ? undefined : 'numeric', timeZone: 'UTC' });
// A day of any year, given as "MM-DD".
/** @param {string} day */
export const formatYearDay = (day) => new Date(`2000-${day}`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** @param {Date} date */
export const formatTime = (date) => date.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
/** @param {string} day */
export const formatMonth = (day) => new Date(day).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** @param {number} month from 1 to 12 */
export const monthName = (month) => new Date(Date.UTC(2000, month - 1)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' });

// When a task has to be done: a day, or the first or last one of its season.
/** @param {Pick<Planned, 'day' | 'bound'>} planned */
export function formatPlanned({ day, bound }) {
  if (!day) return '';
  const text = formatDay(day);
  if (bound === 'from') return t('plan.from', text);
  return bound === 'until' ? t('plan.until', text) : text;
}

const daysBetween = (/** @type {string} */ from, /** @type {string} */ to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
// A number of days that is easy to read, in the unit that suits it. Each unit starts at two: the time never seems to go back.
/** @type {(days: number) => [number, string]} */
const elapsed = (days) => (days < 14 ? [days, 'day'] : days < 61 ? [Math.floor(days / 7), 'week'] : days < 731 ? [Math.floor(days / 30.5), 'month'] : [Math.floor(days / 365.25), 'year']);

// For how long a problem is there.
/** @type {(since: string, today: string) => string} */
export const formatSince = (since, today) => (since >= today ? t('problem.today') : t('problem.reported', ...elapsed(daysBetween(since, today))));

// The day of what is over, in a list.
/** @type {(day: string) => Mark} */
export const formatPast = (day) => ({
  text: new Date(day).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: day.startsWith(String(new Date().getFullYear())) ? undefined : 'numeric', timeZone: 'UTC' }),
  label: formatDay(day),
});
// The title of a day, under the one of its month: "Today, Saturday 2".
/** @type {(day: string, today: string) => string} */
export function formatDayOfMonth(day, today) {
  const text = new Date(day).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
  return day === today ? t('agenda.today', text) : daysBetween(day, today) === 1 ? t('journal.yesterday', text) : text;
}

// The same in a list, where only how soon it is matters: a few letters, and the whole of it in "label". What is to do today says nothing: its title does.
/** @type {(planned: Planned, today: string) => Mark | null} */
export function formatSoon({ group, day, bound }, today) {
  if (!day || (day === today && !bound)) return null;
  const days = daysBetween(today, day);
  if (group === 'late' && days < 0) return { text: t('plan.lateShort', ...elapsed(-days)), label: t('plan.lateBy', ...elapsed(-days)), look: 'pressing' };
  const label = formatPlanned({ day, bound });
  if (!bound && days > 0 && days < 7) {
    const name = days === 1 ? t('plan.tomorrow') : new Date(day).toLocaleDateString(locale(), { weekday: 'long', timeZone: 'UTC' });
    return { text: name[0].toLocaleUpperCase(locale()) + name.slice(1), label };
  }
  const short = new Date(day).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' });
  return { text: bound === 'until' ? t('plan.until', short) : short, label };
}

// Whether the task of a group is about all of it at once, such as draining the automatic watering: it is not done for one item, then for another. Like the
// durations, it is known by the name that the guide gave it.
/** @type {Set<string> | null} */
let ofWhole = null;
/** @param {Task} task */
export function isWhole(task) {
  ofWhole ??= new Set(Object.keys(GROUPS).flatMap((entry) => GUIDE[entry].tasks).flatMap(({ id }) => inEveryLanguage(`care.${id}`)).map(fold));
  return ofWhole.has(fold(task.name));
}

// How long a task takes, in minutes: what the person says, or else about what a task of the guide or a usual one with this name takes, in any language.
/** @type {Map<string, number> | null} */
let usual = null;
/** @type {(name: string) => number | null} */
export function usualDuration(name) {
  usual ??= new Map([...DURATIONS].flatMap(([key, minutes]) => inEveryLanguage(key).map((text) => /** @type {[string, number]} */ ([fold(text), minutes]))));
  return usual.get(fold(name)) ?? null;
}
// For a group, it takes this long for each of its items: those that are left, or all of them. Unless it is about the whole group.
/** @type {(task: Task, items?: number) => number | null} */
export const estimateOf = (task, items = leftOf(store.state, task, localDay()).length) => { const one = usualDuration(task.name); return one && one * (isWhole(task) ? 1 : Math.max(1, items)); };
/** @param {Task} task */
export const durationOf = (task) => task.duration ?? estimateOf(task);

/** @param {number} minutes */
export const formatMinutes = (minutes) => t('duration.text', Math.floor(minutes / 60), minutes % 60);
/** @param {Task} task */
export function formatDuration(task) {
  const minutes = durationOf(task);
  return minutes === null ? '' : task.duration ? formatMinutes(minutes) : t('duration.about', formatMinutes(minutes));
}

/** @param {{ repeat: Repeat | null, season: Season | null, months?: Season }} task */
export function formatRepeat({ repeat, season, months }) {
  if (season) return t('task.season', monthName(season.from), monthName(season.to));
  const period = periodOf({ repeat, season, months });
  return repeat ? [t(`task.every.${repeat.unit}`, repeat.every), period && t('task.months', monthName(period.from), monthName(period.to))].filter(Boolean).join(', ') : '';
}
