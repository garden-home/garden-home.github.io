// The dialogs about the tasks.
import { icon, iconButton, row } from './components.js';
import { attempt, formatPlanned, formatRepeat, monthName, store, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { t } from './i18n.js';
import { completeTask, deleteEntry, deleteTask, postponeTask, saveTask } from './model.js';
import { lastEntries, nextDue, planned } from './planning.js';
import { UNITS } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { proposed, subject, subjectOf } from './subject.js';

// "after" shows again what is on screen, if it is a dialog.
/** @type {(task: Task, after?: () => void) => void} */
function markDone(task, after = () => {}) {
  let entry = '';
  if (!attempt((home) => { entry = completeTask(home, task.id, localDay()); })) return;
  after();
  toast(t('task.marked', task.name), { text: t('common.undo'), run: () => { if (attempt((home) => deleteEntry(home, entry))) after(); } });
}

// A task is marked as done from a list. The rest of the line opens it.
/** @type {(line: PlannedTask, about?: string, after?: () => void) => HTMLElement} */
export function taskRow(line, about = '', after = undefined) {
  const { task } = line;
  const done = el('button', { type: 'button', className: 'done', ariaLabel: t('task.markDone', task.name), onclick: () => markDone(task, after) }, icon('check'));
  return el('div', { className: 'task' }, done, row('', task.name, () => openTask(task), [about, formatPlanned(line)].filter(Boolean).join(' · ')));
}

/** @param {Task} task */
const dueOf = (task) => nextDue(task, lastEntries(store.state).get(task.id));

/** @param {Task} task */
export function openTask(task) {
  const when = planned(task, lastEntries(store.state).get(task.id), localDay());
  showDialog(
    heading(task.name, whereabouts(task)),
    terms([
      [t('task.due'), formatPlanned(when)],
      [t('task.repeat'), formatRepeat(task)],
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

/**
 * @param {Task | null} task null to add one
 * @param {Subject} about
 * @param {string} proposal its name, proposed for a new one
 */
export function openTaskForm(task, about = proposed(), proposal = '') {
  const chosen = task?.season ? 'season' : task?.repeat?.unit ?? '';
  const unit = el('select', { name: 'unit', onchange: () => show() },
    ...['', ...UNITS, 'season'].map((value) => el('option', { value, textContent: value ? t(`unit.${value}`) : t('task.once'), selected: value === chosen })));
  const every = field(t('task.interval'), el('input', { type: 'number', name: 'every', value: String(task?.repeat?.every ?? 1), min: '1', max: '999', step: '1', inputMode: 'numeric', required: true }));
  const month = (/** @type {string} */ name, /** @type {number} */ value) => el('select', { name }, ...Array.from({ length: 12 }, (_, i) => el('option', { value: String(i + 1), textContent: monthName(i + 1), selected: i + 1 === value })));
  const season = el('div', { className: 'pair' }, field(t('task.from'), month('from', task?.season?.from ?? 3)), field(t('task.to'), month('to', task?.season?.to ?? 4)));
  const due = field(t('task.dueOptional'), el('input', { type: 'date', name: 'due', value: (task && dueOf(task)) ?? '' }));
  const show = () => {
    const seasonal = unit.value === 'season';
    every.hidden = seasonal || !unit.value;
    season.hidden = !seasonal;
    due.hidden = seasonal;
  };
  show();
  openForm(task ? t('task.edit') : t('task.add'), [
    field(t('common.name'), el('input', { name: 'name', value: task?.name ?? proposal, placeholder: t('task.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('task.about'), subject(task ?? about)),
    el('div', { className: 'pair' }, field(t('task.repeat'), unit), every),
    season,
    due,
    field(t('common.notes'), el('textarea', { name: 'notes', value: task?.notes ?? '', rows: 3, maxLength: 2000 })),
  ], (values) => {
    const seasonal = values.unit === 'season';
    const repeat = values.unit && !seasonal ? { every: Number(values.every), unit: values.unit } : null;
    store.change((home) => { saveTask(home, task?.id ?? null, {
      ...subjectOf(values.subject), name: values.name, notes: values.notes, repeat,
      season: seasonal ? { from: Number(values.from), to: Number(values.to) } : null,
      // The date is hidden for a season: only the one of a seasonal task that was put off is kept.
      due: (!seasonal || task?.season) && values.due ? values.due : null,
    }, localDay()); });
  });
}

/** @param {Task} task */
const confirmDelete = (task) => ask(t('task.confirmDelete', task.name), t('common.delete'), () => attempt((home) => deleteTask(home, task.id)));
