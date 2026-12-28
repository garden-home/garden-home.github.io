// The maintenance guide: the entry of an item, and the tasks it proposes.
import { formatRepeat, store } from './context.js';
import { addTo, localDay } from './days.js';
import { el } from './dom.js';
import { entryFor, GUIDE } from './guide.js';
import { t } from './i18n.js';
import { addTasks, saveItem } from './model.js';
import { tasksAbout } from './records.js';
import { field, openForm } from './sheets.js';
import { compare, fold } from './text.js';

/** @type {(name: string) => string} the entry a name is about, or an empty text */
export const suggested = (name) => entryFor(name, (entry) => t(`guide.${entry}.words`)) ?? '';

const known = (/** @type {string} */ entry) => Object.hasOwn(GUIDE, entry);
const nameOf = (/** @type {string} */ entry) => t(`guide.${entry}`);

// The choice of an entry, with its tasks to tick. "changed" is told of each choice. One that a newer version added is not shown, and stays.
/** @type {(chosen: string, item: Item | null, changed?: (entry: string) => void) => { nodes: HTMLElement[], choose: (entry: string) => void }} */
export function careFields(chosen, item, changed = () => {}) {
  const has = new Set(item ? tasksAbout(store.state, item.id).map(({ name }) => fold(name)) : []);
  const list = el('div', { className: 'group' });
  const note = el('p', { className: 'help' });
  const help = el('p', { className: 'help', textContent: t('care.help') });
  const entries = Object.keys(GUIDE).sort((a, b) => compare(fold(nameOf(a)), fold(nameOf(b))));
  const select = el('select', { name: 'guide', onchange: () => { fill(); changed(select.value); } },
    el('option', { value: '', textContent: t('care.none') }), ...entries.map((entry) => el('option', { value: entry, textContent: nameOf(entry) })));
  const fill = () => {
    const entry = known(select.value) ? GUIDE[select.value] : null;
    note.textContent = entry?.noted ? t(`guide.${select.value}.note`) : '';
    for (const node of [list, help]) node.hidden = !entry;
    note.hidden = !entry?.noted;
    list.replaceChildren(...(entry?.tasks ?? []).map(({ id, repeat = null, season = null }) => {
      const name = t(`care.${id}`);
      const done = has.has(fold(name));
      return el('label', { className: 'row' }, el('input', { type: 'checkbox', name: `care-${id}`, checked: true, disabled: done }),
        el('span', { className: 'text' }, el('span', { className: 'name', textContent: name }), el('small', { textContent: done ? t('template.known') : formatRepeat({ repeat, season }) })));
    }));
  };
  const choose = (/** @type {string} */ entry) => { select.value = known(entry) ? entry : ''; fill(); };
  choose(chosen);
  return { nodes: [field(t('care.title'), select), note, list, help], choose };
}

// Adds the tasks that were ticked to an item, in the same change as the item itself.
/** @type {(home: Home, item: Item, values: Record<string, string>) => void} */
export function addCare(home, item, values) {
  const today = localDay();
  const chosen = (known(values.guide) ? GUIDE[values.guide].tasks : []).filter(({ id }) => values[`care-${id}`]);
  if (!chosen.length) return;
  addTasks(home, item.areaId, chosen.map(({ id, repeat = null, season = null, noted, later }) => ({
    itemId: item.id, name: t(`care.${id}`), notes: noted ? t(`guide.${values.guide}.note`) : '', repeat, season, due: later && repeat ? addTo(today, repeat.every, repeat.unit) : null,
  })), today);
}

// For an item that already exists.
/** @param {Item} item */
export function openCare(item) {
  openForm(t('care.propose'), careFields(item.guide ?? suggested(item.name), item).nodes, (values) => store.change((home) => {
    const { areaId, name, place, notes } = item;
    const id = saveItem(home, item.id, { areaId, name, place, notes, guide: values.guide });
    addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values);
  }));
}
