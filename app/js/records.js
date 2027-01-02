// What the app holds, and how to read it. Every record carries "updatedAt", and deletions are marked ("deletedAt"), so that two
// phones can be merged later. Records are only changed in model.js.
import { compare, fold } from './text.js';

export const ICONS = ['garden', 'house', 'pool', 'garage', 'tools', 'vehicle', 'animal', 'other']; // stored values
// Of an item, stored too: it has the one of its area without any.
export const ITEM_ICONS = ['tree', 'hedge', 'flower', 'watering', 'mower', 'tap', 'pool', 'boiler', 'radiator', 'stove', 'fan', 'lamp', 'socket', 'alarm', 'toilet', 'shower', 'bath', 'toothbrush', 'towel', 'bed', 'appliance', 'garage', 'shed', 'sauna', 'roof', 'gutter', 'shutter', 'gate', 'fence', 'wall', 'picture', 'lock', 'tools', 'vehicle', 'animal'];

// Of a problem: what to do about it, and how much it matters, the most important first.
export const ACTIONS = ['repair', 'watch'];
export const PRIORITIES = ['high', 'normal', 'low'];

// What a problem or a task is about in the building, and what can be told about each part of the plan: the usual one first.
export const TRADES = ['door', 'window', 'lock', 'shutter', 'wall', 'plumbing', 'electricity', 'heating', 'roof'];
/** @type {Record<string, string[]>} */
export const PART_TRADES = { door: ['door', 'lock', 'shutter', 'electricity'], window: ['window', 'shutter', 'lock'], gate: ['shutter', 'lock', 'electricity'], fence: ['wall'], gutter: ['roof', 'plumbing'], roof: ['roof', 'electricity', 'plumbing'], wall: ['wall', 'plumbing', 'electricity', 'heating'] };

export const UNITS = ['day', 'week', 'month', 'year']; // of a repetition

// The area every device starts with. It has the same id and date everywhere: two phones share it once they are synchronized.
export const FIRST_AREA = 'garden';

/** @returns {Home} */
export const createHome = () => ({
  version: 1,
  areas: [{ id: FIRST_AREA, name: '', icon: 'garden', updatedAt: '1970-01-01T00:00:00.000Z' }],
  items: [],
  tasks: [],
  entries: [],
});

export const now = () => new Date().toISOString();

// Always later than the previous change, even if a phone's clock is behind.
/** @param {Dated} record changed in place */
export function stamp(record) {
  const next = new Date(Date.parse(record.updatedAt) + 1).toISOString();
  record.updatedAt = now() > next ? now() : next;
}

export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

/**
 * @template {Dated} T
 * @param {T[]} records
 */
export const present = (records) => records.filter((record) => !record.deletedAt);

/** @param {Home} home */
export const areas = (home) => present(home.areas);

// The area and the item of a record. The deleted ones are still known, for what is only remembered.
/**
 * @param {Home} home
 * @param {{ itemId?: string | null }} record
 */
export const itemOf = (home, { itemId }) => (itemId ? home.items.find((item) => item.id === itemId) : undefined);

// What is about an item is in the area of this item, even if it moved since.
/**
 * @param {Home} home
 * @param {{ areaId: string, itemId?: string | null }} record
 * @returns {Area}
 */
export function areaOf(home, record) {
  const { areaId } = itemOf(home, record) ?? record;
  return home.areas.find((area) => area.id === areaId) ?? home.areas[0];
}

// One that a newer version added is not known here: it is kept, but the one of the area is shown.
/** @type {(home: Home, item: Item) => string} */
export const iconOf = (home, item) => (item.icon && ITEM_ICONS.includes(item.icon) ? item.icon : areaOf(home, item).icon);

/**
 * @param {Home} home
 * @param {string} areaId
 */
export const tasksIn = (home, areaId) => present(home.tasks).filter((task) => areaOf(home, task).id === areaId);

/**
 * @param {Home} home
 * @param {string} itemId
 */
export const tasksAbout = (home, itemId) => present(home.tasks).filter((task) => task.itemId === itemId);

// The room an item is in. A room is not in another one. When it was deleted, or moved to another area by a version that does not know the
// rooms, the item is simply in its area.
/** @type {(home: Home, item: Item) => Item | undefined} */
export const roomOf = (home, item) => (item.insideId && !item.holds ? roomsIn(home, item.areaId).find(({ id }) => id === item.insideId) : undefined);

/** @type {(home: Home, areaId: string) => Item[]} */
export const roomsIn = (home, areaId) => searchItems(home, areaId).filter(({ holds }) => holds);

/** @type {(home: Home, room: Item) => Item[]} */
export const itemsInside = (home, room) => (room.holds ? searchItems(home, room.areaId).filter((item) => item.insideId === room.id && !item.holds) : []);

// The group an item is in, with the same rules. A room is in no group, and neither is another group.
/** @type {(home: Home, item: Item) => Item | undefined} */
export const groupOf = (home, item) => (item.groupId && !item.holds && !item.gathers ? groupsIn(home, item.areaId).find(({ id }) => id === item.groupId) : undefined);

/** @type {(home: Home, areaId: string) => Item[]} */
export const groupsIn = (home, areaId) => searchItems(home, areaId).filter(({ gathers }) => gathers);

/** @type {(home: Home, group: Item) => Item[]} */
export const membersOf = (home, group) => (group.gathers ? searchItems(home, group.areaId).filter((item) => item.groupId === group.id && !item.holds && !item.gathers) : []);

// What a room or a group contains.
/** @type {(home: Home, item: Item) => Item[]} */
export const contentsOf = (home, item) => [...itemsInside(home, item), ...membersOf(home, item)];

// Remembers the area where an item is in a room or a group: see "repair" in merge.js.
/** @type {(home: Home, item: Item) => void} */
export function hold(home, item) {
  if (roomOf(home, item) || groupOf(home, item)) item.heldIn = item.areaId;
  else if (!item.insideId && !item.groupId) delete item.heldIn;
}

// Each group and each room is followed by what is in it. The rest keeps its order.
/** @type {(home: Home, items: Item[]) => { item: Item, parent: Item | undefined }[]} */
export function arranged(home, items) {
  const all = items.map((item) => ({ item, parent: groupOf(home, item) ?? roomOf(home, item) }));
  /** @type {(one: { item: Item, parent: Item | undefined }) => { item: Item, parent: Item | undefined }[]} */
  const withContents = (one) => [one, ...all.filter(({ parent }) => parent === one.item).flatMap(withContents)];
  return all.filter(({ parent }) => !parent || !items.includes(parent)).flatMap(withContents);
}

// The items of an area, or of all of them, sorted by name. Every word of the search must be somewhere in the item, or be the name of its room or group.
/**
 * @param {Home} home
 * @param {string | null} areaId
 */
export function searchItems(home, areaId, query = '') {
  const words = fold(query).split(/\s+/);
  return present(home.items)
    .filter((item) => !areaId || item.areaId === areaId)
    .filter((item) => { const text = fold(`${item.name} ${item.notes} ${query ? [roomOf(home, item), groupOf(home, item)].map((around) => around?.name ?? '').join(' ') : ''}`); return words.every((word) => text.includes(word)); })
    .sort((x, y) => compare(fold(x.name), fold(y.name)) || compare(x.id, y.id));
}

// The problems that are not solved: by priority, then the oldest first. A priority this version does not know is in the middle.
/**
 * @param {Home} home
 * @param {{ areaId?: string | null, itemId?: string | null }} only
 */
export function openProblems(home, only = {}) {
  const rank = (/** @type {Problem} */ { priority }) => (PRIORITIES.includes(priority) ? PRIORITIES.indexOf(priority) : 1);
  return problemsAbout(home, only).filter(({ solved }) => !solved).sort((x, y) => rank(x) - rank(y) || compare(x.since, y.since) || compare(x.createdAt, y.createdAt) || compare(x.id, y.id));
}
// The oldest first.
/** @type {(home: Home, id: string) => Photo[]} */
export const photosAbout = (home, id) => present(home.photos ?? []).filter(({ about }) => about === id).sort((x, y) => compare(x.createdAt, y.createdAt) || compare(x.id, y.id));

/** @type {(home: Home, only: { areaId?: string | null, itemId?: string | null }) => Problem[]} */
export const problemsAbout = (home, { areaId = null, itemId = null }) => present(home.problems ?? [])
  .filter((problem) => (!areaId || areaOf(home, problem).id === areaId) && (!itemId || problem.itemId === itemId));

/**
 * @param {Home} home
 * @param {string} id
 */
export const problemOf = (home, id) => present(home.problems ?? []).find((problem) => problem.id === id);

// What was done, the latest first. For an item, also what was done for its group with it.
/**
 * @param {Home} home
 * @param {{ areaId?: string | null, itemId?: string | null }} only
 */
export const journal = (home, { areaId = null, itemId = null } = {}) => present(home.entries)
  .filter((entry) => (!areaId || areaOf(home, entry).id === areaId) && (!itemId || entry.itemId === itemId || entry.doneIds?.includes(itemId)))
  .sort((x, y) => compare(y.date, x.date) || compare(y.createdAt, x.createdAt) || compare(x.id, y.id));

// What is over, the latest first: what was done, and the problems that were solved.
/**
 * @param {Home} home
 * @param {{ areaId?: string | null, itemId?: string | null }} only
 * @returns {{ date: string, entry?: Entry, problem?: Problem }[]}
 */
export const past = (home, only = {}) => [
  ...journal(home, only).map((entry) => ({ date: entry.date, entry })),
  ...problemsAbout(home, only).flatMap((problem) => (problem.solved ? [{ date: problem.solved, problem }] : [])),
].sort((x, y) => compare(y.date, x.date)); // the order of the journal is kept within a day
