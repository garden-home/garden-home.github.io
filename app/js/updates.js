// The tasks that are not as the guide, or the usual tasks, propose them now, and bringing them up to date.
import { datesKey, find, giveDates, isCalled } from './model.js';
import { lastEntries } from './planning.js';
import { groupOf, itemOf, present, stamp, tasksAbout, tasksIn } from './records.js';
import { fold } from './text.js';

// A task and what it would be. It is "as before" when it is still what an older version proposed: the person did not choose its dates.
// A task that is right for one of the items it is about is left out, and so is one that is over. What an item does not have was the choice of the person.
/** @type {(home: Home, proposals: Proposal[]) => Outdated[]} */
export function outdated(home, proposals) {
  const last = lastEntries(home);
  /** @type {Map<string, Outdated | null>} */
  const found = new Map();
  for (const { areaId, itemId, tasks } of proposals) {
    const item = itemId ? itemOf(home, { itemId }) : undefined;
    const around = item && groupOf(home, item);
    const own = item ? [...tasksAbout(home, item.id), ...(around ? tasksAbout(home, around.id) : [])] : tasksIn(home, areaId).filter((task) => !task.itemId);
    for (const task of own.filter((one) => one.repeat || one.season || !last.has(one.id))) {
      const wanted = tasks.find((one) => isCalled(task, one));
      if (!wanted) continue;
      const isRenamed = (wanted.formerNames ?? []).some((name) => fold(name) === fold(task.name));
      const isSame = datesKey(task) === datesKey(wanted);
      if (isSame && !isRenamed) found.set(task.id, null);
      else if (!found.has(task.id)) {
        const asBefore = isSame || (wanted.formerDates ?? []).some((dates) => datesKey(dates) === datesKey(task));
        found.set(task.id, { task, next: { ...wanted, name: isRenamed ? wanted.name : task.name }, asBefore });
      }
    }
  }
  return [...found.values()].flatMap((one) => one ?? []);
}

/** @typedef {{ tasks: { copy: Task, updatedAt: string }[], skipped: { id: string, season: number }[] }} Former what to put back, to undo an update */

// Gives their new dates to these tasks. Everything else stays: what was done, the notes, the duration and the person.
/** @type {(home: Home, changes: Outdated[], today: string) => Former} */
export function updateTasks(home, changes, today) {
  const copies = changes.map(({ task }) => structuredClone(find(home.tasks, task.id)));
  const ids = new Set(copies.map(({ id }) => id));
  const skipped = present(home.entries).flatMap(({ id, taskId, season }) => (taskId && ids.has(taskId) && season !== undefined ? [{ id, season }] : []));
  for (const { task, next } of changes) giveDates(home, find(home.tasks, task.id), next, today);
  return { tasks: copies.map((copy) => ({ copy, updatedAt: find(home.tasks, copy.id).updatedAt })), skipped };
}

// A task that was changed since keeps its change.
/** @type {(home: Home, former: Former) => void} */
export function undoUpdate(home, { tasks, skipped }) {
  const back = new Set();
  for (const { copy, updatedAt } of tasks) {
    const task = home.tasks.find(({ id }) => id === copy.id);
    if (!task || task.deletedAt || task.updatedAt !== updatedAt) continue;
    if (!copy.months) delete task.months;
    Object.assign(task, copy, { updatedAt });
    stamp(task);
    back.add(task.id);
  }
  for (const { id, season } of skipped) {
    const entry = present(home.entries).find((one) => one.id === id);
    if (!entry || !back.has(entry.taskId) || entry.season === season) continue;
    entry.season = season;
    stamp(entry);
  }
}
