// The lines of a list by place: a title for each area, room or group, then its own card.
import { group, icon } from './components.js';
import { areaName, shownArea, store, whereOf } from './context.js';
import { el } from './dom.js';
import { byPlace } from './places.js';
import { areas, iconOf } from './records.js';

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
    return [...(title ? [el(level, { className: 'place' }, icon(around ? iconOf(store.state, around) : area.icon), title)] : []), group(...here.map((line) => show(line, whereOf(recordOf(line), [area.id, around?.id ?? '']))))];
  });
}
