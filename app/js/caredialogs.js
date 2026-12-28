// The maintenance guide: the entry of an item, and the tasks it proposes.
import { seasonAt } from './climate.js';
import { formatRepeat, store, weather } from './context.js';
import { addTo, localDay } from './days.js';
import { el } from './dom.js';
import { group, icon } from './components.js';
import { entryFor, GUIDE, roomFor, SECTIONS } from './guide.js';
import { t } from './i18n.js';
import { addTasks, saveItem } from './model.js';
import { tasksAbout, tasksIn } from './records.js';
import { openForm } from './sheets.js';
import { compare, fold } from './text.js';
import { frostText } from './weatherdialogs.js';

/** @type {(name: string) => string} the entry a name is about, or an empty text */
export const suggested = (name) => entryFor(name, (entry) => t(`guide.${entry}.words`)) ?? '';

/** @type {(name: string) => string | null} the usual room that has this name */
export const suggestedRoom = (name) => roomFor(name, (room) => t(`room.${room}.words`));

const known = (/** @type {string} */ entry) => Object.hasOwn(GUIDE, entry);
const nameOf = (/** @type {string} */ entry) => t(`guide.${entry}`);

// The choice of an entry in a list with a search and sections, which opens inside the form: what was typed there stays. "input" has the entry.
/** @type {(changed: () => void) => { node: HTMLElement, input: HTMLInputElement, show: () => void }} */
function picker(changed) {
  const input = el('input', { type: 'hidden', name: 'guide', onchange: () => { show(); changed(); } });
  const shown = el('span', { className: 'name' });
  const opener = el('button', { type: 'button', className: 'opener', onclick: () => open(Boolean(panel.hidden)) }, el('span', { className: 'text' }, el('small', { textContent: t('care.title') }), shown), icon('down'));
  const found = el('div', { className: 'found' });
  const search = el('input', { type: 'search', className: 'search', placeholder: t('care.search'), ariaLabel: t('care.search'), autocomplete: 'off', oninput: () => fill(), onkeydown: (/** @type {KeyboardEvent} */ e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // it would save the form
    const [first] = search.value.trim() ? matching() : [];
    if (first) choose(first.entries[0]);
  } });
  const panel = el('div', { className: 'panel', hidden: true }, search, found);
  const choose = (/** @type {string} */ entry) => {
    input.value = entry;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    open(false);
    opener.focus();
  };
  // Every word of the search is in the name of the entry, in one of its other names or in the one of its section.
  const matching = () => {
    const words = fold(search.value).split(/\s+/);
    return Object.entries(SECTIONS).map(([section, entries]) => ({
      section,
      entries: entries.filter((entry) => { const text = fold([nameOf(entry), t(`guide.${entry}.words`), t(`care.section.${section}`)].join(' ')); return words.every((word) => text.includes(word)); })
        .sort((a, b) => compare(fold(nameOf(a)), fold(nameOf(b)))),
    })).filter(({ entries }) => entries.length);
  };
  const line = (/** @type {string} */ entry) => {
    const node = el('button', { type: 'button', className: 'row', onclick: () => choose(entry) }, icon(entry ? GUIDE[entry].icon : 'other'), el('span', { className: 'text' }, el('span', { className: 'name', textContent: entry ? nameOf(entry) : t('care.none') })));
    node.setAttribute('aria-pressed', String(entry === input.value));
    return node;
  };
  const fill = () => {
    const sections = matching();
    found.replaceChildren(
      ...(search.value.trim() ? [] : [group(line(''))]),
      ...sections.flatMap(({ section, entries }) => [el('h3', { className: 'section', textContent: t(`care.section.${section}`) }), group(...entries.map(line))]),
      ...(sections.length ? [] : [el('p', { className: 'help', textContent: t('care.nothing') })]));
  };
  // The list is only made when it is seen.
  const open = (/** @type {boolean} */ wanted) => {
    panel.hidden = !wanted;
    opener.setAttribute('aria-expanded', String(wanted));
    search.value = '';
    if (wanted) fill();
    else found.replaceChildren();
  };
  const show = () => { shown.textContent = known(input.value) ? nameOf(input.value) : t('care.none'); };
  open(false);
  return { node: el('div', { className: 'picker' }, input, opener, panel), input, show };
}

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
  const { node: choice, input, show } = picker(() => { touched = true; fill(); changed(input.value); });
  const fill = () => {
    const entry = known(input.value) ? GUIDE[input.value] : null;
    note.textContent = entry?.noted ? t(`guide.${input.value}.note`) : '';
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
  const choose = (/** @type {string} */ entry) => { input.value = known(entry) ? entry : ''; show(); fill(); };
  choose(chosen);
  return { nodes: [choice, note, list, climate, help], entry: () => input.value, choose, fill, place, kept: () => Boolean(chosen) && !known(chosen) && !touched };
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
