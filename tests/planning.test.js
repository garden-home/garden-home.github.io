// When each task has to be done.
import { lastEntries, plan } from '../app/js/planning.js';
import { createHome } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-15';
const task = (id, fields) => ({ id, areaId: 'garden', itemId: null, name: id, notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...fields });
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

// The group and the bounds of a seasonal task, on several days. "done" is the last day it was done.
const season = (from, to, since, done, days, fields = {}) => {
  const home = createHome();
  home.tasks = [task('t', { season: { from, to, since }, ...fields })];
  if (done) home.entries = [entry('e', 't', done)];
  return days.map((today) => {
    const [[group, [{ day, bound }]]] = Object.entries(plan(home, today)).filter(([, tasks]) => tasks.length);
    return [group, bound, day].filter(Boolean).join(' ');
  });
};

await test('a seasonal task is to do during its season, late after it, until the next one', () => {
  equal(season(2, 3, '2025-06-01', null, ['2025-12-31', '2026-01-01', '2026-02-01', '2026-03-31', '2026-04-01', '2027-01-31', '2027-02-01']), [
    'later from 2026-02-01', 'coming from 2026-02-01', 'now until 2026-03-31', 'now until 2026-03-31', 'late until 2026-03-31', 'late until 2026-03-31', 'now until 2027-03-31']);
});
await test('a seasonal task comes back the next year once done, even late or a little early', () => {
  equal(season(2, 3, '2025-06-01', '2026-02-10', ['2026-02-10', '2026-12-31', '2027-01-01', '2027-02-01']), ['later from 2027-02-01', 'later from 2027-02-01', 'coming from 2027-02-01', 'now until 2027-03-31']);
  equal(season(2, 3, '2025-06-01', '2026-08-01', ['2026-08-01', '2027-02-01']), ['later from 2027-02-01', 'now until 2027-03-31']);
  equal(season(2, 3, '2025-06-01', '2026-01-01', ['2026-01-05', '2026-02-05', '2027-02-01']), ['later from 2027-02-01', 'later from 2027-02-01', 'now until 2027-03-31']);
  equal(season(2, 3, '2025-06-01', '2025-12-31', ['2026-01-05', '2026-02-01']), ['coming from 2026-02-01', 'now until 2026-03-31']);
});
await test('a season can go over the new year', () => {
  equal(season(11, 2, '2025-06-01', null, ['2025-10-31', '2025-11-01', '2026-01-15', '2026-02-28', '2026-03-01']), ['coming from 2025-11-01', 'now until 2026-02-28', 'now until 2026-02-28', 'now until 2026-02-28', 'late until 2026-02-28']);
  equal(season(11, 2, '2025-06-01', '2025-12-24', ['2026-01-15', '2026-11-01']), ['later from 2026-11-01', 'now until 2027-02-28']);
});
await test('a season already over when the task is added is not late, a current one is to do', () => {
  equal([season(2, 3, '2026-04-01', null, ['2026-04-01']), season(2, 3, '2026-03-31', null, ['2026-03-31', '2026-04-01'])], [['later from 2027-02-01'], ['now until 2026-03-31', 'late until 2026-03-31']]);
});
await test('a season of the whole year, or of all months but one, is done once a year', () => {
  equal(season(1, 12, '2025-06-01', '2026-12-20', ['2026-12-20', '2027-01-01']), ['coming from 2027-01-01', 'now until 2027-12-31']);
  equal(season(3, 1, '2025-06-01', '2026-02-10', ['2026-02-10', '2026-03-01', '2027-03-01']), ['later from 2027-03-01', 'later from 2027-03-01', 'now until 2028-01-31']);
});
await test('a seasonal task that was put off follows the date chosen', () => {
  equal(season(2, 3, '2025-06-01', null, ['2026-02-10', '2026-05-01', '2026-05-02'], { due: '2026-05-01' }), ['later 2026-05-01', 'now 2026-05-01', 'late 2026-05-01']);
});
await test('a day planned in a season that goes by leaves the task to do until the end of the season', () => {
  const planned = (due, days, from = 2, to = 3) => season(from, to, '2025-06-01', null, days, { due });
  equal(planned('2026-02-20', ['2026-01-10', '2026-02-10', '2026-02-20', '2026-02-21', '2026-03-31', '2026-04-01']),
    ['later 2026-02-20', 'coming 2026-02-20', 'now 2026-02-20', 'now until 2026-03-31', 'now until 2026-03-31', 'late until 2026-03-31']);
  // The next season is another one.
  equal(planned('2026-02-20', ['2027-01-31', '2027-02-01']), ['late until 2026-03-31', 'now until 2027-03-31']);
  // Over the new year, and planned just before the season.
  equal(planned('2026-12-28', ['2027-01-05', '2027-02-01'], 12, 1), ['now until 2027-01-31', 'late until 2027-01-31']);
  equal(season(3, 4, '2026-01-01', null, ['2026-02-25', '2026-03-01'], { due: '2026-02-20' }), ['now until 2026-04-30', 'now until 2026-04-30']);
  equal(season(1, 2, '2026-06-01', null, ['2026-12-20', '2027-03-01'], { due: '2026-12-10' }), ['now until 2027-02-28', 'late until 2027-02-28']);
});
await test('a season can last a single month', () => {
  equal(season(6, 6, '2025-01-01', null, ['2026-06-01', '2026-06-30', '2026-07-01']), ['now until 2026-06-30', 'now until 2026-06-30', 'late until 2026-06-30']);
});

// A weekly task limited to some months, on several days.
const weekly = (from, to, done, days, fields = {}) => {
  const home = createHome();
  home.tasks = [task('t', { repeat: { every: 1, unit: 'week' }, months: { from, to }, ...fields })];
  if (done) home.entries = [entry('e', 't', done)];
  return days.map((today) => {
    const [[group, [{ day, bound }]]] = Object.entries(plan(home, today)).filter(([, tasks]) => tasks.length);
    return [group, bound, day].filter(Boolean).join(' ');
  });
};
await test('a repeated task limited to some months waits for them, and is never late out of them', () => {
  // Without any date: to do now, or from the first day of the next period.
  equal(weekly(5, 9, null, ['2026-01-10', '2026-04-15', '2026-05-01', '2026-09-30', '2026-10-01']), ['later 2026-05-01', 'coming 2026-05-01', 'now', 'now', 'later 2027-05-01']);
  equal(weekly(5, 9, '2026-06-10', ['2026-06-10', '2026-06-17', '2026-06-18']), ['coming 2026-06-17', 'now 2026-06-17', 'late 2026-06-17']);
  // The next time is after the period: it is the first day of the next one.
  equal(weekly(5, 9, '2026-09-28', ['2026-09-29', '2026-12-01', '2027-05-01', '2027-05-02']), ['later 2027-05-01', 'later 2027-05-01', 'now 2027-05-01', 'late 2027-05-01']);
  // Not done by the end of the period: what was late is forgotten, even if the app is only opened during the next one.
  equal(weekly(5, 9, '2026-09-10', ['2026-09-30', '2026-10-01', '2027-04-30', '2027-05-01', '2027-06-01']), ['late 2026-09-17', 'later 2027-05-01', 'coming 2027-05-01', 'now 2027-05-01', 'late 2027-05-01']);
});
await test('the months of a repeated task can go over the new year, or be a single one', () => {
  equal(weekly(11, 2, '2026-12-28', ['2026-12-29', '2027-01-04', '2027-02-28', '2027-03-01']), ['coming 2027-01-04', 'now 2027-01-04', 'late 2027-01-04', 'later 2027-11-01']);
  equal(weekly(6, 6, null, ['2026-06-30', '2026-07-01']), ['now', 'later 2027-06-01']);
});
await test('a date chosen out of the months of a repeated task is a firm one', () => {
  equal(weekly(5, 9, null, ['2026-04-01', '2026-04-20', '2026-04-21', '2026-05-10'], { due: '2026-04-20' }), ['coming 2026-04-20', 'now 2026-04-20', 'late 2026-04-20', 'late 2026-04-20']);
});
await test('the months only count for a repetition that is not every year, and not for the whole year', () => {
  equal(weekly(5, 9, null, ['2026-01-10'], { repeat: null }), ['now']);
  equal(weekly(5, 9, null, ['2026-01-10'], { repeat: { every: 2, unit: 'year' } }), ['now']);
  equal(weekly(5, 9, null, ['2026-01-10'], { season: { from: 2, to: 3, since: '2026-01-01' } }), ['coming from 2026-02-01']);
  equal(weekly(4, 3, '2026-03-20', ['2026-04-02']), ['late 2026-03-27']);
});
