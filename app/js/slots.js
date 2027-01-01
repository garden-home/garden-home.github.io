// A slot of work: a day, a duration and an area. What fits in it, and giving its day to what is chosen. The slot itself is not saved.
import { postponeTask } from './model.js';
import { assignedTo } from './people.js';
import { allowed, lastEntries, periodOf, plan } from './planning.js';
import { stamp } from './records.js';

const EARLY = 0.75; // the part of its interval after which something repeated can be done again

// Whether what is only to do after that day can already be done then: not before its season, not out of its months, and not when it was done lately.
/** @type {(line: PlannedTask, last: Entry | undefined, day: string) => boolean} */
function isSoonEnough({ task, day: due }, last, day) {
  if (!task.repeat || !last || !due || allowed(periodOf(task), day) !== day) return false;
  const [from, to, at] = [last.date, due, day].map((one) => Date.parse(one));
  return at - from >= EARLY * (to - from);
}

// What to do in a slot, as things will be on that day: what is late, then what is to do, then what is repeated and nearly due. Each one is taken if there
// is still time for it. "left" is what does not fit, and "unknown" what has no duration. "early" is what it is a little soon for, and "dated" what already has
// another day, from today on: it is perhaps in another slot. What someone else does is left out.
/** @typedef {{ chosen: PlannedTask[], left: PlannedTask[], unknown: PlannedTask[], early: PlannedTask[], dated: PlannedTask[] }} Proposal */
/** @type {(home: Home, slot: { day: string, today: string, minutes: number, areaId: string | null, personId?: string }, durationOf: (task: Task) => number | null) => Proposal} */
export function fillSlot(home, { day, today, minutes, areaId, personId }, durationOf) {
  const { late, now, coming } = plan(home, day, { areaId });
  const last = lastEntries(home);
  /** @type {Proposal} */
  const found = { chosen: [], left: [], unknown: [], early: [], dated: [] };
  let free = minutes;
  for (const line of [...late, ...now, ...coming]) {
    const { task } = line;
    const person = assignedTo(home, task);
    if (person && (person.outside || (personId && person.id !== personId))) continue;
    const duration = durationOf(task);
    const isDated = task.due && task.due >= today && task.due !== day && task.dueFrom === (last.get(task.id)?.id ?? null); // see nextDue in planning.js
    if (isDated) found.dated.push(line);
    else if (line.group === 'coming' && !isSoonEnough(line, last.get(task.id), day)) found.early.push(line);
    else if (duration === null) found.unknown.push(line);
    else if (duration > free) found.left.push(line);
    else {
      found.chosen.push(line);
      free -= duration;
    }
  }
  return found;
}

/** @typedef {Pick<Task, 'id' | 'due' | 'dueFrom'>} Former */

// Gives the day of the slot to these tasks. Returns the dates they had, to undo it.
/** @type {(home: Home, ids: string[], day: string) => Former[]} */
export function planSlot(home, ids, day) {
  const former = home.tasks.filter(({ id }) => ids.includes(id)).map(({ id, due, dueFrom }) => ({ id, due, dueFrom }));
  for (const id of ids) postponeTask(home, id, day);
  return former;
}

// A task that was given another date or done since keeps it.
/** @type {(home: Home, former: Former[], day: string) => void} */
export function undoSlot(home, former, day) {
  for (const { id, due, dueFrom } of former) {
    const task = home.tasks.find((one) => one.id === id);
    if (!task || task.due !== day) continue;
    Object.assign(task, { due, dueFrom });
    stamp(task);
  }
}
