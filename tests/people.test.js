// The people: who something is for, and who did it.
import { parseHome } from '../app/js/format.js';
import { merge } from '../app/js/merge.js';
import { addTasks, completeTask, joinTasks, saveEntry, saveItem, saveTask, sharedTasks, skipTask } from '../app/js/model.js';
import { assignedTo, deletePerson, doerOf, peopleOf, personOf, savePerson } from '../app/js/people.js';
import { saveProblem, solveProblem } from '../app/js/problems.js';
import { createHome, tasksAbout } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const TODAY = '2026-06-10';
const TASK = { areaId: 'garden', itemId: null, name: 'Mow', notes: '', repeat: null, season: null, due: null };
const PROBLEM = { areaId: 'garden', itemId: null, name: 'Leak', notes: '', action: 'repair', priority: 'normal', since: TODAY };
/** A home with two people and a plumber. */
function household() {
  const home = createHome();
  const add = (name, trade) => savePerson(home, null, { name, outside: trade !== undefined, trade });
  return { home, bob: add(' Bob '), plumber: add('Ann', 'Plumber'), alice: add('Alice') };
}

await test('the people: the household first, and only those from outside have a trade', () => {
  const { home, bob, plumber } = household();
  equal(peopleOf(home).map(({ name, outside, trade }) => [name, outside ?? false, trade ?? null]), [['Alice', false, null], ['Bob', false, null], ['Ann', true, 'Plumber']]);
  savePerson(home, bob, { name: 'Robert', outside: false, trade: 'Nothing' });
  equal([personOf(home, bob).name, 'trade' in personOf(home, bob)], ['Robert', false]);
  throws(() => savePerson(home, null, { name: ' ', outside: false }), 'nameRequired');
  throws(() => savePerson(home, 'other', { name: 'X', outside: false }), 'notFound');
  deletePerson(home, plumber);
  equal([peopleOf(home).length, personOf(home, plumber).name, personOf(home, undefined)], [2, 'Ann', undefined]);
});
await test('who does something: the person of the device, or the one from outside it is for', () => {
  const { home, bob, plumber, alice } = household();
  const me = personOf(home, alice);
  equal([{}, { forId: bob }, { forId: plumber }, { forId: 'unknown' }].map((record) => doerOf(home, record, me)), [alice, alice, plumber, alice]);
  equal([doerOf(home, { forId: bob }, null), doerOf(home, { forId: plumber }, null)], ['', plumber]);
  deletePerson(home, plumber);
  equal([assignedTo(home, { forId: plumber }), doerOf(home, { forId: plumber }, me)], [undefined, alice]);
});
await test('a task is for someone, and the journal tells who did it', () => {
  const { home, bob, alice } = household();
  const id = saveTask(home, null, { ...TASK, forId: bob }, TODAY);
  const [task] = home.tasks;
  saveTask(home, id, { ...TASK, notes: 'Short' }, TODAY); // not told: it stays
  equal(task.forId, bob);
  const entry = completeTask(home, id, TODAY, null, alice);
  equal([home.entries[0].byId, 'forId' in home.entries[0]], [alice, false]);
  saveEntry(home, entry, { date: TODAY, comment: '', about: null, byId: bob }, TODAY);
  equal(home.entries[0].byId, bob);
  saveEntry(home, entry, { date: TODAY, comment: 'x', about: null }, TODAY);
  equal(home.entries[0].byId, bob);
  saveEntry(home, entry, { date: TODAY, comment: '', about: null, byId: '' }, TODAY);
  equal('byId' in home.entries[0], false);
  saveTask(home, id, { ...TASK, forId: '' }, TODAY);
  equal('forId' in task, false);
  addTasks(home, 'garden', [{ name: 'Dig', repeat: null, season: null, forId: alice }], TODAY);
  equal(home.tasks[1].forId, alice);
  // Nobody did what was skipped.
  skipTask(home, home.tasks[1].id, TODAY);
  equal('byId' in home.entries[1], false);
});
await test('a problem is for someone, and tells who solved it as long as it is', () => {
  const { home, bob, plumber } = household();
  const id = saveProblem(home, null, { ...PROBLEM, forId: plumber, byId: bob }, TODAY);
  const [problem] = home.problems;
  equal([problem.forId, 'byId' in problem], [plumber, false]);
  solveProblem(home, id, TODAY, plumber);
  equal(problem.byId, plumber);
  saveProblem(home, id, { ...PROBLEM, byId: bob }, TODAY);
  equal([problem.byId, problem.forId], [bob, plumber]);
  solveProblem(home, id, null);
  equal('byId' in problem, false);
});
await test('the tasks joined for a group are for the same person, or for nobody', () => {
  for (const same of [true, false]) {
    const { home, bob, alice } = household();
    const group = saveItem(home, null, { areaId: 'garden', name: 'Roses', place: '', notes: '', gathers: true });
    for (const [name, forId] of [['A', bob], ['B', same ? bob : alice]]) {
      const itemId = saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', groupId: group });
      saveTask(home, null, { ...TASK, itemId, forId }, TODAY);
    }
    joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), TODAY);
    equal(tasksAbout(home, group).map(({ forId }) => forId ?? null), [same ? bob : null]);
  }
});
await test('the people are kept, checked and merged with the rest', () => {
  const { home, bob } = household();
  saveTask(home, null, { ...TASK, forId: bob }, TODAY);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  for (const wrong of [{ people: {} }, { people: [{ ...home.people[0], outside: 'yes' }] }, { people: [{ ...home.people[0], trade: 1 }] }, { tasks: [{ ...home.tasks[0], forId: 3 }] }]) throws(() => parseHome(JSON.stringify({ ...home, ...wrong })), 'invalidData');
  const other = structuredClone(home);
  savePerson(home, null, { name: 'Zoe', outside: false });
  savePerson(other, bob, { name: 'Bobby', outside: false });
  equal(peopleOf(merge(home, other)).map(({ name }) => name), ['Alice', 'Bobby', 'Zoe', 'Ann']);
  equal(peopleOf(merge(createHome(), other)).length, 3); // the other device does not have any yet
});
