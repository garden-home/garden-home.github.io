// The tasks by place.
import { completeTask, deleteArea, saveArea, saveItem, saveTask } from '../app/js/model.js';
import { byItem, byPlace } from '../app/js/places.js';
import { plan } from '../app/js/planning.js';
import { createHome, journal } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-05-15';

await test('the tasks are put together by area, then by room or group', () => {
  const home = createHome();
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  const item = (name, areaId, more = {}) => saveItem(home, null, { areaId, name, notes: '', ...more });
  const garage = item('Garage', house, { holds: true });
  const pumps = item('Pumps', house, { gathers: true, insideId: garage });
  const roses = item('Roses', 'garden', { gathers: true });
  const add = (name, areaId, itemId = null, due = null) => saveTask(home, null, { areaId, itemId, name, notes: '', repeat: null, season: null, due }, TODAY);
  add('1 boiler', house);
  add('2 door', house, garage);
  add('3 pump', house, item('Pump', house, { groupId: pumps }));
  add('4 mow', 'garden');
  add('5 rose', 'garden', item('Red', 'garden', { groupId: roses }));
  add('6 late', house, garage, '2026-05-01');
  const shown = (lines) => byPlace(home, lines, ({ task }) => task).map(({ area, around, lines: here }) => [area.id === house ? 'House' : 'Garden', around?.name ?? null, here.map(({ task }) => task.name)]);
  const { now, late } = plan(home, TODAY);
  // The group is in the garage. A single task is enough for a room or a group to have its title.
  equal(shown(now), [['Garden', null, ['4 mow']], ['Garden', 'Roses', ['5 rose']], ['House', null, ['1 boiler']], ['House', 'Garage', ['2 door', '3 pump']]]);
  add('0 older', 'garden', null, '2026-05-05');
  const overdue = plan(home, TODAY).late;
  equal([false, true].map((pressing) => byPlace(home, overdue, ({ task }) => task, pressing).map(({ lines: [{ task }] }) => task.name)), [['0 older', '6 late'], ['6 late', '0 older']]);
  equal([shown(late), shown([])], [[['House', 'Garage', ['6 late']]], []]);
  add('7 feed', 'garden', roses);
  equal(shown(plan(home, TODAY).now).slice(0, 2), [['Garden', null, ['4 mow']], ['Garden', 'Roses', ['5 rose', '7 feed']]]);
});

await test('what was done in an area that was deleted since keeps its place, after the others', () => {
  const home = createHome();
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  for (const [areaId, name] of [[house, 'Sweep'], ['garden', 'Mow']]) {
    saveTask(home, null, { areaId, itemId: null, name, notes: '', repeat: null, season: null, due: null }, TODAY);
    completeTask(home, home.tasks.at(-1).id, TODAY);
  }
  deleteArea(home, house);
  equal(byPlace(home, journal(home), (entry) => entry).map(({ area, lines }) => [area.id === house ? area.name : area.id, lines.map(({ name }) => name)]), [['garden', ['Mow']], ['House', ['Sweep']]]);
});

await test('the lines of a place are by item, after what is about the place itself', () => {
  const home = createHome();
  const item = (name, more = {}) => saveItem(home, null, { areaId: 'garden', name, notes: '', ...more });
  const shed = item('Shed', { holds: true });
  const [mower, saw] = [item('Mower', { insideId: shed }), item('Saw', { insideId: shed })];
  const lines = [['1', mower], ['2', saw], ['3', shed], ['4', mower], ['5', null]].map(([name, itemId]) => ({ name, areaId: 'garden', itemId }));
  const shown = (around, pressing) => byItem(home, lines, (line) => line, around, pressing).map(({ item: one, lines: here }) => [one?.name ?? null, here.map(({ name }) => name).join('')]);
  const room = home.items.find(({ id }) => id === shed);
  equal(shown(room), [[null, '35'], ['Mower', '14'], ['Saw', '2']]);
  // Under the title of its area, a room is an item like any other. The most pressing line comes first, with the others of its item.
  equal(shown(null), [[null, '5'], ['Mower', '14'], ['Saw', '2'], ['Shed', '3']]);
  equal(shown(room, true), [['Mower', '14'], ['Saw', '2'], [null, '35']]);
});
