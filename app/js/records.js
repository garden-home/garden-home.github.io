// What the app holds, and how to read it. Every record carries "updatedAt", and deletions are marked ("deletedAt"), so that two
// phones can be merged later. Records are only changed in model.js.
import { compare, fold } from './text.js';

export const ICONS = ['garden', 'house', 'pool', 'garage', 'tools', 'vehicle', 'animal', 'other']; // stored values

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

// The items of an area, or of all of them, sorted by name. Every word of the search must be somewhere in the item.
/**
 * @param {Home} home
 * @param {string | null} areaId
 */
export function searchItems(home, areaId, query = '') {
  const words = fold(query).split(/\s+/);
  return present(home.items)
    .filter((item) => !areaId || item.areaId === areaId)
    .filter((item) => { const text = fold(`${item.name} ${item.place} ${item.notes}`); return words.every((word) => text.includes(word)); })
    .sort((x, y) => compare(fold(x.name), fold(y.name)) || compare(x.id, y.id));
}

// What was done, the latest first.
/**
 * @param {Home} home
 * @param {{ areaId?: string | null, itemId?: string | null }} only
 */
export const journal = (home, { areaId = null, itemId = null } = {}) => present(home.entries)
  .filter((entry) => (!areaId || areaOf(home, entry).id === areaId) && (!itemId || entry.itemId === itemId))
  .sort((x, y) => compare(y.date, x.date) || compare(y.createdAt, x.createdAt) || compare(x.id, y.id));
