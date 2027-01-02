// The dialogs about what was done.
import { iconButton, pastRow } from './components.js';
import { attempt, formatDay, formatPast, itemIcon, me, store, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';
import { deleteEntry, saveEntry } from './model.js';
import { personOf } from './people.js';
import { photoSection } from './photodialogs.js';
import { solvedRow } from './problemdialogs.js';
import { itemOf } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { personFields, proposed, subject, subjectOf } from './subject.js';

// The items of a group that something was done for, even if they were deleted since.
/** @param {Entry} entry */
const doneFor = ({ doneIds = [] }) => doneIds.flatMap((id) => itemOf(store.state, { itemId: id })?.name ?? []).join(', ');

// The line of a list. Under the title of its day, it is not "dated".
/** @type {(entry: Entry, where?: Where, dated?: boolean) => HTMLElement} */
export const entryRow = (entry, where = {}, dated = true) => pastRow(entry.skipped ? 'skipped' : 'check', entry.name, () => openEntry(entry), [entry.skipped && t('journal.skipped'), where.text].filter(Boolean).join(' · '), where,
  personOf(store.state, entry.byId)?.name ?? '', dated ? formatPast(entry.date) : null, entry.comment);

/** @typedef {{ entry?: Entry, problem?: Problem }} Over */
// What is over is an entry or a solved problem. Each of them has a line.
/** @param {Over} line */
export const recordOf = ({ entry, problem }) => /** @type {Entry | Problem} */ (entry ?? problem);
/** @type {(line: Over, where?: Where, dated?: boolean) => HTMLElement} */
export const overRow = ({ entry, problem }, where = {}, dated = true) => (entry ? entryRow(entry, where, dated) : solvedRow(/** @type {Problem} */ (problem), where, dated));

/** @param {Entry} entry */
export function openEntry(entry) {
  showDialog(
    heading(entry.name, whereabouts(entry), itemIcon(entry)),
    terms([[entry.skipped ? t('journal.skippedOn') : t('journal.date'), formatDay(entry.date)], [t('person.doneBy'), personOf(store.state, entry.byId)?.name ?? ''], [entry.skipped ? t('group.skippedFor') : t('group.doneFor'), doneFor(entry)], [t('journal.comment'), entry.comment]]),
    ...photoSection(entry, () => openEntry(entry)),
    el('div', { className: 'tools' },
      iconButton('edit', t('common.edit'), () => openEntryForm(entry)),
      iconButton('remove', t('common.delete'), () => confirmDelete(entry), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')),
  );
}

// What comes from a task keeps its name and what it is about: only the date and the comment are changed.
/** @param {Entry | null} entry null to add something done without a task */
export function openEntryForm(entry) {
  const free = !entry?.taskId && !entry?.partOf;
  const today = localDay();
  openForm(entry ? t('journal.edit') : t('journal.add'), [
    free && field(t('common.name'), el('input', { name: 'name', value: entry?.name ?? '', placeholder: t('task.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    free && field(t('task.about'), subject(entry ?? proposed())),
    field(entry?.skipped ? t('journal.skippedOn') : t('journal.date'), el('input', { type: 'date', name: 'date', value: entry?.date ?? today, max: today, required: true })),
    ...(entry?.skipped ? [] : personFields('byId', entry ? entry.byId : me()?.id)),
    field(t('journal.comment'), el('textarea', { name: 'comment', value: entry?.comment ?? '', rows: 3, maxLength: 2000 })),
  ], (values) => store.change((home) => {
    const about = free ? { name: values.name, ...subjectOf(values.subject) } : null;
    saveEntry(home, entry?.id ?? null, { date: values.date, comment: values.comment, about, byId: values.byId }, today);
  }));
}

/** @param {Entry} entry */
const confirmDelete = (entry) => ask(entry.taskId || entry.partOf ? t('journal.confirmUndo', entry.name) : t('journal.confirmDelete', entry.name), t('common.delete'), () => attempt((home) => deleteEntry(home, entry.id)));
