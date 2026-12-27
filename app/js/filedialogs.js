// The dialogs about the files the app gives.
import { calendarFile, dated } from './calendar.js';
import { errorText, store, syncer, tried, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { download } from './download.js';
import { decode } from './dxf.js';
import { AppError } from './errors.js';
import { parseHome } from './format.js';
import { t } from './i18n.js';
import { merge } from './merge.js';
import { readPlan } from './planfile.js';
import { present } from './records.js';
import { ask, heading } from './sheets.js';

// The person is told what the file does before it is made: it does not follow the changes made later.
export function openCalendar() {
  const give = () => tried(() => {
    const events = dated(store.state, localDay()).map(({ task, day }) => ({ id: task.id, day, title: `${task.name} (${whereabouts(task)})`, notes: task.notes }));
    if (!events.length) throw new AppError('nothingDated');
    download(`garden-home-${localDay()}.ics`, 'text/calendar', calendarFile(events, new Date().toISOString()));
    closeDialog();
  });
  showDialog(
    heading(t('calendar.title')),
    el('p', { textContent: t('calendar.what') }),
    el('p', { textContent: t('calendar.again') }),
    el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet'), button(t('calendar.export'), give, 'primary')),
  );
}

const LARGEST = 20_000_000; // bytes: reading more could freeze a phone

// The rooms, doors and windows of a DXF file, or null after saying why it cannot be read.
/** @param {File} file */
export async function readPlanFile(file) {
  try {
    if (file.size > LARGEST) throw new AppError('planTooLarge');
    return readPlan(decode(await file.arrayBuffer()));
  } catch (error) {
    toast(errorText(error));
    return null;
  }
}

export const exportBackup = () => download(`garden-home-${localDay()}.json`, 'application/json', JSON.stringify(store.state, null, 2));

// The file is read and checked before the question: a wrong one changes nothing.
/** @param {any} event the choice of a file */
export async function importBackup({ target }) {
  const [file] = target.files;
  if (!file) return;
  try {
    const home = parseHome(await file.text());
    target.value = ''; // so that the same file can be chosen again
    const [tasks, entries] = [present(home.tasks).length, present(home.entries).length];
    // What is shared would come back after being replaced: the two are merged instead.
    const shared = Boolean(syncer.config);
    ask(shared ? t('backup.confirmMerge', tasks, entries) : t('backup.confirm', tasks, entries), shared ? t('backup.merge') : t('backup.replace'),
      () => { if (tried(() => store.replace(shared ? merge(home, store.state) : home, 'user'))) toast(t('backup.done')); });
  } catch (error) {
    target.value = '';
    toast(errorText(error));
  }
}
