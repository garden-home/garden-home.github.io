// The changes made to the problems and points to watch. They work as in model.js.
import { isDay } from './days.js';
import { AppError } from './errors.js';
import { assign, checkSubject, eraseWhole, find, locate } from './model.js';
import { ACTIONS, newId, now, PRIORITIES, stamp } from './records.js';
import { spaced } from './text.js';

/** @type {(home: Home, id: string) => Problem} */
const known = (home, id) => find(home.problems ?? [], id);

// Without an id, adds the problem. Returns its id. "solved" only changes the day of one that is already solved.
/** @type {(home: Home, id: string | null, fields: Subject & { name: string, notes: string, action: string, priority: string, since: string, solved?: string, kind?: string, part?: Part | null, forId?: string, byId?: string }, today: string) => string} */
export function saveProblem(home, id, fields, today) {
  /** @type {Problem} */
  const problem = id ? known(home, id) : { id: newId(), areaId: '', itemId: null, name: '', notes: '', action: '', priority: '', since: '', solved: null, createdAt: now(), updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  checkSubject(home, fields);
  const solved = problem.solved && (fields.solved ?? problem.solved);
  for (const day of [fields.since, solved]) {
    if (day === null) continue;
    if (!isDay(day)) throw new AppError('dateInvalid');
    if (day > today) throw new AppError('dateFuture');
  }
  if (solved && solved < fields.since) throw new AppError('solvedBefore');
  // What comes from a newer version stays as it is.
  const action = ACTIONS.includes(fields.action) || fields.action === problem.action ? fields.action : 'repair';
  const priority = PRIORITIES.includes(fields.priority) || fields.priority === problem.priority ? fields.priority : 'normal';
  Object.assign(problem, { areaId: fields.areaId, itemId: fields.itemId, name, notes: fields.notes.trim(), action, priority, since: fields.since, solved });
  locate(problem, fields);
  assign(problem, { forId: fields.forId, byId: solved ? fields.byId : undefined });
  if (id) stamp(problem);
  else (home.problems ??= []).push(problem);
  return problem.id;
}

// Solved on a day by someone, or open again with null.
/** @type {(home: Home, id: string, day: string | null, byId?: string, today?: string | null) => void} */
export function solveProblem(home, id, day, byId = '', today = day) {
  const problem = known(home, id);
  if (day !== null && !isDay(day)) throw new AppError('dateInvalid');
  if (day && today && day > today && day > problem.since) throw new AppError('dateFuture');
  problem.solved = day && day < problem.since ? problem.since : day; // the clock can have been set back
  assign(problem, { byId: day ? byId : '' });
  stamp(problem);
}

/** @type {(home: Home, id: string) => void} */
export const deleteProblem = (home, id) => eraseWhole(home, known(home, id));
