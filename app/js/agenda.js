// What there is on each day of a month: what is to do, what should come after it, and what was done.
import { addTo } from './days.js';
import { allowed, periodOf, plan, seasonOf } from './planning.js';
import { openProblems, past, problemsAbout } from './records.js';
import { compare, fold } from './text.js';

/** @type {(day: string) => string} the first day of its month */
export const monthOf = (day) => `${day.slice(0, 7)}-01`;

/** @type {(month: string) => string[]} */
export const daysOf = (month) => Array.from({ length: Number(addTo(addTo(month, 1, 'month'), -1, 'day').slice(8)) }, (_, i) => addTo(month, i, 'day'));

// The next days of a repeated task, after the one that is to do. What is late is counted from today, as if it was done now: the real days
// depend on when it is done. Out of its months, it starts again with the next ones.
/** @type {(line: PlannedTask, today: string, from: string, to: string) => string[]} */
function repeated({ task, day }, today, from, to) {
  const { repeat } = task;
  if (!repeat) return [];
  const period = periodOf(task);
  let start = !day || day < today ? today : day;
  const found = [];
  for (let count = 1; ; count++) {
    const counted = addTo(start, count * repeat.every, repeat.unit);
    if (counted > to || counted <= start) return found; // after the year 9999, days are no longer in the order of their texts
    const next = allowed(period, counted);
    if (next > to || next < counted) return found;
    if (next !== counted) [start, count] = [next, 0];
    if (next >= from) found.push(next);
  }
}

// The seasons of a task that fall in a month. The first one is the one that is to do, unless it is late or was put off: it is then on a day.
/** @type {(line: PlannedTask, from: string, to: string) => { line: PlannedTask, expected: boolean }[]} */
function seasonal(line, from, to) {
  const { task: { season }, group, day, bound } = line;
  if (!season || !day) return [];
  const year = Number(from.slice(0, 4));
  /** @type {{ line: PlannedTask, expected: boolean }[]} */
  const found = [];
  for (const { start, end, early } of [year - 1, year].map((y) => seasonOf(season, y))) {
    if (start > to || end < from) continue;
    const isNext = bound === 'from' ? start === day : bound === 'until' && end === day;
    if (isNext ? group !== 'late' : (bound ? start : early) > day) found.push({ line, expected: !isNext });
  }
  return found;
}

/**
 * What is on each day of a month, and the tasks in their season during this month. "expected" is only an estimate. What is late is on today, as long as it is neither
 * done nor skipped, and so are what has no date and the open problems. These are also on the day they were noticed.
 * @param {Home} home
 * @param {string} today
 * @param {string} month its first day
 * @param {{ areaId?: string | null }} only
 * @returns {{ days: Map<string, AgendaDay>, seasons: { line: PlannedTask, expected: boolean }[] }}
 */
export function agenda(home, today, month, only = {}) {
  const to = addTo(addTo(month, 1, 'month'), -1, 'day');
  /** @type {Map<string, AgendaDay>} */
  const days = new Map(daysOf(month).map((day) => [day, { late: [], problems: [], noticed: [], todo: [], expected: [], over: [] }]));
  const seasons = [];
  const { late, now, coming, later } = plan(home, today, only);
  for (const line of late) days.get(today)?.late.push(line);
  for (const line of [...now, ...coming, ...later]) if (!line.bound) days.get(line.day ?? today)?.todo.push(line);
  for (const line of [...late, ...now, ...coming, ...later]) {
    for (const day of repeated(line, today, month, to)) days.get(day)?.expected.push(line);
    seasons.push(...seasonal(line, month, to));
  }
  days.get(today)?.problems.push(...openProblems(home, only));
  for (const problem of problemsAbout(home, only)) if (problem.solved || problem.since !== today) days.get(problem.since)?.noticed.push(problem);
  for (const line of past(home, only)) days.get(line.date)?.over.push(line);
  for (const { expected } of days.values()) expected.sort((x, y) => compare(fold(x.task.name), fold(y.task.name)) || compare(x.task.id, y.task.id));
  return { days, seasons };
}
