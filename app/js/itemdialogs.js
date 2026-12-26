// The dialogs about the items.
import { group, icon, iconButton, row, rowText } from './components.js';
import { areaName, attempt, formatDay, store, ui } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';
import { openEntry } from './journaldialogs.js';
import { spotOf } from './drawing.js';
import { deleteItem, saveItem } from './model.js';
import { localDay } from './days.js';
import { plan } from './planning.js';
import { areas, areaOf, journal, tasksAbout } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { openTaskForm, taskRow } from './taskdialogs.js';

/** @param {Item} item */
export function openItem(item) {
  const groups = plan(store.state, localDay(), { itemId: item.id });
  const tasks = [...groups.late, ...groups.now, ...groups.coming, ...groups.later];
  const past = journal(store.state, { itemId: item.id });
  showDialog(
    heading(item.name, areaName(areaOf(store.state, item))),
    terms([[t('item.place'), item.place], [t('common.notes'), item.notes]]),
    el('h3', { className: 'section', textContent: t('item.tasks') }),
    group(
      ...tasks.map((planned) => taskRow(planned, '', () => openItem(item))),
      el('button', { type: 'button', className: 'row', onclick: () => openTaskForm(null, { areaId: item.areaId, itemId: item.id }) }, icon('add'), rowText(t('task.add')))),
    ...(past.length ? [el('h3', { className: 'section', textContent: t('item.past') }), group(...past.map((entry) => row('check', entry.name, () => openEntry(entry), [formatDay(entry.date), entry.comment].filter(Boolean).join(' · '))))] : []),
    el('div', { className: 'tools' },
      store.state.plan && iconButton('pin', spotOf(store.state, item) ? t('item.onPlan') : t('item.toPlan'), () => showOnPlan(item)),
      iconButton('edit', t('common.edit'), () => openItemForm(item)),
      iconButton('remove', t('common.delete'), () => confirmDelete(item), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')),
  );
}

// Where the item is on the plan, or the choice of its place.
/** @param {Item} item */
function showOnPlan(item) {
  const spot = spotOf(store.state, item);
  closeDialog();
  if (spot) {
    ui.level = spot.levelId;
    ui.found = item.id;
  } else ui.placing = item.id;
  ui.go(spot ? 'plan' : 'draw');
}

/** @param {Item | null} item null to add one */
export function openItemForm(item) {
  const all = areas(store.state);
  const chosen = item?.areaId ?? ui.area ?? all[0].id;
  openForm(item ? t('item.edit') : t('item.add'), [
    field(t('common.name'), el('input', { name: 'name', value: item?.name ?? '', placeholder: t('item.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('item.area'), el('select', { name: 'areaId' }, ...all.map((area) => el('option', { value: area.id, textContent: areaName(area), selected: area.id === chosen })))),
    field(t('item.place'), el('input', { name: 'place', value: item?.place ?? '', maxLength: 80, autocomplete: 'off' })),
    field(t('common.notes'), el('textarea', { name: 'notes', value: item?.notes ?? '', rows: 3, maxLength: 2000 })),
  ], ({ name, areaId, place, notes }) => store.change((home) => { saveItem(home, item?.id ?? null, { name, areaId, place, notes }); }));
}

/** @param {Item} item */
const confirmDelete = (item) => ask(t('item.confirmDelete', item.name, tasksAbout(store.state, item.id).length), t('common.delete'), () => attempt((home) => deleteItem(home, item.id)));
