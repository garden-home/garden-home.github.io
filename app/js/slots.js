// A slot of work: a day, a duration and an area. What fits in it, and giving its day to what is chosen. The slot itself is not saved.
import { postponeTask } from './model.js';
import { assignedTo } from './people.js';
import { plan } from './planning.js';
import { stamp } from './records.js';

// What to do in a slot, as things will be on that day: what is late, then what is to do, then what comes within a month. Each one is taken if there is
// still time for it. "left" is what does not fit, and "unknown" what has no duration. What someone else does, or what was planned for a later day, is left out.
/** @type {(home: Home, slot: { day: string, minutes: number, areaId: string | null, personId?: string }, durationOf: (task: Task) => number | null) => { chosen: PlannedTask[], left: PlannedTask[], unknown: PlannedTask[] }} */
export function fillSlot(home, { day, minutes, areaId, personId }, durationOf) {
  const { late, now, coming } = plan(home, day, { areaId });
  /** @type {ReturnType<typeof fillSlot>} */
  const found = { chosen: [], left: [], unknown: [] };
  let free = minutes;
  for (const line of [...late, ...now, ...coming.filter(({ task, bound }) => !task.season || bound)]) {
    const person = assignedTo(home, line.task);
    if (person && (person.outside || (personId && person.id !== personId))) continue;
    const duration = durationOf(line.task);
    if (duration === null) found.unknown.push(line);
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
