// What fits in a slot of work.
import { addTasks, completeTask, postponeTask, saveTask } from '../app/js/model.js';
import { savePerson } from '../app/js/people.js';
import { createHome } from '../app/js/records.js';
import { fillSlot, planSlot, undoSlot } from '../app/js/slots.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-01';
const show = (lines) => lines.map(({ task }) => task.name);
const names = ({ chosen, left, unknown }) => [chosen, left, unknown].map(show);
const durationOf = (task) => task.duration ?? null;
const make = (tasks) => {
  const home = createHome();
  for (const [name, due, duration, more] of tasks) saveTask(home, null, { areaId: 'garden', itemId: null, name, notes: '', repeat: null, season: null, due, duration, ...more }, TODAY);
  return home;
};
const slot = (fields = {}) => ({ day: TODAY, today: TODAY, minutes: 60, areaId: null, ...fields });

await test('the most urgent tasks come first, then the ones that still fit', () => {
  const home = make([['Soon', null, 10, { repeat: { every: 1, unit: 'month' } }], ['Now', null, 30], ['Late', '2026-04-01', 20], ['Long', TODAY, 45], ['Unknown', TODAY, undefined], ['Later', '2026-09-01', 5]]);
  completeTask(home, home.tasks[0].id, '2026-04-05');
  equal(names(fillSlot(home, slot(), durationOf)), [['Late', 'Now', 'Soon'], ['Long'], ['Unknown']]);
  equal(names(fillSlot(home, slot({ minutes: 480 }), durationOf)), [['Late', 'Long', 'Now', 'Soon'], [], ['Unknown']]);
});
await test('a slot is filled as things will be on its day', () => {
  const home = make([['Monthly', null, 10, { repeat: { every: 1, unit: 'month' } }], ['Summer', null, 10, { season: { from: 7, to: 8 } }]]);
  completeTask(home, home.tasks[0].id, TODAY);
  equal(names(fillSlot(home, slot({ day: '2026-05-10' }), durationOf)), [[], [], []]);
  equal(names(fillSlot(home, slot({ day: '2026-08-22' }), durationOf)), [['Monthly', 'Summer'], [], []]);
});
await test('what was done lately, or waits for its season, is not ticked', () => {
  const home = make([['Mow', null, 10, { repeat: { every: 2, unit: 'week' } }], ['Take out', null, 10, { season: { from: 5, to: 6 } }]]);
  completeTask(home, home.tasks[0].id, '2026-04-10');
  const { chosen, early } = fillSlot(home, slot({ day: '2026-04-10', today: '2026-04-10' }), durationOf);
  equal([show(chosen), show(early)], [[], ['Mow', 'Take out']]);
  equal(show(fillSlot(home, slot({ day: '2026-04-21', today: '2026-04-10' }), durationOf).chosen), ['Mow']);
});
await test('what is repeated in some months only is not ticked just before them', () => {
  const home = make([['Skim', null, 10, { repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 9 } }]]);
  completeTask(home, home.tasks[0].id, '2025-09-28');
  const { chosen, early } = fillSlot(home, slot({ day: '2026-04-28', today: '2026-04-28' }), durationOf);
  equal([show(chosen), show(early), show(fillSlot(home, slot(), durationOf).chosen)], [[], ['Skim'], ['Skim']]);
});
await test('what is in a slot is not taken by another one, earlier or later', () => {
  const home = make([['Once', null, 10], ['Weekly', null, 10, { repeat: { every: 1, unit: 'week' } }], ['Season', null, 10, { season: { from: 5, to: 6 } }]]);
  completeTask(home, home.tasks[1].id, '2026-04-20');
  planSlot(home, home.tasks.map(({ id }) => id), '2026-05-09');
  for (const day of [TODAY, '2026-05-12']) {
    const { chosen, dated } = fillSlot(home, slot({ day }), durationOf);
    equal([day, show(chosen), show(dated).sort()], [day, [], ['Once', 'Season', 'Weekly']]);
  }
  equal(show(fillSlot(home, slot({ day: '2026-05-09' }), durationOf).chosen).sort(), ['Once', 'Season', 'Weekly']);
  // The day went by, and nothing was done.
  equal(show(fillSlot(home, slot({ day: '2026-05-12', today: '2026-05-11' }), durationOf).chosen).sort(), ['Once', 'Season', 'Weekly']);
});
await test('a slot is for one area and one person', () => {
  const home = make([['Mine', TODAY, 10], ['Anybody', TODAY, 10]]);
  home.areas.push({ ...home.areas[0], id: 'pool', name: 'Pool' });
  addTasks(home, 'pool', [{ name: 'Pool', repeat: null, season: null }], TODAY);
  const [me, other, plumber] = [['Ann', false], ['Bob', false], ['Plumber', true]].map(([name, outside]) => savePerson(home, null, { name, outside }));
  home.tasks[0].forId = me;
  equal(names(fillSlot(home, slot({ areaId: 'garden', personId: me }), durationOf))[0], ['Anybody', 'Mine']);
  equal(names(fillSlot(home, slot({ areaId: 'garden', personId: other }), durationOf))[0], ['Anybody']);
  equal(names(fillSlot(home, slot({ areaId: 'pool' }), durationOf)), [[], [], ['Pool']]);
  home.tasks[0].forId = plumber;
  equal(names(fillSlot(home, slot({ areaId: 'garden' }), durationOf))[0], ['Anybody']);
});
await test('the tasks of a slot get its day, and their former date once it is undone', () => {
  const home = make([['Late', '2026-04-01', 10, { repeat: { every: 1, unit: 'year' } }], ['Free', null, 10], ['Moved', TODAY, 10], ['Other', TODAY, 10]]);
  completeTask(home, home.tasks[0].id, '2025-04-01');
  const before = home.tasks.map(({ due, dueFrom }) => [due, dueFrom]);
  const former = planSlot(home, home.tasks.slice(0, 3).map(({ id }) => id), '2026-05-09');
  equal(home.tasks.map(({ due }) => due), ['2026-05-09', '2026-05-09', '2026-05-09', TODAY]);
  equal(home.tasks[0].dueFrom, home.entries[0].id);
  postponeTask(home, home.tasks[2].id, '2026-05-10');
  undoSlot(home, former, '2026-05-09');
  equal(home.tasks.map(({ due, dueFrom }) => [due, dueFrom]), [before[0], before[1], ['2026-05-10', null], before[3]]);
});
