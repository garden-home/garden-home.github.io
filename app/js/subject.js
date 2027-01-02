// The choice of what a task, or something done, is about: an area, or one of its items. A single list says both,
// with the area, and the room and the group if any, in front of each item: a title for each area would show its name twice.
import { areaName, me, partName, shownArea, store, tradeName, ui } from './context.js';
import { closeDialog, el } from './dom.js';
import { isFree, partOf, roomAt } from './drawing.js';
import { t } from './i18n.js';
import { peopleOf, personOf } from './people.js';
import { areas, arranged, groupOf, PART_TRADES, roomOf, searchItems, TRADES } from './records.js';
import { field } from './sheets.js';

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

// The trade and the part of the plan of a problem or a task. A part limits the trades to those that make sense for it.
/** @type {(chosen: Located) => HTMLElement[]} */
export function locatedFields({ kind = '', part }) {
  const found = partOf(store.state, part);
  const known = found ? PART_TRADES[found.kind] : TRADES;
  const trades = kind && TRADES.includes(kind) && !known.includes(kind) ? [...known, kind] : known;
  return [
    field(t('trade.title'), el('select', { name: 'kind' }, el('option', { value: '', textContent: t('trade.none') }), ...trades.map((trade) => el('option', { value: trade, textContent: tradeName(trade), selected: trade === kind })))),
    ...(found ? [field(t('part.title'), el('select', { name: 'part' }, el('option', { value: 'kept', textContent: partName(part) }), el('option', { value: '', textContent: t('part.none') })))] : []),
  ];
}

// The name of a person in a choice: with their trade, or whether it is who uses this device.
/** @param {Person} person */
export const personChoice = (person) => [person.name, person.trade, person.id === me()?.id && t('person.you')].filter(Boolean).join(' · ');

// The choice of a person, once there are some. One that was deleted since stays for what they did, and can no longer be given something to do.
/** @type {(name: 'forId' | 'byId', chosen: string | undefined) => HTMLElement[]} */
export function personFields(name, chosen) {
  const all = peopleOf(store.state);
  const former = name === 'byId' ? personOf(store.state, chosen) : undefined;
  const people = former?.deletedAt ? [...all, former] : all;
  if (!people.length) return [];
  return [field(name === 'forId' ? t('person.assigned') : t('person.doneBy'), el('select', { name }, el('option', { value: '', textContent: t('person.nobody') }),
    ...people.map((person) => el('option', { value: person.id, textContent: personChoice(person), selected: person.id === chosen }))))];
}

// What these fields tell. A trade or a part that is not shown stays as it was.
/** @type {(values: Record<string, string>, chosen: Located) => { kind?: string, part?: Part | null }} */
export const locatedOf = (values, { kind, part }) => ({ kind: !values.kind && kind && !TRADES.includes(kind) ? undefined : values.kind, part: values.part === '' ? null : part });

// Something new about a part of the plan: its usual trade, and the item that its room is, or else the house.
/** @type {(part: Part) => { about: Subject, located: Located }} */
export function aboutPart(part) {
  const found = partOf(store.state, part);
  const [room] = (found?.rooms ?? []).flatMap(({ id }) => roomAt(store.state, id) ?? []);
  const place = found?.opening && isFree(found.opening) && found.kind !== 'gutter' ? 'garden' : 'house';
  const area = shownArea() ?? areas(store.state).find(({ icon }) => icon === place)?.id ?? areas(store.state)[0].id;
  return { about: room ? { areaId: room.areaId, itemId: room.id } : { areaId: area, itemId: null }, located: { kind: PART_TRADES[found?.kind ?? '']?.[0], part } };
}

/** @type {(pin: { id: string, spot: Spot }) => void} */
export function showPin(pin) {
  closeDialog();
  ui.level = pin.spot.levelId;
  ui.found = pin.id;
  ui.go('plan');
}
