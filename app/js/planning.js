// When each task has to be done. Nothing is saved here: it all comes from the task and from the last time it was done, so that
// undoing or correcting what was done always gives the right date.
import { addTo } from './days.js';
import { areaOf, itemOf, membersOf, present } from './records.js';
import { compare, fold } from './text.js';

// The items of the group that a task is about, or none.
/** @type {(home: Home, task: Task) => Item[]} */
export function gathered(home, task) {
  const item = itemOf(home, task);
  return item && !item.deletedAt ? membersOf(home, item) : [];
}

// Where each task is, by its id: the last time it was over, and the items of its group that were done since.
// Each time a task of a group is to do is a round, which can take several entries, from several devices. An entry tells its round: a date that is
// corrected, or an entry that arrives later, does not move it to another one. Without a round, an entry is about the whole task.
/** @typedef {{ last?: Entry, round: number, done: Set<string>, since: string | null }} Progress "round" is the one to do, and "since" the day of its last entry */
/** @type {(home: Home) => Map<string, Progress>} */
function progress(home) {
  const tasks = new Map(home.tasks.map((task) => [task.id, task]));
  const later = (/** @type {Entry} */ x, /** @type {Entry} */ y) => compare(x.date, y.date) || compare(x.createdAt, y.createdAt) || compare(x.id, y.id);
  /** @type {Map<string, Entry[]>} those that were deleted too */
  const all = new Map();
  for (const entry of home.entries) {
    const id = entry.taskId ?? entry.partOf;
    if (id) all.set(id, [...(all.get(id) ?? []), entry]);
  }
  return new Map([...all].map(([id, known]) => {
    const task = tasks.get(id);
    const items = task ? gathered(home, task) : [];
    const entries = present(known).sort(later);
    const current = Math.max(-1, ...entries.map(({ round = -1 }) => round));
    const within = (/** @type {number} */ round) => entries.filter((entry) => entry.round === round);
    const doneIn = (/** @type {number} */ round) => new Set(within(round).flatMap(({ doneIds = [] }) => doneIds));
    // Every item it was for is done, even those of an entry that was deleted since. An item added to the group afterwards waits for the next round.
    // When none of them is there any more, such as a task that is now about another group, only what was done as a whole counts.
    const isOver = (/** @type {number} */ round) => {
      const done = doneIn(round);
      const meant = new Set(known.filter((entry) => entry.round === round).flatMap(({ doneIds = [], leftIds = [] }) => [...doneIds, ...leftIds]));
      const whole = items.some((item) => meant.has(item.id)) ? items.every((item) => done.has(item.id) || !meant.has(item.id)) : within(round).some(({ taskId }) => taskId);
      return whole || entries.some((entry) => entry.round === undefined && later(entry, within(round)[0]) > 0);
    };
    const over = current < 0 || isOver(current);
    // A former round that was never over, such as the one of another season, is not the last time.
    const last = entries.filter(({ round }) => round === undefined || (round === current ? over : isOver(round) || within(round).some(({ taskId }) => taskId))).at(-1);
    return [id, over ? { last, round: current + 1, done: new Set(), since: null } : { last, round: current, done: doneIn(current), since: within(current).at(-1)?.date ?? null }];
  }));
}

// The last time each task was done, by id of the task.
/** @param {Home} home */
export const lastEntries = (home) => new Map([...progress(home)].flatMap(([id, { last }]) => (last ? [[id, last]] : [])));

// The items of its group for which a task is still to do, and the number of this round. What was left of a former season, or of a former period, is forgotten.
/** @type {(home: Home, task: Task, today: string) => { left: Item[], round: number }} */
export function roundOf(home, task, today) {
  const items = gathered(home, task);
  const { round, done, since } = progress(home).get(task.id) ?? { round: 0, done: new Set(), since: null };
  const season = task.season ?? periodOf(task);
  if (since && seasonYear(season, since) !== seasonYear(season, today)) return { left: items, round: round + 1 };
  return { left: items.filter(({ id }) => !done.has(id)), round };
}

/** @type {(home: Home, task: Task, today: string) => Item[]} */
export const leftOf = (home, task, today) => (gathered(home, task).length ? roundOf(home, task, today).left : []);

// The months a repeated task is limited to, or null for all the year. Every year, a season tells it instead. Once a year in a season, and all along some
// months, are two different things, but both fall in the year the same way: see seasonOf.
/** @type {(task: { repeat: Repeat | null, season: Season | null, months?: Season }) => Season | null} */
export const periodOf = ({ repeat, season, months }) => (months && repeat && repeat.unit !== 'year' && !season && months.to % 12 + 1 !== months.from ? months : null);

// The start of the period that a day is in, or else of the next one.
/** @type {(period: Season, day: string) => string} */
function startAt(period, day) {
  const year = Number(day.slice(0, 4));
  const at = [year - 1, year].map((y) => seasonOf(period, y)).find(({ end }) => end >= day) ?? seasonOf(period, year + 1);
  return at.start;
}

// This day if the task can be done then, or else the first one of its next period.
/** @type {(period: Season | null, day: string) => string} */
export function allowed(period, day) {
  const start = period ? startAt(period, day) : day;
  return start > day ? start : day;
}

// The date chosen by the person counts until the task is done once more. A repeated task is then counted from the day it was done.
/**
 * @param {Task} task
 * @param {Entry | undefined} last
 * @returns {string | null}
 */
export function nextDue(task, last) {
  if (task.dueFrom === (last?.id ?? null)) return task.due;
  return last && task.repeat ? allowed(periodOf(task), addTo(last.date, task.repeat.every, task.repeat.unit)) : null;
}

// A season as it falls when it starts in a year. It can go over the new year. "early" is the first day from which doing the task counts
// for this season: one month before it, but not during the one of the year before.
/**
 * @param {Season} season
 * @param {number} year
 */
export function seasonOf({ from, to }, year) {
  const first = (/** @type {number} */ y, /** @type {number} */ month) => addTo(`${y}-01-01`, month - 1, 'month');
  const end = (/** @type {number} */ y) => addTo(first(to < from ? y + 1 : y, to + 1), -1, 'day');
  const start = first(year, from);
  const [monthBefore, afterLast] = [addTo(start, -1, 'month'), addTo(end(year - 1), 1, 'day')];
  return { year, start, end: end(year), early: monthBefore > afterLast ? monthBefore : afterLast };
}

// The year of the season that a day counts for. Always 0 without a season.
/** @type {(season: Season | null, day: string) => number} */
function seasonYear(season, day) {
  if (!season) return 0;
  const year = Number(day.slice(0, 4));
  return [year + 1, year, year - 1].find((y) => seasonOf(season, y).early <= day) ?? year - 2;
}

// Whether a season was done, or skipped. What was skipped tells for which season: giving up a late one just before the next one does not count for it.
/** @type {(last: Entry | undefined, season: { early: string, year: number }) => boolean} */
const isDone = (last, { early, year }) => Boolean(last && (last.season === undefined ? last.date >= early : last.season >= year));

/**
 * @param {Season & { since: string }} season
 * @param {Entry | undefined} last the last time it was done, or skipped
 * @param {string} today
 * @returns {Planned}
 */
function plannedSeason(season, last, today) {
  const year = Number(today.slice(0, 4));
  const all = [year - 1, year, year + 1, year + 2].map((y) => seasonOf(season, y));
  const started = all.filter(({ start }) => start <= today);
  const current = started[started.length - 1];
  // A season that was over before the task existed is not late.
  if (current.end >= season.since && !isDone(last, current)) return { group: today <= current.end ? 'now' : 'late', day: current.end, bound: 'until' };
  const [next, following] = all.slice(started.length);
  const { start } = isDone(last, next) ? following : next;
  return { group: start <= addTo(today, 1, 'month') ? 'coming' : 'later', day: start, bound: 'from' };
}

// The season that a day counts for, if there is one. A day that was planned there and went by leaves the task to do until the end of this season.
/** @type {(season: Season, day: string) => ReturnType<typeof seasonOf> | undefined} */
const seasonAt = (season, day) => [-1, 0, 1].map((years) => seasonOf(season, Number(day.slice(0, 4)) + years)).find(({ early, end }) => early <= day && day <= end);

// The day of a repeated task that is limited to some months. What was not done by the end of a period is not late after it: it waits for the next one.
// A date that the person chose out of any period is a firm one.
/** @type {(period: Season, day: string | null, today: string) => string | null} */
function dayWithin(period, day, today) {
  const start = startAt(period, today);
  if (!day) return start > today ? start : null;
  return day < start && allowed(period, day) === day ? start : day;
}

/**
 * @param {Task} task
 * @param {Entry | undefined} last
 * @param {string} today
 * @returns {Planned}
 */
export function planned(task, last, today) {
  if (last && !task.repeat && !task.season) return { group: 'done', day: null };
  const period = periodOf(task);
  const day = period ? dayWithin(period, nextDue(task, last), today) : nextDue(task, last);
  const gone = task.season && day && day < today ? seasonAt(task.season, day) : undefined;
  // Even if the season has not started yet, or if it was a second time in this one.
  if (gone && today <= gone.end) return { group: 'now', day: gone.end, bound: 'until' };
  if (task.season && (!day || gone)) return plannedSeason(task.season, last, today);
  if (!day || day === today) return { group: 'now', day };
  if (day < today) return { group: 'late', day };
  return { group: day <= addTo(today, 1, 'month') ? 'coming' : 'later', day };
}

// The year of the season that is given up when a task is skipped. What was already done for a part of its group still counts for its own season.
/** @type {(home: Home, task: Task, today: string) => number} */
export function skippedSeason(home, task, today) {
  const { day, bound } = planned(task, lastEntries(home).get(task.id), today);
  const { round } = roundOf(home, task, today);
  const done = present(home.entries).filter((entry) => entry.partOf === task.id && entry.round === round).map(({ date }) => seasonYear(task.season, date));
  const year = Number(today.slice(0, 4));
  const near = [year - 2, year - 1, year].flatMap((y) => (task.season ? [seasonOf(task.season, y)] : []));
  // A date after its season that went by is about this season, and not about the one that is about to start.
  const given = bound ? near.find(({ end }) => end === day)?.year : day && day < today ? near.filter(({ start }) => start <= day).at(-1)?.year : undefined;
  return Math.max(given ?? seasonYear(task.season, today), ...done);
}

// The year of the season that was given up, once a task has another season: the one of the same time of the year.
/** @type {(former: Season, entry: Entry & { season: number }, season: Season) => number} */
export function seasonInstead(former, { date, season: year }, season) {
  const { start, end } = seasonOf(former, year);
  return seasonYear(season, [start, date, end].sort()[1]); // skipped before or after it: its closest day
}

// What is left to do, by group, the most urgent first.
/**
 * @param {Home} home
 * @param {string} today
 * @param {{ areaId?: string | null, itemId?: string | null }} only
 */
export function plan(home, today, { areaId = null, itemId = null } = {}) {
  const last = lastEntries(home);
  /** @type {Record<PlanGroup, PlannedTask[]>} */
  const groups = { late: [], now: [], coming: [], later: [], done: [] };
  for (const task of present(home.tasks)) {
    if ((areaId && areaOf(home, task).id !== areaId) || (itemId && task.itemId !== itemId)) continue;
    const when = planned(task, last.get(task.id), today);
    groups[when.group].push({ task, ...when });
  }
  // Without a date, a task comes after the others.
  for (const tasks of Object.values(groups)) tasks.sort((x, y) => compare(x.day ?? '9', y.day ?? '9') || compare(fold(x.task.name), fold(y.task.name)) || compare(x.task.id, y.task.id));
  return groups;
}
