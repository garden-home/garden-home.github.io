// The dialogs about the items.
import { addCare, careFields, openCare, suggested } from './caredialogs.js';
import { group, icon, iconButton, row, rowText } from './components.js';
import { areaName, attempt, formatDay, store, ui } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';
import { openEntry } from './journaldialogs.js';
import { spotOf } from './drawing.js';
import { GUIDE } from './guide.js';
import { deleteItem, saveItem } from './model.js';
import { localDay } from './days.js';
import { photoSection } from './photodialogs.js';
import { plan } from './planning.js';
import { problemRow, reportRow, showOnPlan, solvedRow } from './problemdialogs.js';
import { areaOf, areas, ITEM_ICONS, openProblems, past, tasksAbout } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { openTaskForm, taskRow } from './taskdialogs.js';

/** @param {Item} item */
export function openItem(item) {
  const groups = plan(store.state, localDay(), { itemId: item.id });
  const tasks = [...groups.late, ...groups.now, ...groups.coming, ...groups.later];
  const again = () => openItem(item);
  const problems = openProblems(store.state, { itemId: item.id });
  const over = past(store.state, { itemId: item.id });
  const spot = spotOf(store.state, item);
  showDialog(
    heading(item.name, areaName(areaOf(store.state, item))),
    terms([[t('item.place'), item.place], [t('common.notes'), item.notes]]),
    ...(problems.length ? [el('h3', { className: 'section problems', textContent: t('problem.title') }), group(...problems.map((problem) => problemRow(problem, '', again)))] : []),
    el('h3', { className: 'section', textContent: t('item.tasks') }),
    group(
      ...tasks.map((planned) => taskRow(planned, '', again)),
      el('button', { type: 'button', className: 'row', onclick: () => openTaskForm(null, { areaId: item.areaId, itemId: item.id }) }, icon('add'), rowText(t('task.add'))),
      el('button', { type: 'button', className: 'row', onclick: () => openCare(item) }, icon('journal'), rowText(t('care.propose'))),
      reportRow({ areaId: item.areaId, itemId: item.id })),
    ...(over.length ? [el('h3', { className: 'section', textContent: t('item.past') }), group(...over.flatMap(({ entry, problem }) => (problem ? [solvedRow(problem)] : entry ? [row('check', entry.name, () => openEntry(entry), [formatDay(entry.date), entry.comment].filter(Boolean).join(' · '))] : [])))] : []),
    ...photoSection(item, again),
    el('div', { className: 'tools' },
      store.state.plan && iconButton('pin', spot ? t('item.onPlan') : t('item.toPlan'), () => showOnPlan(item.id, spot && { id: item.id, spot })),
      iconButton('edit', t('common.edit'), () => openItemForm(item)),
      iconButton('remove', t('common.delete'), () => confirmDelete(item), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')),
  );
}

/** @type {(name: string, checked: boolean, shown: Node | string) => HTMLElement} */
const iconChoice = (name, checked, shown) => {
  const text = name ? t(`icon.${name}`) : t('item.sameIcon');
  return el('label', { className: 'chip', title: text }, el('input', { type: 'radio', name: 'icon', value: name, checked, ariaLabel: text }), shown);
};

/** @param {Item | null} item null to add one */
export function openItemForm(item) {
  const all = areas(store.state);
  const chosen = item?.areaId ?? ui.area ?? all[0].id;
  const icons = el('div', { className: 'choices' }, iconChoice('', !item?.icon, t('item.sameIcon')), ...ITEM_ICONS.map((name) => iconChoice(name, name === item?.icon, icon(name))));
  // The icon follows the entry of the guide, and the entry follows the name, until the person chooses another one.
  let [ownIcon, ownEntry] = [false, false];
  icons.addEventListener('change', () => { ownIcon = true; });
  const showIcon = (/** @type {string} */ entry) => {
    const input = ownIcon ? null : /** @type {HTMLInputElement | null} */ (icons.querySelector(`[value="${GUIDE[entry]?.icon ?? ''}"]`));
    if (input) input.checked = true;
  };
  const area = el('select', { name: 'areaId', onchange: () => care?.fill() }, ...all.map((one) => el('option', { value: one.id, textContent: areaName(one), selected: one.id === chosen })));
  /** @type {CareFields | null} */
  const care = item ? null : careFields('', null, () => area.value, (entry) => { ownEntry = true; showIcon(entry); });
  const follow = (/** @type {{ target: HTMLInputElement }} */ { target }) => {
    if (!care || ownEntry) return;
    const entry = suggested(target.value);
    care.choose(entry);
    showIcon(entry);
  };
  openForm(item ? t('item.edit') : t('item.add'), [
    field(t('common.name'), el('input', { name: 'name', oninput: follow, value: item?.name ?? '', placeholder: t('item.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('item.area'), area),
    ...(care?.nodes ?? []),
    field(t('item.place'), el('input', { name: 'place', value: item?.place ?? '', maxLength: 80, autocomplete: 'off' })),
    field(t('common.notes'), el('textarea', { name: 'notes', value: item?.notes ?? '', rows: 3, maxLength: 2000 })),
    el('fieldset', {}, el('legend', { textContent: t('item.icon') }), icons),
  ], (values) => store.change((home) => {
    const { name, areaId, place, notes, icon: glyph, guide } = values;
    const id = saveItem(home, item?.id ?? null, { name, areaId, place, notes, icon: glyph, guide });
    if (care) addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values, care.place);
  }));
}

/** @param {Item} item */
const confirmDelete = (item) => ask(t('item.confirmDelete', item.name, tasksAbout(store.state, item.id).length, openProblems(store.state, { itemId: item.id }).length), t('common.delete'), () => attempt((home) => deleteItem(home, item.id)));
