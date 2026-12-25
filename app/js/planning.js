// When each task has to be done. Nothing is saved here: it all comes from the task and from the last time it was done, so that
// undoing or correcting what was done always gives the right date.
import { addTo } from './days.js';
import { areaOf, present } from './records.js';
import { compare, fold } from './text.js';

// The last time each task was done, by id of the task.
/** @param {Home} home */
export function lastEntries(home) {
  /** @type {Map<string, Entry>} */
  const last = new Map();
  for (const entry of present(home.entries)) {
    if (!entry.taskId) continue;
    const known = last.get(entry.taskId);
    if (!known || (compare(entry.date, known.date) || compare(entry.createdAt, known.createdAt) || compare(entry.id, known.id)) > 0) last.set(entry.taskId, entry);
  }
  return last;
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
