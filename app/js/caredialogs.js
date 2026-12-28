// The maintenance guide: the entry of an item, and the tasks it proposes.
import { seasonAt } from './climate.js';
import { formatRepeat, store, weather } from './context.js';
import { addTo, localDay } from './days.js';
import { el } from './dom.js';
import { entryFor, GUIDE, roomFor } from './guide.js';
import { t } from './i18n.js';
import { addTasks, saveItem } from './model.js';
import { tasksAbout, tasksIn } from './records.js';
import { field, openForm } from './sheets.js';
import { compare, fold } from './text.js';
import { frostText } from './weatherdialogs.js';

/** @type {(name: string) => string} the entry a name is about, or an empty text */
export const suggested = (name) => entryFor(name, (entry) => t(`guide.${entry}.words`)) ?? '';

/** @type {(name: string) => string | null} the usual room that has this name */
export const suggestedRoom = (name) => roomFor(name, (room) => t(`room.${room}.words`));

const known = (/** @type {string} */ entry) => Object.hasOwn(GUIDE, entry);
const nameOf = (/** @type {string} */ entry) => t(`guide.${entry}`);

// The choice of an entry, with its tasks to tick. "changed" is told of each choice, and "areaId" gives the area chosen so far, and "groupId" the group. One that a newer
// version added is not shown, and stays: "values" then says nothing about it, unless the person chose another one.
/** @type {(chosen: string, item: Item | null, areaId: () => string, changed?: (entry: string) => void, groupId?: () => string | undefined) => CareFields} */
export function careFields(chosen, item, areaId, changed = () => {}, groupId = () => item?.groupId) {
  const has = new Set(item ? tasksAbout(store.state, item.id).map(({ name }) => fold(name)) : []);
  const list = el('div', { className: 'group' });
  const note = el('p', { className: 'help' });
  const help = el('p', { className: 'help', textContent: t('care.help') });
  const { place } = weather; // the months shown are those saved, whatever arrives meanwhile
  const climate = el('p', { className: 'help' });
  /** @type {Map<string, boolean>} what the person ticked or not, by id of the task */
  const ticked = new Map();
  let touched = false;
  const entries = Object.keys(GUIDE).sort((a, b) => compare(fold(nameOf(a)), fold(nameOf(b))));
  const select = el('select', { name: 'guide', onchange: () => { touched = true; fill(); changed(select.value); } },
    el('option', { value: '', textContent: t('care.none') }), ...entries.map((entry) => el('option', { value: entry, textContent: nameOf(entry) })));
  const fill = () => {
    const entry = known(select.value) ? GUIDE[select.value] : null;
    note.textContent = entry?.noted ? t(`guide.${select.value}.note`) : '';
    for (const node of [list, help]) node.hidden = !entry;
    note.hidden = !entry?.noted;
    climate.hidden = !place?.frosts || !entry?.tasks.some(({ frost }) => frost);
    if (place?.frosts) climate.textContent = t('care.climate', frostText(place.frosts));
    // A task of the whole area, such as a usual one added before the guide, can be enough. So can one of the group.
    const around = new Set([...tasksIn(store.state, areaId()).filter(({ itemId }) => !itemId), ...tasksAbout(store.state, groupId() || '-')].map(({ name }) => fold(name)));
    list.replaceChildren(...(entry?.tasks ?? []).map((task) => {
      const { id, repeat = null } = task;
      const { season, useless } = seasonAt(task, place);
      const name = t(`care.${id}`);
      const done = has.has(fold(name));
      const shared = around.has(fold(name));
      const box = el('input', { type: 'checkbox', name: `care-${id}`, checked: done || (ticked.get(id) ?? !(useless || shared)), disabled: done, onchange: () => ticked.set(id, box.checked) });
      const detail = done || shared ? t('template.known') : useless ? t('care.useless') : formatRepeat({ repeat, season });
      return el('label', { className: 'row' }, box, el('span', { className: 'text' }, el('span', { className: 'name', textContent: name }), el('small', { textContent: detail })));
    }));
  };
  const choose = (/** @type {string} */ entry) => { select.value = known(entry) ? entry : ''; fill(); };
  choose(chosen);
  return { nodes: [field(t('care.title'), select), note, list, climate, help], entry: () => select.value, choose, fill, place, kept: () => Boolean(chosen) && !known(chosen) && !touched };
}

// Adds the tasks that were ticked to an item, in the same change as the item itself.
/** @type {(home: Home, item: Item, values: Record<string, string>, place: Place | null) => void} */
export function addCare(home, item, values, place) {
  const today = localDay();
  const chosen = (known(values.guide) ? GUIDE[values.guide].tasks : []).filter(({ id }) => values[`care-${id}`]);
  if (!chosen.length) return;
  addTasks(home, item.areaId, chosen.map((task) => ({ ...task, season: seasonAt(task, place).season })).map(({ id, repeat = null, season, noted, later }) => ({
    itemId: item.id, name: t(`care.${id}`), notes: noted ? t(`guide.${values.guide}.note`) : '', repeat, season, due: later && repeat ? addTo(today, repeat.every, repeat.unit) : null,
  })), today);
}

// For an item that already exists.
/** @param {Item} item */
export function openCare(item) {
  const care = careFields(item.guide ?? (item.holds ? '' : suggested(item.name)), item, () => item.areaId);
  openForm(t('care.propose'), care.nodes, (values) => store.change((home) => {
    // Another device can have changed the rest since the page was opened.
    const { areaId, name, place, notes } = home.items.find(({ id }) => id === item.id) ?? item;
    const id = saveItem(home, item.id, { areaId, name, place, notes, guide: care.kept() ? undefined : values.guide });
    addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values, care.place);
  }));
}
