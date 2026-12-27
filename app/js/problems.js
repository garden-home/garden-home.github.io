// The changes made to the problems and points to watch. They work as in model.js.
import { isDay } from './days.js';
import { AppError } from './errors.js';
import { checkSubject, erase, find } from './model.js';
import { IMPORTANCES, newId, now, stamp } from './records.js';
import { spaced } from './text.js';

/** @type {(home: Home, id: string) => Problem} */
const known = (home, id) => find(home.problems ?? [], id);

// Without an id, adds the problem. Returns its id. "solved" only changes the day of one that is already solved.
/** @type {(home: Home, id: string | null, fields: Subject & { name: string, notes: string, importance: string, since: string, solved?: string }, today: string) => string} */
export function saveProblem(home, id, fields, today) {
  /** @type {Problem} */
  const problem = id ? known(home, id) : { id: newId(), areaId: '', itemId: null, name: '', notes: '', importance: '', since: '', solved: null, createdAt: now(), updatedAt: now() };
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
  // The importance of a newer version stays as it is.
  const importance = IMPORTANCES.includes(fields.importance) || fields.importance === problem.importance ? fields.importance : 'fix';
  Object.assign(problem, { areaId: fields.areaId, itemId: fields.itemId, name, notes: fields.notes.trim(), importance, since: fields.since, solved });
  if (id) stamp(problem);
  else (home.problems ??= []).push(problem);
  return problem.id;
}

// Solved on a day, or open again with null.
/** @type {(home: Home, id: string, day: string | null) => void} */
export function solveProblem(home, id, day) {
  const problem = known(home, id);
  problem.solved = day && day < problem.since ? problem.since : day; // the clock can have been set back
  stamp(problem);
}

/** @type {(home: Home, id: string) => void} */
export const deleteProblem = (home, id) => erase(known(home, id));
