// The filter of the lists.
import { isFiltered, matcher, noFilter, stillThere } from '../app/js/filter.js';
import { completeTask, deleteItem, saveArea, saveItem, saveTask } from '../app/js/model.js';
import { removeCard, saveCard } from '../app/js/guides.js';
import { savePerson } from '../app/js/people.js';
import { saveProblem, solveProblem } from '../app/js/problems.js';
import { createHome, present } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-06-10';
const home = createHome();
const house = saveArea(home, null, { name: 'House', icon: 'house' }) ?? home.areas[1].id;
const item = (name, more = {}) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', ...more });
const alice = savePerson(home, null, { name: 'Alice', outside: false });
const shed = item('Shed', { holds: true });
const mower = item('Mower', { insideId: shed, guide: 'mower' });
const roses = item('Roses', { gathers: true, insideId: shed, guide: 'rose' });
const [red, white] = [item('Red', { groupId: roses }), item('White', { groupId: roses })];
const boiler = item('Boiler', { areaId: house });
const task = (name, itemId, due, more = {}) => saveTask(home, null, { areaId: itemId === boiler ? house : 'garden', itemId, name, notes: '', repeat: { every: 1, unit: 'month' }, season: null, due, ...more }, TODAY);
const prune = task('Prune', roses, '2026-06-01');
task('Oil', mower, null, { forId: alice });
task('Service', boiler, '2026-09-01');
task('Rake', null, null);
const problem = (name, itemId, action, more = {}) => saveProblem(home, null, { areaId: 'garden', itemId, name, notes: '', action, priority: 'normal', since: TODAY, ...more }, TODAY);
problem('Blade', mower, 'repair');
const spots = problem('Spots', red, 'watch');
problem('Odd', white, 'watch', { forId: alice });
home.problems[2].action = 'newer'; // shown as something to repair
const kept = (fields, data = home) => {
  const keeps = matcher(data, { ...noFilter(), ...fields }, TODAY);
  return [present(data.items).filter(keeps.item), present(data.tasks).filter(keeps.task), present(data.problems).filter(keeps.problem)].map((records) => records.map(({ name }) => name).join(' '));
};

await test('without anything chosen, all is kept', () => {
  equal(kept({}), ['Shed Mower Roses Red White Boiler', 'Prune Oil Service Rake', 'Blade Spots Odd']);
  equal([isFiltered(noFilter()), isFiltered({ ...noFilter(), needs: ['late'] }), isFiltered({ ...noFilter(), room: 'x' })], [false, true, true]);
});
await test('by area, room, group and entry of the guide, with what is inside', () => {
  equal(kept({ area: house }), ['Boiler', 'Service', '']);
  equal(kept({ room: shed }), ['Shed Mower Roses Red White', 'Prune Oil', 'Blade Spots Odd']);
  equal(kept({ group: roses }), ['Roses Red White', 'Prune', 'Spots Odd']);
  equal(kept({ guide: 'rose' }), ['Roses Red White', 'Prune', 'Spots Odd']);
  equal(kept({ guide: 'mower' }), ['Mower', 'Oil', 'Blade']);
});
await test('by what is needed: any of the needs, on the item, its group or its problems', () => {
  equal(kept({ needs: ['late'] }), ['Roses Red White', 'Prune', '']);
  equal(kept({ needs: ['now'] }), ['Mower', 'Oil Rake', '']);
  equal(kept({ needs: ['repair'] }), ['Mower White', '', 'Blade Odd']);
  equal(kept({ needs: ['now', 'watch'] }), ['Mower Red', 'Oil Rake', 'Spots']);
});
await test('several fields have to match together, and the person is the one of the same task', () => {
  equal(kept({ person: alice }), ['Mower White', 'Oil', 'Odd']);
  equal(kept({ person: alice, needs: ['late'] }), ['', '', '']);
  equal(kept({ area: house, room: shed }), ['', '', '']);
});
await test('what was done: by whom, and for which items of a group', () => {
  const data = structuredClone(home);
  completeTask(data, prune, TODAY, [red], alice);
  completeTask(data, data.tasks[2].id, TODAY);
  solveProblem(data, spots, TODAY, alice);
  const entries = (fields) => data.entries.filter(matcher(data, { ...noFilter(), ...fields }, TODAY).entry).map(({ name }) => name).join(' ');
  equal([entries({}), entries({ person: alice }), entries({ group: roses }), entries({ area: house }), entries({ needs: ['late'] })], ['Prune Service', 'Prune', 'Prune', 'Service', '']);
  // Once done for one of them, it is still late for the other. A problem that is solved is for who solved it.
  equal(kept({ needs: ['late'] }, data), ['Roses White', 'Prune', '']);
  equal(kept({ person: alice }, data)[2], 'Spots Odd');
});
await test('what was deleted since is no longer in the filter', () => {
  const data = structuredClone(home);
  const filter = { area: house, room: shed, group: roses, guide: 'mower', person: alice, needs: ['late'] };
  equal(stillThere(data, filter), filter);
  deleteItem(data, mower);
  deleteItem(data, shed);
  equal(stillThere(data, { ...filter, area: 'gone', person: 'gone' }), { ...filter, area: '', room: '', guide: '', person: '' });
});
await test('an entry of the guide that was deleted is no longer in the filter, even if items still have it', () => {
  const data = structuredClone(home);
  const guide = saveCard(data, null, { name: 'Vacuum', tasks: [{ name: 'Empty it', repeat: null, season: null }] });
  data.items[0].guide = guide;
  equal(stillThere(data, { ...noFilter(), guide }).guide, guide);
  removeCard(data, guide);
  equal(stillThere(data, { ...noFilter(), guide }).guide, '');
});
await test('filtering a large home by person is quick', () => {
  const data = createHome();
  const person = savePerson(data, null, { name: 'Bob', outside: false });
  for (let i = 0; i < 16; i += 1) {
    const group = saveItem(data, null, { areaId: 'garden', name: `G${i}`, place: '', notes: '', gathers: true });
    for (let j = 0; j < 8; j += 1) saveItem(data, null, { areaId: 'garden', name: `I${i}-${j}`, place: '', notes: '', groupId: group });
    saveTask(data, null, { areaId: 'garden', itemId: group, name: 'T', notes: '', repeat: null, season: null, due: null, forId: person }, TODAY);
  }
  // Each item is asked for, but what was done is only gone through once for each task.
  let reads = 0;
  const watched = new Proxy(data, { get(target, key) { if (key === 'entries') reads += 1; return target[key]; } });
  const keeps = matcher(watched, { ...noFilter(), person }, TODAY);
  equal([present(data.items).filter(keeps.item).length, reads < 100], [144, true]);
});
