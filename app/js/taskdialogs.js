// The dialogs about the tasks.
import { iconButton } from './components.js';
import { areaName, attempt, formatDay, shownArea, store, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { t } from './i18n.js';
import { completeTask, deleteEntry, deleteTask, postponeTask, saveTask } from './model.js';
import { lastEntries, nextDue } from './planning.js';
import { areas, searchItems, UNITS } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';

/** @param {Task} task */
export function markDone(task) {
  let entry = '';
  if (!attempt((home) => { entry = completeTask(home, task.id, localDay()); })) return;
  toast(t('task.marked', task.name), { text: t('common.undo'), run: () => attempt((home) => deleteEntry(home, entry)) });
}

/** @param {Task} task */
const dueOf = (task) => nextDue(task, lastEntries(store.state).get(task.id));

/** @param {Task} task */
export function openTask(task) {
  const day = dueOf(task);
  showDialog(
    heading(task.name, whereabouts(task)),
    terms([
      [t('task.due'), day ? formatDay(day) : ''],
      [t('task.repeat'), task.repeat ? t(`task.every.${task.repeat.unit}`, task.repeat.every) : ''],
      [t('common.notes'), task.notes],
    ]),
    button(t('task.done'), () => { closeDialog(); markDone(task); }, 'primary wide'),
    el('div', { className: 'tools' },
      iconButton('later', t('task.postpone'), () => openPostpone(task)),
      iconButton('edit', t('common.edit'), () => openTaskForm(task)),
      iconButton('remove', t('common.delete'), () => confirmDelete(task), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'quiet')),
  );
}

/** @param {Task} task */
function openPostpone(task) {
  const day = dueOf(task);
  const today = localDay();
  openForm(t('task.postpone'), [
    field(t('task.newDate'), el('input', { type: 'date', name: 'due', value: day && day > today ? day : today, required: true })),
  ], ({ due }) => store.change((home) => postponeTask(home, task.id, due)));
}

// What a task is about: an area, or one of its items. A single list says both.
/** @param {{ areaId: string, itemId: string | null }} chosen */
const subject = (chosen) => el('select', { name: 'subject' }, ...areas(store.state).map((area) => el('optgroup', { label: areaName(area) },
  el('option', { value: JSON.stringify([area.id, null]), textContent: areaName(area), selected: !chosen.itemId && area.id === chosen.areaId }),
  ...searchItems(store.state, area.id).map((item) => el('option', { value: JSON.stringify([area.id, item.id]), textContent: item.name, selected: item.id === chosen.itemId })))));

/**
 * @param {Task | null} task null to add one
 * @param {{ areaId: string, itemId: string | null }} about
 */
export function openTaskForm(task, about = { areaId: shownArea() ?? areas(store.state)[0].id, itemId: null }) {
  const unit = el('select', { name: 'unit', onchange: () => show() },
    ...['', ...UNITS].map((value) => el('option', { value, textContent: value ? t(`unit.${value}`) : t('task.once'), selected: value === (task?.repeat?.unit ?? '') })));
  const every = field(t('task.interval'), el('input', { type: 'number', name: 'every', value: String(task?.repeat?.every ?? 1), min: '1', max: '999', step: '1', inputMode: 'numeric', required: true }));
  const show = () => { every.hidden = !unit.value; };
  show();
  openForm(task ? t('task.edit') : t('task.add'), [
    field(t('common.name'), el('input', { name: 'name', value: task?.name ?? '', placeholder: t('task.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('task.about'), subject(task ?? about)),
    el('div', { className: 'pair' }, field(t('task.repeat'), unit), every),
    field(t('task.dueOptional'), el('input', { type: 'date', name: 'due', value: (task && dueOf(task)) ?? '' })),
    field(t('common.notes'), el('textarea', { name: 'notes', value: task?.notes ?? '', rows: 3, maxLength: 2000 })),
  ], (values) => {
    const [areaId, itemId] = JSON.parse(values.subject);
    const repeat = values.unit ? { every: Number(values.every), unit: values.unit } : null;
    store.change((home) => { saveTask(home, task?.id ?? null, { areaId, itemId, name: values.name, notes: values.notes, repeat, due: values.due || null }); });
  });
}

/** @param {Task} task */
const confirmDelete = (task) => ask(t('task.confirmDelete', task.name), t('common.delete'), () => attempt((home) => deleteTask(home, task.id)));
