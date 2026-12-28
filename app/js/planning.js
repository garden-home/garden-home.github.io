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

// Where each task is, by its id: the last time it was done, and the items of its group that were done since, with the season it was for.
// A task done in several times is over once every item was done, even if two devices each did a part of them.
/** @param {Home} home */
function progress(home) {
  const tasks = new Map(home.tasks.map((task) => [task.id, task]));
  /** @type {Map<string, { last?: Entry, done: Set<string>, round: number }>} */
  const all = new Map();
  const entries = present(home.entries).filter(({ taskId, partOf }) => taskId || partOf);
  for (const { taskId, partOf } of entries) all.set(/** @type {string} */ (taskId ?? partOf), { done: new Set(), round: 0 });
  for (const entry of entries.sort((x, y) => compare(x.date, y.date) || compare(x.createdAt, y.createdAt) || compare(x.id, y.id))) {
    const id = /** @type {string} */ (entry.taskId ?? entry.partOf);
    const state = /** @type {{ last?: Entry, done: Set<string>, round: number }} */ (all.get(id));
    const task = tasks.get(id);
    if (!entry.taskId) {
      const round = roundOf(task, entry.date);
      if (round !== state.round) state.done = new Set(); // what was left of a former season is not
      state.round = round;
      for (const one of entry.doneIds ?? []) state.done.add(one);
      const items = task ? gathered(home, task) : [];
      if (!items.length || !items.every((item) => state.done.has(item.id))) continue;
    }
    state.last = entry;
    state.done = new Set();
  }
  return all;
}

// The last time each task was done, by id of the task.
/** @param {Home} home */
export const lastEntries = (home) => new Map([...progress(home)].flatMap(([id, { last }]) => (last ? [[id, last]] : [])));

// The items of its group for which a task is still to do.
/** @type {(home: Home, task: Task, today: string) => Item[]} */
export function leftOf(home, task, today) {
  const items = gathered(home, task);
  const state = items.length ? progress(home).get(task.id) : undefined;
  return state && state.round === roundOf(task, today) ? items.filter(({ id }) => !state.done.has(id)) : items;
}

// The date chosen by the person counts until the task is done once more. A repeated task is then counted from the day it was done.
/**
 * @param {Task} task
 * @param {Entry | undefined} last
 * @returns {string | null}
 */
export function nextDue(task, last) {
  if (task.dueFrom === (last?.id ?? null)) return task.due;
  return last && task.repeat ? addTo(last.date, task.repeat.every, task.repeat.unit) : null;
}

// A season as it falls when it starts in a year. It can go over the new year. "early" is the first day from which doing the task counts
// for this season: one month before it, but not during the one of the year before.
/**
 * @param {Season} season
 * @param {number} year
 */
function seasonOf({ from, to }, year) {
  const first = (/** @type {number} */ y, /** @type {number} */ month) => addTo(`${y}-01-01`, month - 1, 'month');
  const end = (/** @type {number} */ y) => addTo(first(to < from ? y + 1 : y, to + 1), -1, 'day');
  const start = first(year, from);
  const [monthBefore, afterLast] = [addTo(start, -1, 'month'), addTo(end(year - 1), 1, 'day')];
  return { start, end: end(year), early: monthBefore > afterLast ? monthBefore : afterLast };
}

// The year of the season that a day counts for. Always 0 without a season.
/** @type {(task: Task | undefined, day: string) => number} */
function roundOf(task, day) {
  if (!task?.season) return 0;
  const { season } = task;
  const year = Number(day.slice(0, 4));
  return [year + 1, year, year - 1].find((y) => seasonOf(season, y).early <= day) ?? year - 2;
}

/**
 * @param {Season & { since: string }} season
 * @param {string | undefined} done the last day it was done
 * @param {string} today
 * @returns {Planned}
 */
function plannedSeason(season, done, today) {
  const year = Number(today.slice(0, 4));
  const all = [year - 1, year, year + 1, year + 2].map((y) => seasonOf(season, y));
  const isDone = (/** @type {{ early: string }} */ { early }) => Boolean(done && done >= early);
  const started = all.filter(({ start }) => start <= today);
  const current = started[started.length - 1];
  // A season that was over before the task existed is not late.
  if (current.end >= season.since && !isDone(current)) return { group: today <= current.end ? 'now' : 'late', day: current.end, bound: 'until' };
  const [next, following] = all.slice(started.length);
  const { start } = isDone(next) ? following : next;
  return { group: start <= addTo(today, 1, 'month') ? 'coming' : 'later', day: start, bound: 'from' };
}

/**
 * @param {Task} task
 * @param {Entry | undefined} last
 * @param {string} today
 * @returns {Planned}
 */
export function planned(task, last, today) {
  if (last && !task.repeat && !task.season) return { group: 'done', day: null };
  const day = nextDue(task, last);
  if (!day && task.season) return plannedSeason(task.season, last?.date, today);
  if (!day || day === today) return { group: 'now', day };
  if (day < today) return { group: 'late', day };
  return { group: day <= addTo(today, 1, 'month') ? 'coming' : 'later', day };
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
