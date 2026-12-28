// The changes a person can make. Each one changes the state in place, or throws an AppError: the store then puts it back.
import { isDay } from './days.js';
import { AppError } from './errors.js';
import { GUIDE } from './guide.js';
import { lastEntries, nextDue, planned } from './planning.js';
import { areas, ICONS, ITEM_ICONS, itemsInside, newId, now, openProblems, photosAbout, present, roomsIn, stamp, tasksAbout, tasksIn, UNITS } from './records.js';
import { fold, spaced } from './text.js';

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
 * @param {{ areaId: string, name: string, place: string, notes: string, icon?: string, guide?: string, holds?: boolean, insideId?: string }} fields "holds" and "insideId" stay as they are when they are missing
 */
export function saveItem(home, id, fields) {
  const item = id ? find(home.items, id) : { id: newId(), areaId: '', name: '', place: '', notes: '', updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  if (!areas(home).some((area) => area.id === fields.areaId)) throw new AppError('areaRequired');
  // What is in a room follows it to another area.
  const inside = id && item.areaId !== fields.areaId ? itemsInside(home, item) : [];
  Object.assign(item, { areaId: fields.areaId, name, place: spaced(fields.place), notes: fields.notes.trim() });
  if (fields.icon === '') delete item.icon;
  else if (fields.icon && ITEM_ICONS.includes(fields.icon)) item.icon = fields.icon; // otherwise not chosen: it stays as it is
  if (fields.guide === '') delete item.guide;
  else if (fields.guide && Object.hasOwn(GUIDE, fields.guide)) item.guide = fields.guide;
  if (fields.holds) item.holds = true;
  else if (fields.holds === false) delete item.holds;
  if (fields.insideId === '' || item.holds) delete item.insideId;
  else if (fields.insideId) {
    if (!roomsIn(home, item.areaId).some((room) => room.id === fields.insideId && room.id !== id)) throw new AppError('notFound');
    item.insideId = fields.insideId;
  }
  if (!item.holds) delete item.shapeId;
  if (item.holds) for (const one of inside) { one.areaId = item.areaId; stamp(one); }
  if (id) stamp(item);
  else home.items.push(item);
  return item.id;
}

// What is in a room is not deleted with it: it stays in the area.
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

// Without an id, adds the task. Returns its id. "due" is the next date: left as it was, it keeps following the repetition.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {Subject & { name: string, notes: string, repeat: Repeat | null, season: Season | null, due: string | null }} fields
 * @param {string} today
 */
export function saveTask(home, id, fields, today) {
  /** @type {Task} */
  const task = id ? find(home.tasks, id) : { id: newId(), areaId: '', itemId: null, name: '', notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: now(), updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  checkSubject(home, fields);
  checkRepeat(fields.repeat);
  const { season } = fields;
  if (!season) task.season = null;
  else if (season.from !== task.season?.from || season.to !== task.season.to) task.season = { from: season.from, to: season.to, since: today };
  if (fields.due !== nextDue(task, lastEntries(home).get(task.id))) setDue(home, task, fields.due);
  Object.assign(task, { areaId: fields.areaId, itemId: fields.itemId, name, notes: fields.notes.trim(), repeat: season ? null : fields.repeat });
  if (id) stamp(task);
  else home.tasks.push(task);
  return task.id;
}

// Adds several tasks to an area, or to one of its items: all of them or none.
/**
 * @param {Home} home
 * @param {string} areaId
 * @param {{ name: string, repeat: Repeat | null, season: Season | null, itemId?: string, notes?: string, due?: string | null }[]} tasks
 * @param {string} today
 */
export function addTasks(home, areaId, tasks, today) {
  if (!tasks.length) throw new AppError('nothingChosen');
  for (const task of tasks) saveTask(home, null, { areaId, itemId: null, notes: '', due: null, ...task }, today);
}

/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteTask(home, id) {
  erase(find(home.tasks, id));
}

/**
 * @param {Home} home
 * @param {string} id
 * @param {string} due
 */
export function postponeTask(home, id, due) {
  const task = find(home.tasks, id);
  setDue(home, task, due);
  stamp(task);
}

// Remembers that a task was done. Returns the id of what was added, to undo it.
/**
 * @param {Home} home
 * @param {string} id
 * @param {string} date
 */
export function completeTask(home, id, date) {
  const task = find(home.tasks, id);
  if (planned(task, lastEntries(home).get(id), date).group === 'done') throw new AppError('notFound'); // done in another tab meanwhile
  const entry = { id: newId(), taskId: id, areaId: task.areaId, itemId: task.itemId, name: task.name, date, comment: '', createdAt: now(), updatedAt: now() };
  home.entries.push(entry);
  return entry.id;
}

// Without an id, adds something done without a task. "about" is its name and subject: null leaves them as they are.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ date: string, comment: string, about: (Subject & { name: string }) | null }} fields
 * @param {string} today
 */
export function saveEntry(home, id, { date, comment, about }, today) {
  /** @type {Entry} */
  const entry = id ? find(home.entries, id) : { id: newId(), taskId: null, areaId: '', itemId: null, name: '', date, comment: '', createdAt: now(), updatedAt: now() };
  if (!isDay(date)) throw new AppError('dateInvalid');
  if (date > today) throw new AppError('dateFuture');
  if (about) {
    const name = spaced(about.name);
    if (!name) throw new AppError('nameRequired');
    checkSubject(home, about);
    Object.assign(entry, { areaId: about.areaId, itemId: about.itemId, name });
  }
  Object.assign(entry, { date, comment: comment.trim() });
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
