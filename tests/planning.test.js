// When each task has to be done.
import { lastEntries, plan } from '../app/js/planning.js';
import { createHome } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-15';
const task = (id, fields) => ({ id, areaId: 'garden', itemId: null, name: id, notes: '', repeat: null, due: null, dueFrom: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...fields });
const entry = (id, taskId, date, createdAt = '2026-01-01T00:00:00.000Z') => ({ id, taskId, areaId: 'garden', itemId: null, name: '', date, comment: '', createdAt, updatedAt: createdAt });
const shown = (home, only) => Object.fromEntries(Object.entries(plan(home, TODAY, only)).filter(([, tasks]) => tasks.length).map(([group, tasks]) => [group, tasks.map((p) => p.task.id)]));

await test('tasks are grouped by urgency, and sorted by date then name', () => {
  const home = createHome();
  home.tasks = [task('later', { due: '2026-06-16' }), task('coming', { due: '2026-06-15' }), task('tomorrow', { due: '2026-05-16' }), task('today', { due: TODAY }), task('undated'), task('Autre'),
    task('yesterday', { due: '2026-05-14' }), task('old', { due: '2025-12-01' }), task('gone', { due: '2026-05-01', deletedAt: '2026-05-02T00:00:00.000Z' }), task('over')];
  home.entries = [entry('e', 'over', '2026-05-01')];
  equal(shown(home), { late: ['old', 'yesterday'], now: ['today', 'Autre', 'undated'], coming: ['tomorrow', 'coming'], later: ['later'], done: ['over'] });
});
await test('tasks can be limited to an area or an item', () => {
  const home = createHome();
  home.areas.push({ id: 'pool', name: 'Pool', icon: 'pool', updatedAt: '2026-01-01T00:00:00.000Z' });
  home.items.push({ id: 'pump', areaId: 'pool', name: 'Pump', place: '', notes: '', updatedAt: '2026-01-01T00:00:00.000Z' });
  home.tasks = [task('a'), task('b', { areaId: 'pool' }), task('c', { itemId: 'pump' })]; // the item has moved to the pool since
  equal([shown(home, { areaId: 'garden' }), shown(home, { areaId: 'pool' }), shown(home, { itemId: 'pump' })], [{ now: ['a'] }, { now: ['b', 'c'] }, { now: ['c'] }]);
});
await test('the last time is the latest day, then the latest record', () => {
  const home = createHome();
  home.entries = [entry('a', 't', '2026-05-02'), entry('b', 't', '2026-05-01', '2026-06-01T00:00:00.000Z'), entry('c', 't', '2026-05-02', '2026-02-01T00:00:00.000Z'), entry('d', null, '2026-05-09'),
    { ...entry('e', 't', '2026-05-09'), deletedAt: '2026-05-10T00:00:00.000Z' }, entry('g', 'u', '2026-05-01'), entry('f', 'u', '2026-05-01')];
  equal([...lastEntries(home)].map(([id, last]) => [id, last.id]), [['t', 'c'], ['u', 'g']]);
});
