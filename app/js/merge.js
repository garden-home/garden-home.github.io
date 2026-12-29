// Merges what two devices changed separately.
import { areas, itemOf, openProblems, present, roomOf } from './records.js';
import { compare } from './text.js';

// Same text for two equivalent values, whatever the order of their keys.
/**
 * @param {any} value
 * @returns {string}
 */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join()}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join()}}`;
  return JSON.stringify(value);
}

// For each record, the most recent change wins, a deletion included. "shared" is the reference: its order is kept, so that every device
// shows the same one, and so are the sections and fields that only a newer app knows, as this version cannot change them.
/**
 * @param {Home} own
 * @param {Home} shared
 * @returns {Home}
 */
export function merge(own, shared) {
  /** @type {Home} */
  const home = {
    ...own, ...shared, version: Math.max(own.version, shared.version),
    areas: latest(own.areas, shared.areas), items: latest(own.items, shared.items), tasks: latest(own.tasks, shared.tasks), entries: latest(own.entries, shared.entries),
  };
  if (own.problems && shared.problems) home.problems = latest(own.problems, shared.problems);
  if (own.guides && shared.guides) home.guides = latest(own.guides, shared.guides);
  if (own.people && shared.people) home.people = latest(own.people, shared.people);
  if (own.photos && shared.photos) home.photos = latest(own.photos, shared.photos);
  if (own.plan && shared.plan) {
    home.plan = {
      ...own.plan, ...shared.plan,
      levels: latest(own.plan.levels, shared.plan.levels), shapes: latest(own.plan.shapes, shared.plan.shapes), openings: latest(own.plan.openings, shared.plan.openings),
    };
  }
  const merged = structuredClone(home);
  repair(merged);
  return merged;
}

/**
 * @template {Dated} T
 * @param {T[]} own
 * @param {T[]} shared
 */
function latest(own, shared) {
  /** @type {Map<string, T>} */
  const byId = new Map();
  for (const record of [...shared, ...own]) {
    const known = byId.get(record.id);
    // With the same date, any choice will do if every device makes the same one.
    if (!known || (compare(record.updatedAt, known.updatedAt) || compare(canonical(record), canonical(known))) > 0) byId.set(record.id, record);
  }
  return [...byId.values()];
}

// What a device deleted while another one was still using it comes back: nothing that was added is lost or out of reach.
// The result only depends on the records, not on the clock, so that two devices do the same.
/** @param {Home} home changed in place */
function repair(home) {
  const plan = home.plan ?? { levels: [], shapes: [], openings: [] };
  // A photo added after the deletion of what it is about brings it back. An older one goes with it: a version that does not know the photos left it.
  const owners = new Map([...home.items, ...home.entries, ...(home.problems ?? [])].map((record) => [record.id, record]));
  const photos = present(home.photos ?? []);
  for (const { about, createdAt } of photos) {
    const owner = owners.get(about);
    if (owner?.deletedAt && compare(createdAt, owner.deletedAt) > 0) bringBack(owner);
  }
  for (const photo of photos) {
    const deletedAt = owners.get(photo.about)?.deletedAt;
    if (deletedAt) photo.updatedAt = photo.deletedAt = new Date(Math.max(Date.parse(photo.updatedAt), Date.parse(deletedAt)) + 1).toISOString();
  }
  const about = [...present(home.tasks), ...openProblems(home)];
  for (const record of about) bringBack(itemOf(home, record));
  // A room or a group moved to another area on a device takes with it what another one changed or put in it meanwhile. The room comes first.
  // An item that is not where it was put in it was taken out by a version that does not know them: it stays where it is.
  const items = new Map(present(home.items).map((item) => [item.id, item]));
  /** @type {(item: Item, around: Item | undefined) => void} */
  const follow = (item, around) => {
    if (!around || around.areaId === item.areaId || (item.heldIn && item.heldIn !== item.areaId)) return;
    item.areaId = around.areaId;
    item.heldIn = around.areaId;
    item.updatedAt = new Date(Date.parse(item.updatedAt) + 1).toISOString();
  };
  for (const item of items.values()) if (!item.holds) follow(item, [items.get(item.insideId ?? '')].find((room) => room?.holds));
  for (const item of items.values()) if (!item.holds && !item.gathers && !roomOf(home, item)) follow(item, [items.get(item.groupId ?? '')].find((group) => group?.gathers));
  const used = new Set([...present(home.items), ...about.filter(({ itemId }) => !itemId)].map(({ areaId }) => areaId));
  home.areas.filter(({ id }) => used.has(id)).forEach(bringBack);
  const drawn = new Set([...present(plan.shapes), ...present(plan.openings)].map(({ levelId }) => levelId));
  plan.levels.filter(({ id }) => drawn.has(id)).forEach(bringBack);
  // Two devices can each have deleted the one that the other kept.
  if (!areas(home).length) bringBack(lastDeleted(home.areas));
  if (!present(plan.levels).length) bringBack(lastDeleted(plan.levels));
}

/** @param {Dated[]} records */
const lastDeleted = (records) => [...records].sort((x, y) => compare(y.updatedAt, x.updatedAt) || compare(x.id, y.id)).at(0);

/** @param {Dated | undefined} record changed in place: just more recent than its deletion */
function bringBack(record) {
  if (!record?.deletedAt) return;
  delete record.deletedAt;
  record.updatedAt = new Date(Date.parse(record.updatedAt) + 1).toISOString();
}
