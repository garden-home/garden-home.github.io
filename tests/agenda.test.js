// What there is on each day of a month.
import { agenda, daysOf, monthOf } from '../app/js/agenda.js';
import { completeTask, postponeTask, saveItem, saveMembers, saveTask, skipTask } from '../app/js/model.js';
import { leftOf, plan } from '../app/js/planning.js';
import { saveProblem, solveProblem } from '../app/js/problems.js';
import { createHome, past } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-15';
const add = (home, name, fields = {}, today = '2026-01-01') => saveTask(home, null, { areaId: 'garden', itemId: null, name, notes: '', repeat: null, season: null, due: null, ...fields }, today);
// The days with something, as short texts.
const shown = (home, month, today = TODAY, only = {}) => Object.fromEntries([...agenda(home, today, month, only).days].flatMap(([day, { late, todo, expected, over }]) => {
  const all = [...late.map(({ task }) => `!${task.name}`), ...todo.map(({ task }) => task.name), ...expected.map(({ task }) => `~${task.name}`), ...over.map(({ entry, problem }) => `x${(entry ?? problem).name}`)];
  return all.length ? [[Number(day.slice(8)), all]] : [];
}));
const seasons = (home, month, today = TODAY) => agenda(home, today, month).seasons.map(({ line, expected }) => `${expected ? '~' : ''}${line.task.name}`);

await test('a month has its days', () => {
  equal([monthOf('2028-02-17'), daysOf('2028-02-01').length, daysOf('2026-12-01').at(-1)], ['2028-02-01', 29, '2026-12-31']);
});
await test('what is late or has no date is on today, the rest on its day, and what was done on the day it was', () => {
  const home = createHome();
  add(home, 'Late', { due: '2026-03-01' });
  add(home, 'Free');
  add(home, 'Coming', { due: '2026-05-20' });
  completeTask(home, add(home, 'Done'), '2026-05-02');
  const problem = saveProblem(home, null, { areaId: 'garden', itemId: null, name: 'Leak', notes: '', action: 'repair', priority: 'normal', since: '2026-04-01' }, TODAY);
  solveProblem(home, problem, '2026-05-03');
  equal(shown(home, '2026-05-01'), { 2: ['xDone'], 3: ['xLeak'], 15: ['!Late', 'Free'], 20: ['Coming'] });
  equal([shown(home, '2026-03-01'), shown(home, '2026-06-01')], [{}, {}]);
  // The day after, it is still there.
  equal(shown(home, '2026-05-01', '2026-05-16')[16], ['!Late', 'Free']);
  equal(shown(home, '2026-05-01', TODAY, { areaId: 'other' }), {});
});
await test('a repeated task is also expected afterwards, from today when it is late', () => {
  const home = createHome();
  add(home, 'Mow', { repeat: { every: 10, unit: 'day' }, due: '2026-05-18' });
  equal([shown(home, '2026-05-01'), shown(home, '2026-06-01')], [{ 18: ['Mow'], 28: ['~Mow'] }, { 7: ['~Mow'], 17: ['~Mow'], 27: ['~Mow'] }]);
  const late = createHome();
  add(late, 'Filter', { repeat: { every: 1, unit: 'month' }, due: '2026-01-31' });
  equal([shown(late, '2026-05-01'), shown(late, '2026-07-01')], [{ 15: ['!Filter'] }, { 15: ['~Filter'] }]);
  const end = createHome();
  add(end, 'Test', { repeat: { every: 1, unit: 'month' }, due: '2026-05-31' });
  equal([shown(end, '2026-06-01'), shown(end, '2026-07-01')], [{ 30: ['~Test'] }, { 31: ['~Test'] }]); // never moved by a short month
});
await test('a repeated task limited to some months is only expected during them', () => {
  const home = createHome();
  add(home, 'Skim', { repeat: { every: 2, unit: 'week' }, months: { from: 5, to: 9 }, due: '2026-09-10' });
  equal([shown(home, '2026-09-01'), shown(home, '2026-10-01'), shown(home, '2027-04-01'), shown(home, '2027-05-01')], [{ 10: ['Skim'], 24: ['~Skim'] }, {}, {}, { 1: ['~Skim'], 15: ['~Skim'], 29: ['~Skim'] }]);
  // Out of them, it is on the first day of the next period, and not on today.
  equal([shown(home, '2026-11-01', '2026-11-10'), shown(home, '2027-05-01', '2026-11-10')], [{}, { 1: ['Skim'], 15: ['~Skim'], 29: ['~Skim'] }]);
});
await test('a task in a season is told for the months of its season, now and the next years', () => {
  const home = createHome();
  add(home, 'Prune', { season: { from: 5, to: 6 } });
  equal([shown(home, '2026-05-01'), seasons(home, '2026-04-01'), seasons(home, '2026-05-01'), seasons(home, '2026-06-01'), seasons(home, '2026-07-01'), seasons(home, '2027-05-01')], [{}, [], ['Prune'], ['Prune'], [], ['~Prune']]);
  completeTask(home, home.tasks[0].id, TODAY);
  equal([seasons(home, '2026-06-01'), seasons(home, '2027-05-01'), seasons(home, '2028-06-01')], [[], ['Prune'], ['~Prune']]);
  // Late: on today, until the next one.
  const late = createHome();
  add(late, 'Sow', { season: { from: 2, to: 3 } });
  equal([shown(late, '2026-05-01'), seasons(late, '2026-03-01'), seasons(late, '2027-02-01')], [{ 15: ['!Sow'] }, [], ['~Sow']]);
  // Over the new year, and put off.
  const winter = createHome();
  add(winter, 'Tidy', { season: { from: 12, to: 1 } }, TODAY);
  equal([seasons(winter, '2026-12-01'), seasons(winter, '2027-01-01'), seasons(winter, '2027-12-01')], [['Tidy'], ['Tidy'], ['~Tidy']]);
  winter.tasks[0].due = '2026-12-20';
  equal([shown(winter, '2026-12-01'), seasons(winter, '2026-12-01'), seasons(winter, '2027-12-01')], [{ 20: ['Tidy'] }, [], ['~Tidy']]);
});
await test('a task that is skipped leaves what is late, and comes back the next time', () => {
  const home = createHome();
  const id = add(home, 'Trim', { repeat: { every: 6, unit: 'month' }, due: '2025-10-01' });
  const once = add(home, 'Paint', { due: '2026-05-01' });
  skipTask(home, id, TODAY);
  skipTask(home, once, TODAY);
  // Both at the same instant: their order is not fixed.
  equal([shown(home, '2026-05-01')[15].sort(), shown(home, '2026-11-01'), home.entries.map(({ skipped }) => skipped)], [['xPaint', 'xTrim'], { 15: ['Trim'] }, [true, true]]);
});
await test('skipping a season that is late does not skip the next one', () => {
  const home = createHome();
  const id = add(home, 'Prune', { season: { from: 2, to: 3 } });
  skipTask(home, id, '2027-01-20');
  const when = (today) => Object.entries(plan(home, today)).flatMap(([group, tasks]) => tasks.map(({ day }) => `${group} ${day}`));
  equal([when('2027-01-20'), when('2027-02-10')], [['coming 2027-02-01'], ['now 2027-03-31']]);
  skipTask(home, id, '2027-02-10');
  equal(when('2027-02-10'), ['later 2028-02-01']);
});
await test('the task of a group is skipped for the items that are left', () => {
  const home = createHome();
  const fields = { areaId: 'garden', place: '', notes: '' };
  const ids = ['A', 'B'].map((name) => saveItem(home, null, { ...fields, name }));
  const group = saveItem(home, null, { ...fields, name: 'Roses', gathers: true });
  saveMembers(home, group, ids);
  const id = add(home, 'Prune', { itemId: group, repeat: { every: 1, unit: 'year' }, due: '2026-05-01' });
  completeTask(home, id, TODAY, [ids[0]]);
  skipTask(home, id, TODAY);
  equal([past(home, { itemId: ids[1] }).map(({ entry }) => entry.skipped), leftOf(home, home.tasks[0], TODAY).length, shown(home, '2027-05-01', '2027-05-01')], [[true], 2, { 15: ['Prune'] }]);
});
await test('skipping a season that was put off to just before it skips this one', () => {
  const home = createHome();
  const id = add(home, 'Prune', { season: { from: 3, to: 4 } });
  postponeTask(home, id, '2026-02-20');
  skipTask(home, id, '2026-02-20');
  equal([plan(home, '2026-02-20').later.map(({ day }) => day), plan(home, '2026-03-01').now.length, plan(home, '2027-03-01').now.length], [['2027-03-01'], 0, 1]);
});
await test('skipping what is left of a group keeps what was done early for the next season', () => {
  const home = createHome();
  const fields = { areaId: 'garden', place: '', notes: '' };
  const ids = ['A', 'B'].map((name) => saveItem(home, null, { ...fields, name }));
  const group = saveItem(home, null, { ...fields, name: 'Roses', gathers: true });
  saveMembers(home, group, ids);
  const id = add(home, 'Prune', { itemId: group, season: { from: 3, to: 4 } }, '2025-01-01');
  completeTask(home, id, '2026-02-10', [ids[0]]);
  skipTask(home, id, '2026-02-10');
  equal([plan(home, '2026-03-01').now.length, plan(home, '2026-03-01').later.map(({ day }) => day)], [0, ['2027-03-01']]);
});
await test('the open problems are on the day they were noticed, and on today as long as they are open', () => {
  const home = createHome();
  const report = (name, since) => saveProblem(home, null, { areaId: 'garden', itemId: null, name, notes: '', action: 'repair', priority: 'normal', since }, TODAY);
  report('Crack', '2026-05-04');
  report('Noise', TODAY);
  solveProblem(home, report('Leak', '2026-05-06'), '2026-05-09');
  const lines = (month, today = TODAY, only = {}) => [...agenda(home, today, month, only).days].flatMap(([day, { problems, noticed, over }]) => {
    const names = [problems, noticed].map((all) => all.map(({ name }) => name));
    return problems.length || noticed.length || over.length ? [[Number(day.slice(8)), ...names, over.length]] : [];
  });
  equal(lines('2026-05-01'), [[4, [], ['Crack'], 0], [6, [], ['Leak'], 0], [9, [], [], 1], [15, ['Crack', 'Noise'], [], 0]]);
  equal(lines('2026-05-01', '2026-05-16').at(-1), [16, ['Crack', 'Noise'], [], 0]);
  equal([lines('2026-04-01'), lines('2026-05-01', TODAY, { areaId: 'other' })], [[], []]);
});
await test('a date at the end of time does not stop the agenda', () => {
  const home = createHome();
  for (const unit of ['day', 'week', 'month', 'year']) add(home, unit, { repeat: { every: 1, unit }, due: '9999-12-31' });
  equal([shown(home, '2026-05-01'), Object.keys(shown(home, '9999-12-01'))], [{}, ['31']]);
});
