// The plan of the home.
import { addOpening, addShape, changeOpening, deleteLevel, deleteOpening, deleteShape, GROUND, itemsOn, levels, openingsOn, OUTSIDE, place, reshape, restore, saveLevel, saveShape, shapesOn, snapshot, spotOf, startPlan, wallAt } from '../app/js/drawing.js';
import { parseHome } from '../app/js/format.js';
import { rectangle } from '../app/js/geometry.js';
import { deleteItem, saveItem } from '../app/js/model.js';
import { saveProblem } from '../app/js/problems.js';
import { createHome } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const started = () => {
  const home = createHome();
  startPlan(home);
  return home;
};
const room = (home, x, y, width, height, name = '') => addShape(home, { levelId: GROUND, kind: 'room', name, points: rectangle(x, y, width, height) });
const door = (home, point, width = 0.9) => addOpening(home, { levelId: GROUND, kind: 'door', ...wallAt(home, GROUND, point, 0.5, width) });
const opening = (home, id) => { const { x, y, angle, width } = home.plan.openings.find((o) => o.id === id); return [x, y, angle, width]; };
const item = (home, name) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '' });

await test('two devices start the same plan, and starting again changes nothing', () => {
  const home = started();
  equal(home, started());
  room(home, 0, 0, 4, 3);
  startPlan(home);
  equal(home.plan.shapes.length, 1);
  equal([levels(createHome()), shapesOn(createHome(), GROUND)], [[], []]);
  throws(() => addShape(createHome(), { levelId: GROUND, kind: 'room', points: rectangle(0, 0, 1, 1) }), 'notFound');
});
await test('levels are added above or below, and sorted', () => {
  const home = started();
  saveLevel(home, null, { name: ' Étage ' });
  saveLevel(home, null, { name: 'Cave', below: true });
  const attic = saveLevel(home, null, { name: 'Grenier' });
  equal(levels(home).map(({ name, floor }) => [name, floor]), [['', null], ['Cave', -1], ['', 0], ['Étage', 1], ['Grenier', 2]]);
  saveLevel(home, attic, { name: 'Combles' });
  equal(levels(home).at(-1).name, 'Combles');
  throws(() => saveLevel(home, null, { name: ' ' }), 'nameRequired');
});
await test('without any floor left, the next one is the ground', () => {
  for (const below of [false, true]) {
    const home = started();
    deleteLevel(home, GROUND);
    saveLevel(home, null, { name: 'A', below });
    equal(levels(home).map(({ floor }) => floor), [null, 0]);
  }
});
await test('deleting a level takes its drawing and keeps its items', () => {
  const home = started();
  room(home, 0, 0, 4, 3);
  door(home, [2, 0]);
  const id = item(home, 'Chaudière');
  place(home, id, { levelId: GROUND, x: 1, y: 1 });
  deleteLevel(home, GROUND);
  equal([shapesOn(home, GROUND), openingsOn(home, GROUND), itemsOn(home, GROUND), home.items[0].deletedAt, 'spot' in home.items[0]], [[], [], [], undefined, false]);
  throws(() => deleteLevel(home, OUTSIDE), 'lastLevel');
});
await test('a shape is named, measured and stretched', () => {
  const home = started();
  const id = room(home, 1, 1, 4, 2);
  saveShape(home, id, { name: ' Salle  de bain ', kind: 'terrace', width: 6, height: 3 });
  const [{ name, kind, points }] = shapesOn(home, GROUND);
  equal([name, kind, points], ['Salle de bain', 'terrace', rectangle(1, 1, 6, 3)]);
  for (const size of [{ width: 0, height: 1 }, { width: 1, height: NaN }, { width: 1001, height: 1 }, { width: 1, height: 1001 }]) throws(() => saveShape(home, id, { name: '', kind: 'room', ...size }), 'sizeInvalid');
  throws(() => reshape(home, id, [[0, 0], [1, 1]]), 'shapeInvalid');
  throws(() => reshape(home, id, [[0, 0], [1, 1], [NaN, 2]]), 'shapeInvalid');
});
await test('two corners at the same place become one, and leave data that can be read again', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  reshape(home, id, [[4, 0], [4.0004, 0], [4, 3], [0, 3]]);
  equal(shapesOn(home, GROUND)[0].points, [[4, 0], [4, 3], [0, 3]]);
  throws(() => reshape(home, id, [[0, 3], [4, 3], [0, 3]]), 'shapeInvalid'); // first and last
  // A wall too short for a door is left out, and no door is saved without a width.
  reshape(home, id, [[4, 0], [4.05, 0], [4.05, 3], [0, 3]]);
  equal(wallAt(home, GROUND, [4.02, -0.1], 1, 0.9).width, 0.9);
  for (const width of [0, 0.05, NaN]) throws(() => addOpening(home, { levelId: GROUND, kind: 'door', x: 4, y: 0, angle: 0, width }), 'sizeInvalid');
  door(home, [4.02, -0.1]);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('a door is put on the nearest wall, within its corners', () => {
  const home = started();
  addShape(home, { levelId: GROUND, kind: 'lawn', points: rectangle(-5, -5, 30, 30) });
  room(home, 0, 0, 4, 3);
  equal(wallAt(home, GROUND, [2, 0.2], 0.5, 0.9), { x: 2, y: 0, angle: 0, width: 0.9 });
  equal(wallAt(home, GROUND, [3.9, 0], 0.5, 1), { x: 3.5, y: 0, angle: 0, width: 1 });
  equal(wallAt(home, GROUND, [4.1, 1], 0.5, 9), { x: 4, y: 1.5, angle: 90, width: 3 });
  equal([wallAt(home, GROUND, [2, 1.5], 0.5, 1), wallAt(home, OUTSIDE, [2, 0], 0.5, 1)], [null, null]);
});
await test('doors and windows follow their wall, and only this one', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  const [top, side] = [door(home, [1, 0]), door(home, [4, 1.5])];
  reshape(home, id, [[0, 0], [8, 0], [8, 3], [0, 3]]);
  equal([opening(home, top), opening(home, side)], [[2, 0, 0, 0.9], [8, 1.5, 90, 0.9]]);
  reshape(home, id, [[0, 0], [8, 0], [8, 3], [4, 4], [0, 3]]); // one more corner: nothing moves
  equal([opening(home, top), opening(home, side)], [[2, 0, 0, 0.9], [8, 1.5, 90, 0.9]]);
  const { updatedAt } = home.plan.openings[0];
  reshape(home, id, [[0, 0], [8, 0], [8, 3], [4, 5], [0, 3]]); // another wall
  equal([opening(home, top), home.plan.openings[0].updatedAt], [[2, 0, 0, 0.9], updatedAt]);
});
await test('a door on the wall of another room stays there', () => {
  const home = started();
  room(home, 4, 0, 4, 3);
  const shared = door(home, [4, 1.5]);
  const before = opening(home, shared);
  const id = room(home, 0, 0, 4, 3);
  saveShape(home, id, { name: '', kind: 'room', width: 3.5, height: 3 });
  const zone = addShape(home, { levelId: GROUND, kind: 'terrace', points: rectangle(0, 0, 4, 3) });
  reshape(home, zone, rectangle(1, 1, 4, 3));
  equal(opening(home, shared), before);
  // A zone does not hold a door when its room is deleted.
  const alone = room(home, 20, 0, 4, 3);
  addShape(home, { levelId: GROUND, kind: 'terrace', points: rectangle(20, -3, 4, 3) });
  const front = door(home, [22, 0]);
  deleteShape(home, alone);
  equal(openingsOn(home, GROUND).some((o) => o.id === front), false);
});
await test('a door follows its wall when a corner is added or removed', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  const [top, side] = [door(home, [1, 0]), door(home, [4, 1.5])];
  const untouched = opening(home, side);
  reshape(home, id, [[0, 0], [2, 0], [4, 0], [4, 3], [0, 3]]);
  equal(opening(home, top), [1, 0, 0, 0.9]);
  reshape(home, id, rectangle(0, 0, 4, 3));
  reshape(home, id, [[0, 0], [2, -2], [4, 0], [4, 3], [0, 3]]);
  equal(opening(home, top), [0.5, -0.5, -45, 0.9]);
  reshape(home, id, rectangle(0, 0, 4, 3));
  equal([opening(home, top), opening(home, side)], [[0.5, 0, 0, 0.9], untouched]);
});
await test('a door is never wider than its wall, nor beyond its corners', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  const top = door(home, [1, 0]);
  throws(() => changeOpening(home, top, { width: 4.1 }), 'widerThanWall');
  const other = started();
  room(other, 0, 0, 4, 3);
  const wide = door(other, [1, 0]);
  changeOpening(other, wide, { width: 4 });
  equal(opening(other, wide), [2, 0, 0, 4]);
  changeOpening(other, wide, { width: 1 });
  reshape(home, id, rectangle(0, 0, 0.6, 3));
  equal(home.plan.openings[0].width, 0.6);
});
await test('a deleted room takes its doors, except those of a shared wall', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  room(home, 4, 0, 4, 3);
  door(home, [2, 0]);
  const shared = door(home, [4, 1.5]);
  deleteShape(home, id);
  equal([shapesOn(home, GROUND).length, openingsOn(home, GROUND).map((o) => o.id)], [1, [shared]]);
  changeOpening(home, shared, { width: 1.2 });
  equal(opening(home, shared)[3], 1.2);
  for (const width of [0, 21, NaN]) throws(() => changeOpening(home, shared, { width }), 'sizeInvalid');
  deleteOpening(home, shared);
  equal(openingsOn(home, GROUND), []);
});
await test('an item is placed, moved and taken off, and keeps its place when it is edited', () => {
  const home = started();
  const id = item(home, 'Haie');
  place(home, id, { levelId: OUTSIDE, x: 1.23456, y: 2 });
  saveItem(home, id, { areaId: 'garden', name: 'Haie nord', place: '', notes: '' });
  equal([home.items[0].spot, itemsOn(home, OUTSIDE).length, itemsOn(home, GROUND).length], [{ levelId: OUTSIDE, x: 1.235, y: 2 }, 1, 0]);
  place(home, id, null);
  equal([spotOf(home, home.items[0]), 'spot' in home.items[0]], [null, false]);
  throws(() => place(home, id, { levelId: 'gone', x: 0, y: 0 }), 'notFound');
  // Its level was deleted on another device meanwhile.
  home.items[0].spot = { levelId: 'gone', x: 0, y: 0 };
  equal(spotOf(home, home.items[0]), null);
  place(home, id, { levelId: OUTSIDE, x: 0, y: 0 });
  deleteItem(home, id);
  equal(itemsOn(home, OUTSIDE), []);
});
await test('adding an item or a problem leaves the plan as it was', () => {
  const home = started();
  const before = snapshot(home);
  const id = item(home, 'Haie');
  const problem = saveProblem(home, null, { areaId: 'garden', itemId: null, name: 'Fuite', notes: '', action: 'watch', priority: 'low', since: '2026-12-01' }, '2026-12-02');
  equal(snapshot(home), before);
  for (const other of [id, problem]) place(home, other, { levelId: GROUND, x: 1, y: 1 });
  equal(snapshot(home) === before, false);
  restore(home, before);
  equal([snapshot(home) === before, home.items[0].deletedAt, home.problems[0].deletedAt], [true, undefined, undefined]);
});
await test('undoing brings the plan back, as a new change', () => {
  const home = started();
  const kept = room(home, 0, 0, 4, 3, 'Salon');
  const gone = room(home, 4, 0, 4, 3);
  door(home, [2, 0]);
  const id = item(home, 'Haie');
  const before = snapshot(home);
  const dates = home.plan.shapes.map((s) => s.updatedAt);
  reshape(home, gone, rectangle(5, 0, 4, 3));
  deleteShape(home, gone);
  const added = room(home, 9, 9, 1, 1);
  place(home, id, { levelId: GROUND, x: 1, y: 1 });
  const after = snapshot(home);
  restore(home, before);
  equal(snapshot(home), before);
  const byId = Object.fromEntries(home.plan.shapes.map((s) => [s.id, s]));
  equal([byId[kept].updatedAt === dates[0], byId[gone].updatedAt > dates[1], 'deletedAt' in byId[gone], Boolean(byId[added].deletedAt)], [true, true, false, true]);
  restore(home, after);
  equal(snapshot(home), after);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
