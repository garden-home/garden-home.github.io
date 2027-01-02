// The lines of a list by place: a title for each area, room or group, then a card for what is about it, and one for each of its items.
import { group, icon } from './components.js';
import { areaName, itemPlace, shownArea, store, whereOf } from './context.js';
import { el } from './dom.js';
import { byItem, byPlace } from './places.js';
import { areas, groupOf, iconOf, roomOf } from './records.js';

// An area is only told when there are several: the lines do not say again what their title does. "level" is the one of the titles, under those around.
/**
 * @template T
 * @param {T[]} lines
 * @param {(line: T) => Subject & Located} recordOf
 * @param {(line: T, where: Where) => HTMLElement} show
 * @param {{ pressing?: boolean, level?: 'h3' | 'h4' }} options "pressing" when the most pressing line comes first: so does its place
 * @returns {HTMLElement[]}
 */
export function placed(lines, recordOf, show, { pressing = false, level = 'h3' } = {}) {
  const alone = areas(store.state).length === 1 || Boolean(shownArea());
  return byPlace(store.state, lines, recordOf, pressing).flatMap(({ area, around, lines: here }, i) => {
    // Under another title, what is only in the area would look like a part of it. One that was deleted is always told: it is not the one that is left.
    const title = [(!alone || area.deletedAt || (i > 0 && !around)) && areaName(area), around?.name].filter(Boolean).join(' · ');
    const told = [area.id, around?.id ?? ''];
    return [
      ...(title ? [el(level, { className: 'place' }, icon(around ? iconOf(store.state, around) : area.icon), title)] : []),
      ...byItem(store.state, here, recordOf, around, pressing).map(({ item, lines: some }) => {
        if (!item) return group(...some.map((line) => show(line, whereOf(recordOf(line), told))));
        // The name of the item is at the top of its card, with its group when the title is its room: the lines do not say it again.
        const above = [...told, item.id, ...[groupOf(store.state, item), roomOf(store.state, item)].flatMap((one) => one?.id ?? [])];
        const card = group(el(level === 'h3' ? 'h4' : 'h5', { className: 'item-title' }, icon(iconOf(store.state, item)), [item.name, itemPlace(item, told)].filter(Boolean).join(' · ')),
          ...some.map((line) => show(line, whereOf(recordOf(line), above))));
        card.classList.add('of-item');
        return card;
      }),
    ];
  });
}
