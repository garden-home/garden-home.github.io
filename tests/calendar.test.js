// The calendar file.
import { calendarFile, dated } from '../app/js/calendar.js';
import { completeTask, saveTask } from '../app/js/model.js';
import { createHome } from '../app/js/records.js';
import { equal, test } from './harness.js';

const NOW = '2026-05-10T08:30:15.123Z';
const event = (fields) => ({ id: 'a', day: '2026-12-31', title: 'Tondre', notes: '', ...fields });
const unfolded = (file) => file.replaceAll('\r\n ', '');

await test('the days of the calendar come from what is left to do', () => {
  const home = createHome();
  const add = (name, fields) => saveTask(home, null, { areaId: 'garden', itemId: null, name, notes: '', repeat: null, season: null, due: null, ...fields }, '2026-01-01');
  add('late', { due: '2026-05-01' });
  add('today', { due: '2026-05-10' });
  add('far', { due: '2027-08-01' });
  add('none');
  add('during', { season: { from: 4, to: 6 } });
  add('missed', { season: { from: 2, to: 3 } });
  add('next', { season: { from: 7, to: 8 } });
  completeTask(home, add('done', { due: '2026-05-20' }), '2026-05-02');
  completeTask(home, add('again', { repeat: { every: 1, unit: 'month' } }), '2026-05-02');
  equal(Object.fromEntries(dated(home, '2026-05-10').map(({ task, day }) => [task.name, day])),
    { missed: '2026-05-10', late: '2026-05-10', today: '2026-05-10', during: '2026-05-10', again: '2026-06-02', next: '2026-07-01', far: '2027-08-01' });
});
await test('an event lasts one day, with a reminder and a stable identifier', () => {
  equal(calendarFile([event()], NOW).split('\r\n'), [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Garden & Home//garden-home//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:a@garden-home', 'DTSTAMP:20260510T083015Z', 'SEQUENCE:29640030', 'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101', 'TRANSP:TRANSPARENT', 'SUMMARY:Tondre',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Tondre', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '']);
});
await test('no text can break the file or add an event', () => {
  const file = calendarFile([event({ title: 'a, b; c\\d\u0007', notes: 'one\r\nEND:VEVENT\ntwo\rthree' })], NOW);
  equal(file.split('\r\n').filter((line) => /^(SUMMARY|DESCRIPTION|END:VEVENT)/.test(line)), ['SUMMARY:a\\, b\\; c\\\\d ', 'DESCRIPTION:one\\nEND:VEVENT\\ntwo three', 'DESCRIPTION:a\\, b\\; c\\\\d ', 'END:VEVENT']);
});
await test('long lines are folded at 75 bytes without cutting a character', () => {
  const title = 'é🌿'.repeat(40);
  const file = calendarFile([event({ title })], NOW);
  const sizes = file.split('\r\n').map((line) => new TextEncoder().encode(line).length);
  equal([Math.max(...sizes) <= 75, Math.max(...sizes) > 70, unfolded(file).includes(`SUMMARY:${title}\r\n`), file.includes('\ufffd')], [true, true, true, false]);
  equal(calendarFile([event({ title: 'x'.repeat(67) })], NOW).includes(`SUMMARY:${'x'.repeat(67)}\r\n`), true);
});
