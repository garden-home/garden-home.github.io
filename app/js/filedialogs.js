// The dialogs about the files the app gives.
import { calendarFile, dated } from './calendar.js';
import { store, tried, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { download } from './download.js';
import { AppError } from './errors.js';
import { t } from './i18n.js';
import { heading } from './sheets.js';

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
