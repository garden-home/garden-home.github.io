// The changes a person can make. Each one changes the state in place, or throws an AppError: the store then puts it back.
import { AppError } from './errors.js';
import { areas, ICONS, newId, now, present, stamp } from './records.js';
import { fold, spaced } from './text.js';

/**
 * @template {Dated} T
 * @param {T[]} records
 * @param {string} id
 */
function find(records, id) {
  const record = records.find((r) => r.id === id && !r.deletedAt);
  if (!record) throw new AppError('notFound'); // deleted in another tab meanwhile
  return record;
}

/** @param {Dated} record */
function erase(record) {
  stamp(record);
  record.deletedAt = record.updatedAt;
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
  erase(area);
  present(home.items).filter((item) => item.areaId === id).forEach(erase);
}

// Without an id, adds the item. Returns its id.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ areaId: string, name: string, place: string, notes: string }} fields
 */
export function saveItem(home, id, fields) {
  const item = id ? find(home.items, id) : { id: newId(), areaId: '', name: '', place: '', notes: '', updatedAt: now() };
  const name = spaced(fields.name);
  if (!name) throw new AppError('nameRequired');
  if (!areas(home).some((area) => area.id === fields.areaId)) throw new AppError('areaRequired');
  Object.assign(item, { areaId: fields.areaId, name, place: spaced(fields.place), notes: fields.notes.trim() });
  if (id) stamp(item);
  else home.items.push(item);
  return item.id;
}

/**
 * @param {Home} home
 * @param {string} id
 */
export function deleteItem(home, id) {
  erase(find(home.items, id));
}
