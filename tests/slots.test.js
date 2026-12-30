// What fits in a slot of work.
import { addTasks, completeTask, postponeTask, saveTask } from '../app/js/model.js';
import { savePerson } from '../app/js/people.js';
import { createHome } from '../app/js/records.js';
import { fillSlot, planSlot, undoSlot } from '../app/js/slots.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-01';
const names = ({ chosen, left, unknown }) => [chosen, left, unknown].map((lines) => lines.map(({ task }) => task.name));
const durationOf = (task) => task.duration ?? null;
const make = (tasks) => {
  const home = createHome();
  for (const [name, due, duration, more] of tasks) saveTask(home, null, { areaId: 'garden', itemId: null, name, notes: '', repeat: null, season: null, due, duration, ...more }, TODAY);
  return home;
};
const slot = (fields = {}) => ({ day: TODAY, minutes: 60, areaId: null, ...fields });

await test('the most urgent tasks come first, then the ones that still fit', () => {
  const home = make([['Coming', '2026-05-20', 10], ['Now', null, 30], ['Late', '2026-04-01', 20], ['Long', TODAY, 45], ['Unknown', TODAY, undefined], ['Later', '2026-09-01', 5]]);
  equal(names(fillSlot(home, slot(), durationOf)), [['Late', 'Now', 'Coming'], ['Long'], ['Unknown']]);
  equal(names(fillSlot(home, slot({ minutes: 480 }), durationOf)), [['Late', 'Long', 'Now', 'Coming'], [], ['Unknown']]);
});
await test('a slot is filled as things will be on its day', () => {
  const home = make([['Then', '2026-08-20', 10], ['Summer', null, 10, { season: { from: 7, to: 8 } }]]);
  equal(names(fillSlot(home, slot(), durationOf)), [[], [], []]);
  equal(names(fillSlot(home, slot({ day: '2026-08-22' }), durationOf)), [['Then', 'Summer'], [], []]);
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
await test('a task of a season that is planned for another day is not taken from it', () => {
  const home = make([['Prune', null, 10, { season: { from: 5, to: 6 } }]]);
  equal(names(fillSlot(home, slot(), durationOf))[0], ['Prune']);
  postponeTask(home, home.tasks[0].id, '2026-05-20');
  equal(names(fillSlot(home, slot(), durationOf)), [[], [], []]);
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
