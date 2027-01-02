// The changes a person can make. Each one changes the state in place, or throws an AppError: the store then puts it back.
import { isDay } from './days.js';
import { AppError } from './errors.js';
import { GUIDE } from './guide.js';
import { allowed, gathered, lastEntries, nextDue, periodOf, planned, roundOf, seasonInstead, skippedSeason } from './planning.js';
import { areas, contentsOf, groupOf, groupsIn, hold, ICONS, ITEM_ICONS, itemOf, itemsInside, membersOf, newId, now, openProblems, photosAbout, present, roomOf, roomsIn, stamp, tasksAbout, tasksIn, TRADES, UNITS } from './records.js';
import { compare, fold, spaced } from './text.js';

/**
 * @template {Dated} T
 * @param {T[]} records
 * @param {string} id
 */
export function find(records, id) {
  const record = records.find((r) => r.id === id && !r.deletedAt);
  if (!record) throw new AppError('notFound'); // deleted in another tab meanwhile
  return record;
}

/** @param {Dated} record */
export function erase(record) {
  stamp(record);
  record.deletedAt = record.updatedAt;
}

// With its photos.
/** @type {(home: Home, record: Item | Problem | Entry) => void} */
export function eraseWhole(home, record) {
  erase(record);
  photosAbout(home, record.id).forEach(erase);
}

// Without an id, adds the area. Returns its id.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ name: string, icon: string }} fields
 */
export function saveArea(home, id, fields) {
  const area = id ? find(home.areas, id) : { id: newId(), name: '', icon: '', updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  if (areas(home).some((other) => other.id !== area.id && fold(other.name) === fold(name))) throw new AppError('areaExists');
  area.name = name;
  area.icon = ICONS.includes(fields.icon) ? fields.icon : 'other';
  if (id) stamp(area);
  else home.areas.push(area);
  return area.id;
}

/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteArea(home, id) {
  const area = find(home.areas, id);
  if (areas(home).length === 1) throw new AppError('lastArea');
  // First, as they are found through their items. What is over stays, like the journal.
  tasksIn(home, id).forEach(erase);
  openProblems(home, { areaId: id }).forEach((problem) => eraseWhole(home, problem));
  erase(area);
  present(home.items).filter((item) => item.areaId === id).forEach((item) => eraseWhole(home, item));
}

// Without an id, adds the item. Returns its id.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ areaId: string, name: string, notes: string, icon?: string, guide?: string, holds?: boolean, insideId?: string, gathers?: boolean, groupId?: string }} fields the last four stay as they are when they are missing
 */
export function saveItem(home, id, fields) {
  const item = id ? find(home.items, id) : { id: newId(), areaId: '', name: '', place: '', notes: '', updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  if (!areas(home).some((area) => area.id === fields.areaId)) throw new AppError('areaRequired');
  // What is in a room or a group follows it to another area, with what is in a group of this room.
  const moved = id && item.areaId !== fields.areaId;
  const inside = new Set(moved ? contentsOf(home, item).flatMap((one) => [one, ...membersOf(home, one)]) : []);
  // An item that is no longer a room lets go of what it contained: becoming one again later does not take it back.
  const released = fields.holds === false ? itemsInside(home, item) : [];
  const left = fields.holds || fields.gathers === false ? membersOf(home, item) : []; // the same for a group
  const staying = new Set([...released, ...left].flatMap((one) => [one, ...membersOf(home, one)])); // in their area, even if this one moves
  // The place was a text that is no longer used. Older versions need the field: what was typed there goes away with the next change.
  Object.assign(item, { areaId: fields.areaId, name, place: '', notes: fields.notes.trim() });
  if (fields.icon === '') delete item.icon;
  else if (fields.icon && ITEM_ICONS.includes(fields.icon)) item.icon = fields.icon; // otherwise not chosen: it stays as it is
  if (fields.guide === '') delete item.guide;
  else if (fields.guide && (Object.hasOwn(GUIDE, fields.guide) || present(home.guides ?? []).some(({ id: entry }) => entry === fields.guide))) item.guide = fields.guide;
  if (fields.holds) item.holds = true;
  else if (fields.holds === false) delete item.holds;
  if (item.holds) delete item.gathers;
  else if (fields.gathers) item.gathers = true;
  else if (fields.gathers === false) delete item.gathers;
  if (fields.insideId === '' || item.holds) delete item.insideId;
  else if (fields.insideId) {
    if (!roomsIn(home, item.areaId).some((room) => room.id === fields.insideId && room.id !== id)) throw new AppError('notFound');
    item.insideId = fields.insideId;
  }
  if (fields.groupId === '' || item.holds || item.gathers) delete item.groupId;
  else if (fields.groupId) {
    if (!groupsIn(home, item.areaId).some((group) => group.id === fields.groupId && group.id !== id)) throw new AppError('notFound');
    item.groupId = fields.groupId;
  }
  if (!item.holds) delete item.shapeId;
  for (const one of released) { delete one.insideId; hold(home, one); stamp(one); }
  for (const one of left) { delete one.groupId; hold(home, one); stamp(one); }
  const following = item.holds || item.gathers ? [...inside].filter((one) => !staying.has(one)) : [];
  for (const one of following) { one.areaId = item.areaId; stamp(one); }
  // A room or a group that stayed in the other area no longer has it.
  for (const one of moved ? [item, ...following] : []) {
    if (!roomOf(home, one)) delete one.insideId;
    if (!groupOf(home, one)) delete one.groupId;
  }
  for (const one of [item, ...following]) hold(home, one);
  if (id) stamp(item);
  else home.items.push(item);
  return item.id;
}

// Changes what a group contains: the items of its area that are told. Another one is only taken out if it was "shown", as another device can have
// added it meanwhile.
/** @type {(home: Home, groupId: string, ids: string[], shown?: string[] | null) => void} */
export function saveMembers(home, groupId, ids, shown = null) {
  const group = find(home.items, groupId);
  const members = ids.map((id) => find(home.items, id));
  if (!group.gathers || members.some((item) => item.holds || item.gathers || item.areaId !== group.areaId)) throw new AppError('notFound');
  for (const item of membersOf(home, group)) if (!ids.includes(item.id) && (!shown || shown.includes(item.id))) { delete item.groupId; hold(home, item); stamp(item); }
  for (const item of members) if (item.groupId !== groupId) { item.groupId = groupId; hold(home, item); stamp(item); }
}

// The group of an area that has this name, other than the item that goes in it, or a new one. Returns its id.
/** @type {(home: Home, areaId: string, name: string, except?: string) => string} */
export const groupNamed = (home, areaId, name, except = undefined) => groupsIn(home, areaId).find((group) => group.id !== except && fold(spaced(group.name)) === fold(spaced(name)))?.id
  ?? saveItem(home, null, { areaId, name, notes: '', gathers: true });

/** @param {Season | null | undefined} months */
const monthsKey = (months) => (months ? `${months.from}-${months.to}` : '');

// What makes two tasks the same one: their name, when they are repeated and what they are about.
/** @param {Task} task */
const sameness = ({ name, repeat, season, months, kind, part }) => JSON.stringify([fold(name), repeat && [repeat.every, repeat.unit], season && [season.from, season.to], monthsKey(periodOf({ repeat, season, months })), kind, part && [part.id, part.side]]);

// The tasks that several items of a group each have, or that one of them has like the group itself. "count" is the number of these items.
/** @type {(home: Home, groupId: string) => { key: string, task: Task, count: number }[]} */
export function sharedTasks(home, groupId) {
  const last = lastEntries(home);
  const open = (/** @type {string} */ id) => tasksAbout(home, id).filter((task) => task.repeat || task.season || !last.has(task.id));
  const own = new Set(open(groupId).map(sameness));
  /** @type {Map<string, Task[]>} */
  const found = new Map();
  for (const task of membersOf(home, find(home.items, groupId)).flatMap(({ id }) => open(id))) found.set(sameness(task), [...(found.get(sameness(task)) ?? []), task]);
  return [...found].map(([key, tasks]) => ({ key, task: tasks[0], count: new Set(tasks.map(({ itemId }) => itemId)).size })).filter(({ key, count }) => count > 1 || own.has(key));
}

// The notes of several tasks, each one once.
/** @param {string[]} notes */
const together = (notes) => notes.reduce((all, one) => (all.includes(one) ? all : [all, one].filter(Boolean).join('\n')), '');

// The day from which a task is to do. Today if it is already.
/** @type {(when: Planned, today: string) => string} */
const dayOf = ({ day, bound }, today) => (!day || (bound === 'until' && day > today) ? today : day);

// Makes a single task of the group of these ones, for the earliest of their dates. What was done stays in the journal. "fresh" are the tasks that were
// only just added with the group: they have no date of their own yet.
/** @type {(home: Home, groupId: string, keys: string[], today: string, fresh?: string[]) => void} */
export function joinTasks(home, groupId, keys, today, fresh = []) {
  const group = find(home.items, groupId);
  const last = lastEntries(home);
  for (const { key } of sharedTasks(home, groupId).filter((shared) => keys.includes(shared.key))) {
    const tasks = membersOf(home, group).flatMap(({ id }) => tasksAbout(home, id)).filter((task) => sameness(task) === key && (task.repeat || task.season || !last.has(task.id)));
    const [first] = tasks;
    const known = tasksAbout(home, groupId).find((task) => sameness(task) === key && (task.repeat || task.season || !last.has(task.id)));
    const id = known?.id ?? saveTask(home, null, {
      areaId: group.areaId, itemId: groupId, name: first.name, notes: '', repeat: first.repeat, season: first.season, months: first.months, due: null,
    }, today);
    const task = find(home.tasks, id);
    if (!known) Object.assign(task, located(first));
    if (!known && tasks.every(({ forId }) => forId === first.forId)) assign(task, first); // or else it is for nobody
    // The task of the group is for all its items: those without a duration are counted like the others.
    const durations = tasks.flatMap(({ duration }) => duration ?? []);
    if (!task.duration && durations.length) setDuration(task, Math.min(LONGEST, Math.round(durations.reduce((sum, one) => sum + one, 0) / durations.length * membersOf(home, group).length)));
    task.notes = together([task.notes, ...tasks.map(({ notes }) => notes)]);
    const earliest = tasks.map((one) => dayOf(planned(one, last.get(one.id), today), today)).sort()[0];
    if (!known || fresh.includes(id)) {
      // The first one to do gives its date, if it has one. Otherwise its season, which waits for the next one if this one is over for all of them.
      const [soonest] = tasks.map((one) => planned(one, last.get(one.id), today)).sort((x, y) => compare(dayOf(x, today), dayOf(y, today)) || compare(x.day ?? '', y.day ?? ''));
      setDue(home, task, soonest.bound ? null : soonest.day);
      if (task.season) {
        // Without the days they are planned: the season stays over if it was done for all of them.
        const next = tasks.map((one) => planned({ ...one, due: null, dueFrom: last.get(one.id)?.id ?? null }, last.get(one.id), today));
        const waits = soonest.bound === 'from' ? soonest.day : !soonest.bound && next.every(({ bound }) => bound === 'from') ? next.map(({ day }) => day ?? today).sort()[0] : null;
        task.season.since = waits ?? tasks.flatMap(({ season }) => season?.since ?? []).sort()[0];
      }
    } else if (earliest < dayOf(planned(task, last.get(id), today), today)) setDue(home, task, earliest);
    stamp(task);
    tasks.forEach(erase);
  }
}

// What is in a room or a group is not deleted with it: it stays in the area.
/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteItem(home, id) {
  tasksAbout(home, id).forEach(erase);
  openProblems(home, { itemId: id }).forEach((problem) => eraseWhole(home, problem));
  eraseWhole(home, find(home.items, id));
}

/**
 * @param {Home} home
 * @param {Subject} subject
 */
export function checkSubject(home, { areaId, itemId }) {
  if (!areas(home).some((area) => area.id === areaId)) throw new AppError('areaRequired');
  if (itemId) find(home.items, itemId);
}

/** @param {Repeat | null} repeat */
function checkRepeat(repeat) {
  if (repeat && !(UNITS.includes(repeat.unit) && Number.isInteger(repeat.every) && repeat.every >= 1 && repeat.every <= 999)) throw new AppError('repeatInvalid');
}

// Changes the trade and the part of the plan of a problem or a task. What is not told stays as it is, and so does the trade of a newer version.
/** @type {(record: Located, fields: { kind?: string, part?: Part | null }) => void} */
export function locate(record, { kind, part }) {
  if (kind === '') delete record.kind;
  else if (kind && TRADES.includes(kind)) record.kind = kind;
  if (part === null) delete record.part;
  else if (part) record.part = part;
}

// Who something is for, and who did it. Empty is for nobody, and what is missing stays as it was.
/** @type {(record: Assigned, fields: Assigned) => void} */
export function assign(record, fields) {
  for (const key of /** @type {const} */ (['forId', 'byId'])) {
    if (fields[key]) record[key] = fields[key];
    else if (fields[key] === '') delete record[key];
  }
}

// The same trade and part of the plan, for another record. Unlike what a person chooses, a trade of a newer version is copied too.
/** @type {(record: Located) => Located} */
const located = ({ kind, part }) => structuredClone({ ...(kind && { kind }), ...(part && { part }) });

// What was skipped tells for which season: it follows the task to another one. Without a season, only its day counts.
/** @type {(home: Home, id: string, former: Season, season: Season | null) => void} */
function moveSkipped(home, id, former, season) {
  for (const entry of present(home.entries)) {
    if (entry.taskId !== id || entry.season === undefined) continue;
    if (season) entry.season = seasonInstead(former, { ...entry, season: entry.season }, season);
    else delete entry.season;
    stamp(entry);
  }
}

// The date chosen counts until the task is done once more: see nextDue in planning.js.
/**
 * @param {Home} home
 * @param {Task} task
 * @param {string | null} due
 */
function setDue(home, task, due) {
  if (due !== null && !isDay(due)) throw new AppError('dateInvalid');
  task.due = due;
  task.dueFrom = lastEntries(home).get(task.id)?.id ?? null;
}

export const LONGEST = 5999; // minutes, almost 100 hours

// How long a task takes. Null is for nothing known, and what is missing stays as it was.
/** @type {(task: Task, duration?: number | null) => void} */
function setDuration(task, duration) {
  if (duration === null) delete task.duration;
  else if (duration !== undefined) {
    if (!Number.isInteger(duration) || duration < 1 || duration > LONGEST) throw new AppError('durationInvalid');
    task.duration = duration;
  }
}

// The months a repeated task is limited to, null for all the year. What is missing stays as it was, unless the repetition has no such months.
/** @type {(task: Task, months?: Season | null) => void} */
function limitTo(task, months = task.months) {
  if (months && ![months.from, months.to].every((month) => Number.isInteger(month) && month >= 1 && month <= 12)) throw new AppError('repeatInvalid');
  const period = periodOf({ repeat: task.repeat, season: task.season, months: months ?? undefined });
  if (!period) delete task.months;
  else if (monthsKey(period) !== monthsKey(task.months)) task.months = { from: period.from, to: period.to };
}

// Without an id, adds the task. Returns its id. "due" is the next date: left as it was, it keeps following the repetition.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {Subject & { name: string, notes: string, repeat: Repeat | null, season: Season | null, months?: Season | null, due: string | null, kind?: string, part?: Part | null, forId?: string, duration?: number | null }} fields
 * @param {string} today
 */
export function saveTask(home, id, fields, today) {
  /** @type {Task} */
  const task = id ? find(home.tasks, id) : { id: newId(), areaId: '', itemId: null, name: '', notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: now(), updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  checkSubject(home, fields);
  checkRepeat(fields.repeat);
  if (fields.duration !== task.duration) setDuration(task, fields.duration); // one of a newer version can be longer
  const { season } = fields;
  let { due } = fields;
  if (id && task.season && (season?.from !== task.season.from || season.to !== task.season.to)) moveSkipped(home, id, task.season, season);
  if (!season) task.season = null;
  else if (season.from !== task.season?.from || season.to !== task.season.to) {
    if (task.season) due = null; // planned for the former season
    task.season = { from: season.from, to: season.to, since: today };
  }
  const isNewDate = due !== nextDue(task, lastEntries(home).get(task.id));
  if (isNewDate) setDue(home, task, due);
  Object.assign(task, { areaId: fields.areaId, itemId: fields.itemId, name, notes: fields.notes.trim(), repeat: season ? null : fields.repeat });
  const former = monthsKey(task.months);
  limitTo(task, fields.months);
  // A date chosen before the task was limited to other months does not take it out of them.
  const next = nextDue(task, lastEntries(home).get(task.id));
  if (id && !isNewDate && next && monthsKey(task.months) !== former && allowed(periodOf(task), next) !== next) setDue(home, task, null);
  locate(task, fields);
  assign(task, { forId: fields.forId });
  if (id) stamp(task);
  else home.tasks.push(task);
  return task.id;
}

// Adds several tasks to an area, or to one of its items: all of them or none.
/**
 * @param {Home} home
 * @param {string} areaId
 * @param {{ name: string, repeat: Repeat | null, season: Season | null, months?: Season, itemId?: string, notes?: string, due?: string | null, forId?: string }[]} tasks
 * @param {string} today
 */
export function addTasks(home, areaId, tasks, today) {
  if (!tasks.length) throw new AppError('nothingChosen');
  for (const task of tasks) saveTask(home, null, { areaId, itemId: null, notes: '', due: null, ...task }, today);
}

// What tells two dates apart.
export const datesKey = (/** @type {{ repeat: Repeat | null, season: Season | null, months?: Season }} */ { repeat, season, months }) => JSON.stringify([repeat && [repeat.every, repeat.unit], season && [season.from, season.to], monthsKey(periodOf({ repeat, season, months }))]);

// A task was saved with its name in the language of the device that added it, which can be another one.
/** @type {(task: Task, plain: PlainTask) => boolean} */
export const isCalled = (task, { name, names = [] }) => [name, ...names].some((text) => fold(text) === fold(task.name));

// What it takes for the tasks of an item to follow an entry of the guide that was changed. Only what changed counts: a task that the item does not
// have was the choice of the person, like a period that the entry did not touch. A task without "next" is to delete, and "next" alone is to add.
// What is new goes to the group when it has the same entry, and not to each of its items too.
/** @type {(home: Home, itemId: string, before: PlainTask[], after: PlainTask[]) => { task?: Task, next?: PlainTask }[]} */
export function stepsToFollow(home, itemId, before, after) {
  const item = itemOf(home, { itemId });
  const around = item && groupOf(home, item);
  const own = tasksAbout(home, itemId);
  const shared = around ? tasksAbout(home, around.id) : [];
  return [
    ...before.flatMap((former) => {
      const task = own.find((one) => isCalled(one, former));
      const wanted = after.find(({ id }) => id === former.id);
      if (!task) return [];
      if (!wanted) return [{ task }];
      const { repeat, season, months } = datesKey(former) === datesKey(wanted) ? task : wanted;
      const next = { ...wanted, name: former.name === wanted.name ? task.name : wanted.name, repeat, season, months };
      return next.name === task.name && datesKey(next) === datesKey(task) ? [] : [{ task, next }];
    }),
    ...(around?.guide && around.guide === item?.guide ? [] : after).filter((next) => !before.some(({ id }) => id === next.id) && ![...own, ...shared].some((one) => isCalled(one, next))).map((next) => ({ next })),
  ];
}

// Whether an item has all the tasks of an entry, with its dates, by itself or with its group.
/** @type {(home: Home, itemId: string, tasks: PlainTask[]) => boolean} */
export function followsEntry(home, itemId, tasks) {
  const item = itemOf(home, { itemId });
  const around = item && groupOf(home, item);
  const own = [...tasksAbout(home, itemId), ...(around ? tasksAbout(home, around.id) : [])];
  return tasks.every((wanted) => own.some((task) => isCalled(task, wanted) && datesKey(task) === datesKey(wanted)));
}

// Gives to a task the name and the dates that an entry proposes. The rest of it stays. The date of a repeated task means nothing for a season.
/** @type {(home: Home, task: Task, next: PlainTask, today: string) => void} */
export function giveDates(home, task, { name, repeat, season, months = undefined }, today) {
  saveTask(home, task.id, { ...task, name, repeat, season, months: months ?? null, due: season && !task.season ? null : nextDue(task, lastEntries(home).get(task.id)) }, today);
}

// Gives to these items the changes of an entry. What was done stays in the journal.
/** @type {(home: Home, itemIds: string[], before: PlainTask[], after: PlainTask[], today: string) => void} */
export function followEntry(home, itemIds, before, after, today) {
  for (const item of present(home.items).filter(({ id }) => itemIds.includes(id))) {
    for (const { task, next } of stepsToFollow(home, item.id, before, after)) {
      if (task && next) giveDates(home, task, next, today);
      else if (task) erase(task);
      else if (next) saveTask(home, null, { areaId: item.areaId, itemId: item.id, name: next.name, notes: next.notes ?? '', repeat: next.repeat, season: next.season, months: next.months, due: next.due ?? null, forId: next.forId }, today);
    }
  }
}

/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteTask(home, id) {
  erase(find(home.tasks, id));
}

// Gives another date to a task, or none with null: a task in a season is then only in its season.
/**
 * @param {Home} home
 * @param {string} id
 * @param {string | null} due
 */
export function postponeTask(home, id, due) {
  const task = find(home.tasks, id);
  setDue(home, task, due);
  stamp(task);
}

// Tells who a task is for. Empty is for nobody.
/** @type {(home: Home, id: string, forId: string) => void} */
export function assignTask(home, id, forId) {
  const task = find(home.tasks, id);
  assign(task, { forId });
  stamp(task);
}

// The day something was done.
/** @type {(date: string, today: string) => void} */
function checkPast(date, today) {
  if (!isDay(date)) throw new AppError('dateInvalid');
  if (date > today) throw new AppError('dateFuture');
}

// Remembers that a task was done. Returns the id of what was added, to undo it. For a group, "ids" are the items it was done for: if some are
// left, the task is still to do for them. "date" can be before today: like one that is corrected in the journal, it does not change the round.
/**
 * @param {Home} home
 * @param {string} id
 * @param {string} date
 * @param {string[] | null} ids null for all of them
 * @param {string} byId who did it, if it is known
 * @param {string} today
 */
export function completeTask(home, id, date, ids = null, byId = '', today = date) {
  const task = find(home.tasks, id);
  checkPast(date, today);
  if (planned(task, lastEntries(home).get(id), today).group === 'done') throw new AppError('notFound'); // done in another tab meanwhile
  /** @type {Entry} */
  const entry = { id: newId(), taskId: id, areaId: task.areaId, itemId: task.itemId, name: task.name, date, comment: '', createdAt: now(), updatedAt: now() };
  Object.assign(entry, located(task));
  assign(entry, { byId });
  if (gathered(home, task).length) {
    const { left, round } = roundOf(home, task, today);
    entry.doneIds = left.map((item) => item.id).filter((one) => !ids || ids.includes(one));
    if (!entry.doneIds.length) throw new AppError('nothingChosen');
    entry.round = round;
    if (entry.doneIds.length < left.length) Object.assign(entry, { taskId: null, partOf: id, leftIds: left.map((item) => item.id).filter((one) => !entry.doneIds?.includes(one)) }); // a version that does not know the groups leaves the task open
  }
  home.entries.push(entry);
  return entry.id;
}

// Gives up a task this time: a repeated one comes back the next time, and one to do once is over. It is in the journal, and undone like the rest.
/** @type {(home: Home, id: string, date: string) => string} */
export function skipTask(home, id, date) {
  const task = find(home.tasks, id);
  const season = task.season ? { season: skippedSeason(home, task, date) } : {};
  const entry = completeTask(home, id, date);
  Object.assign(find(home.entries, entry), { skipped: true, ...season });
  return entry;
}

// Without an id, adds something done without a task. "about" is its name and subject: null leaves them as they are.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ date: string, comment: string, about: (Subject & { name: string }) | null, byId?: string }} fields
 * @param {string} today
 */
export function saveEntry(home, id, { date, comment, about, byId }, today) {
  /** @type {Entry} */
  const entry = id ? find(home.entries, id) : { id: newId(), taskId: null, areaId: '', itemId: null, name: '', date, comment: '', createdAt: now(), updatedAt: now() };
  checkPast(date, today);
  if (about) {
    const name = spaced(about.name);
    if (!name) throw new AppError('nameRequired');
    checkSubject(home, about);
    Object.assign(entry, { areaId: about.areaId, itemId: about.itemId, name });
  }
  Object.assign(entry, { date, comment: comment.trim() });
  assign(entry, { byId });
  if (id) stamp(entry);
  else home.entries.push(entry);
}

// The task comes back as it was before.
/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteEntry(home, id) {
  eraseWhole(home, find(home.entries, id));
}
