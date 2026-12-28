// The choice of what a task, or something done, is about: an area, or one of its items. A single list says both,
// with the area, and the room and the group if any, in front of each item: a title for each area would show its name twice.
import { areaName, shownArea, store } from './context.js';
import { el } from './dom.js';
import { areas, arranged, groupOf, roomOf, searchItems } from './records.js';

// The area shown on screen, for something new.
/** @returns {Subject} */
export const proposed = () => ({ areaId: shownArea() ?? areas(store.state)[0].id, itemId: null });

/** @param {Subject} chosen */
export function subject(chosen) {
  const list = areas(store.state).map((area) => ({ area, items: searchItems(store.state, area.id) }));
  // An item that was deleted since leaves its area, or the first one.
  const item = list.some(({ items }) => items.some(({ id }) => id === chosen.itemId)) ? chosen.itemId : null;
  return el('select', { name: 'subject' }, ...list.flatMap(({ area, items }) => [
    el('option', { value: JSON.stringify([area.id, null]), textContent: areaName(area), selected: !item && area.id === chosen.areaId }),
    ...arranged(store.state, items).map(({ item: one }) => el('option', { value: JSON.stringify([area.id, one.id]), textContent: [areaName(area), roomOf(store.state, one)?.name, groupOf(store.state, one)?.name, one.name].filter(Boolean).join(' › '), selected: one.id === item })),
  ]));
}

/**
 * @param {string} value the one of the list above
 * @returns {Subject}
 */
export function subjectOf(value) {
  const [areaId, itemId] = JSON.parse(value);
  return { areaId, itemId };
}
