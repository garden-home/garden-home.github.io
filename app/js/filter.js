// What a filter keeps: the items, the tasks, the problems and what was done, by where they are, what they are and what they need.
import { cardsOf } from './guides.js';
import { leftOf, plan } from './planning.js';
import { peopleOf } from './people.js';
import { ACTIONS, areaOf, groupOf, itemOf, present, roomOf } from './records.js';

export const NEEDS = ['late', 'now', 'repair', 'watch']; // the tasks, then the problems

/** @returns {Filter} */
export const noFilter = () => ({ area: '', room: '', group: '', guide: '', person: '', needs: [] });
/** @param {Filter} filter */
export const isFiltered = ({ needs, ...fields }) => needs.length > 0 || Object.values(fields).some(Boolean);

// The same filter without what was deleted since it was chosen.
/** @type {(home: Home, filter: Filter) => Filter} */
export function stillThere(home, filter) {
  const items = present(home.items);
  const known = (/** @type {{ id: string }[]} */ records, /** @type {string} */ chosen) => (records.some(({ id }) => id === chosen) ? chosen : '');
  return {
    area: known(present(home.areas), filter.area),
    room: known(items.filter(({ holds }) => holds), filter.room),
    group: known(items.filter(({ gathers }) => gathers), filter.group),
    guide: items.some(({ guide }) => guide === filter.guide) ? known(cardsOf(home), filter.guide) : '',
    person: known(peopleOf(home), filter.person),
    needs: filter.needs,
  };
}

// Every field that is filled has to match, and any of the needs. A record without an item has no room, no group and no entry of the guide.
/** @type {(home: Home, filter: Filter, today: string) => { item(item: Item): boolean, task(task: Task): boolean, problem(problem: Problem): boolean, entry(entry: Entry): boolean }} */
export function matcher(home, { area, room, group, guide, person, needs }, today) {
  const { late, now, coming, later } = plan(home, today);
  /** @type {Map<string, string>} */
  const states = new Map([late, now, coming, later].flat().map((line) => [line.task.id, line.group]));
  const isIn = (/** @type {Item | undefined} */ item) => {
    if (!room && !group && !guide) return true;
    if (!item) return false;
    const around = groupOf(home, item);
    return (!room || [item, roomOf(home, item), around && roomOf(home, around)].some((one) => one?.id === room))
      && (!group || item.id === group || around?.id === group) && (!guide || item.guide === guide || around?.guide === guide);
  };
  const isAbout = (/** @type {{ areaId: string, itemId: string | null }} */ record) => (!area || areaOf(home, record).id === area) && isIn(itemOf(home, record));
  const isFor = (/** @type {string | undefined} */ id) => !person || id === person;
  const isNeeded = (/** @type {string} */ need) => !needs.length || needs.includes(need);
  const task = (/** @type {Task} */ one) => isAbout(one) && isFor(one.forId) && isNeeded(states.get(one.id) ?? '');
  const problem = (/** @type {Problem} */ one) => isAbout(one) && isFor(one.solved ? one.byId : one.forId) && isNeeded(one.solved ? '' : ACTIONS.includes(one.action) ? one.action : ACTIONS[0]);
  // The items that something is still needed for: only looked for once, as it goes through all that was done.
  /** @type {Set<string> | undefined} */
  let needy;
  const isNeedy = (/** @type {string} */ id) => {
    needy ??= new Set([
      ...present(home.problems ?? []).flatMap((one) => (one.itemId && !one.solved && isFor(one.forId) && isNeeded(ACTIONS.includes(one.action) ? one.action : ACTIONS[0]) ? [one.itemId] : [])),
      ...present(home.tasks).flatMap((one) => (one.itemId && states.has(one.id) && isFor(one.forId) && isNeeded(states.get(one.id) ?? '') ? [one.itemId, ...leftOf(home, one, today).map((item) => item.id)] : [])),
    ]);
    return needy.has(id);
  };
  return {
    task, problem,
    // Something done for a part of a group is about these items too.
    entry: (one) => (isAbout(one) || (one.doneIds ?? []).some((itemId) => isAbout({ areaId: one.areaId, itemId }))) && isFor(one.byId) && isNeeded(''),
    // An item needs what its tasks and its problems need, and those of its group that are left for it.
    item: (one) => isAbout({ areaId: one.areaId, itemId: one.id }) && ((!person && !needs.length) || isNeedy(one.id)),
  };
}
