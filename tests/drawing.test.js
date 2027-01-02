// The plan of the home.
import { addOpening, addRoof, addShape, besideOf, bulkOf, changeOpening, continuing, cornersOf, deletedLevels, deleteLevel, deleteOpening, deleteShape, endsOf, familyOf, fenceAt, freeShapes, freeSpan, freeSpot, gapOf, garageDoorOf, gateAt, GROUND, insidesOn, isToPlace, itemsOn, joinFences, lengthened, lengthOf, levels, lineOf, linkRoom, linkShapes, mount, mountOf, moveLevel, moveShape, openingsOn, OUTSIDE, partOf, partsOn, pinched, pinOf, pipeAt, pivotOf, place, placedOf, problemsOn, reshape, restore, roofAt, roofsOn, roomAt, runsOf, savedStyle, saveLevel, saveRoof, saveShape, saveSide, saveSpan, scaledTo, shapeOf as drawnAs, shapesOn, snapshot, spanned, spotOf, startPlan, styleOf, STYLES, stylesOf, together, traced, turnShape, unlinkShape, wallAt, wallOf } from '../app/js/drawing.js';
import { parseHome } from '../app/js/format.js';
import { bounds, measured, rectangle } from '../app/js/geometry.js';
import { deleteItem, saveItem } from '../app/js/model.js';
import { saveProblem } from '../app/js/problems.js';
import { createHome, openProblems } from '../app/js/records.js';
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
  equal([deletedLevels(createHome()), deletedLevels(home)], [[], []]);
  deleteLevel(home, GROUND);
  equal(deletedLevels(home).map((level) => level.id), [GROUND]);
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

const shapeOf = (home, id) => home.plan.shapes.find((s) => s.id === id);
const corner = (home, id) => { const { left, top } = bounds(shapeOf(home, id).points); return [left, top]; };
const linkedTo = (home, id) => together(home, shapeOf(home, id)).map(({ name }) => name).sort();

await test('a room is turned around its middle, with its door', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 2);
  const own = door(home, [2, 0]);
  turnShape(home, id, 90);
  equal([shapeOf(home, id).points, opening(home, own)], [[[3, -1], [3, 3], [1, 3], [1, -1]], [3, 1, 90, 0.9]]);
  for (let i = 0; i < 3; i++) turnShape(home, id, 90);
  equal([shapeOf(home, id).points, opening(home, own)], [rectangle(0, 0, 4, 2), [2, 0, 0, 0.9]]);
  const { updatedAt } = shapeOf(home, id);
  turnShape(home, id, 0);
  equal(shapeOf(home, id).updatedAt, updatedAt);
  // Turned then back, by any angle: to the millimeter.
  turnShape(home, id, 33);
  turnShape(home, id, -33);
  equal(shapeOf(home, id).points.flat().every((value, i) => Math.abs(value - rectangle(0, 0, 4, 2).flat()[i]) < 0.0025), true);
});
await test('a turned room keeps its size, and is still a rectangle once it is given another one', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 2);
  saveShape(home, id, { name: 'A', kind: 'room', width: 4, height: 2, turn: 30 });
  const { points } = shapeOf(home, id);
  saveShape(home, id, { name: 'B', kind: 'room', width: 4, height: 2 });
  equal([shapeOf(home, id).name, shapeOf(home, id).points], ['B', points]);
  saveShape(home, id, { name: 'B', kind: 'room', width: 6, height: 3 });
  const { width, height, turn } = measured(shapeOf(home, id).points);
  equal([width, height, turn].map((value) => Math.round(value * 100) / 100), [6, 3, 30]);
  const [a, b, c, d] = shapeOf(home, id).points;
  equal(Math.abs(Math.hypot(c[0] - a[0], c[1] - a[1]) - Math.hypot(d[0] - b[0], d[1] - b[1])) < 0.005, true); // equal diagonals
  const before = JSON.stringify(home);
  for (const wrong of [NaN, Infinity, 361, -361, 1e308]) throws(() => saveShape(home, id, { name: '', kind: 'room', width: 6, height: 3, turn: wrong }), 'angleInvalid');
  equal(JSON.stringify(home), before);
  for (const whole of [360, -360]) saveShape(home, id, { name: '', kind: 'room', width: 6, height: 3, turn: whole });
});
await test('linked shapes move and turn together, until they are separated', () => {
  const home = started();
  const add = (name, x) => addShape(home, { levelId: GROUND, kind: 'terrace', name, points: rectangle(x, 0, 2, 2) });
  const [pool, terrace, lawn] = [add('Pool', 0), add('Terrace', 2), add('Lawn', 10)];
  linkShapes(home, pool, terrace);
  moveShape(home, terrace, 1, 3);
  equal([pool, terrace, lawn].map((id) => corner(home, id)), [[1, 3], [3, 3], [10, 0]]);
  equal(pivotOf(home, shapeOf(home, pool)), [3, 4]);
  turnShape(home, pool, 90);
  equal([pool, terrace].map((id) => corner(home, id)), [[2, 2], [2, 4]]);
  reshape(home, pool, rectangle(2, 1, 2, 3)); // the size of one is its own
  equal(corner(home, terrace), [2, 4]);
  equal(parseHome(JSON.stringify(home)).plan.shapes.length, 3);

  // A third one joins them, then each one leaves.
  linkShapes(home, lawn, pool);
  equal(linkedTo(home, terrace), ['Lawn', 'Pool', 'Terrace']);
  unlinkShape(home, pool);
  equal([linkedTo(home, pool), linkedTo(home, lawn)], [['Pool'], ['Lawn', 'Terrace']]);
  unlinkShape(home, lawn);
  equal(home.plan.shapes.some((shape) => 'group' in shape), false);
  moveShape(home, pool, 1, 0);
  equal([corner(home, pool), corner(home, terrace)], [[3, 1], [2, 4]]);
});
await test('linked rooms keep the door between them, and leave the one of another room', () => {
  const home = started();
  const [a, b] = [room(home, 0, 0, 4, 3), room(home, 4, 0, 4, 3)];
  room(home, 8, 0, 4, 3);
  const [between, other] = [door(home, [4, 1.5]), door(home, [8, 1.5])];
  linkShapes(home, a, b);
  moveShape(home, a, 0, 0.5);
  equal([opening(home, between).slice(0, 2), opening(home, other).slice(0, 2)], [[4, 2], [8, 1.5]]);
});
await test('a deleted shape leaves the others, and shapes of two levels are not linked', () => {
  const home = started();
  const [a, b] = [room(home, 0, 0, 4, 3, 'A'), room(home, 4, 0, 4, 3, 'B')];
  const lawn = addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 4, 3) });
  throws(() => linkShapes(home, a, lawn), 'notFound');
  linkShapes(home, a, b);
  deleteShape(home, a);
  equal(linkedTo(home, b), ['B']);
  moveShape(home, b, 1, 0);
  equal(corner(home, a), [0, 0]);
});
await test('linking and separating are undone', () => {
  const home = started();
  const [a, b] = [room(home, 0, 0, 4, 3, 'A'), room(home, 4, 0, 4, 3, 'B')];
  const apart = snapshot(home);
  linkShapes(home, a, b);
  const joined = snapshot(home);
  restore(home, apart);
  equal([linkedTo(home, a), snapshot(home)], [['A'], apart]);
  restore(home, joined);
  equal([linkedTo(home, a), snapshot(home)], [['A', 'B'], joined]);
});
await test('a side is given an exact length and angle, and its door follows', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  const own = door(home, [4, 1.5]);
  saveSide(home, id, 0, { length: 5.25 });
  equal([shapeOf(home, id).points, opening(home, own)], [rectangle(0, 0, 5.25, 3), [5.25, 1.5, 90, 0.9]]);
  saveSide(home, id, 0, { corner: 90, length: 4 });
  equal(shapeOf(home, id).points, rectangle(0, 0, 4, 3));
  saveSide(home, id, 3, { corner: 45, length: 2 });
  equal(shapeOf(home, id).points.slice(1), [[4, 1], [4, 3], [0, 3]]);
  for (const length of [0, -1, NaN, 1001]) throws(() => saveSide(home, id, 0, { length }), 'sizeInvalid');
  for (const wrong of [0, 360, NaN, -90]) throws(() => saveSide(home, id, 0, { corner: wrong }), 'angleInvalid');
  throws(() => saveSide(home, id, 4, { length: 2 }), 'notFound');
});
await test('a picture takes its size from two points, and the first one stays in place', () => {
  const picture = { x: 10, y: 5, angle: 0, scale: 0.1, width: 200, height: 100 };
  equal(cornersOf(picture), [[0, 0], [20, 0], [20, 10], [0, 10]]);
  const next = { ...picture, ...scaledTo(picture, [2, 2], [6, 5], 10) }; // 5 m before
  equal(cornersOf(next), [[-2, -2], [38, -2], [38, 18], [-2, 18]]);
  equal(cornersOf({ ...picture, angle: 90 }).map((point) => point.map(Math.round)), [[15, -5], [15, 15], [5, 15], [5, -5]]);
  for (const meters of [0, -1, NaN, 10001]) throws(() => scaledTo(picture, [2, 2], [6, 5], meters), 'sizeInvalid');
  throws(() => scaledTo(picture, [2, 2], [2, 2], 5), 'sizeInvalid');
});
await test('two fingers move, turn and zoom a picture, with the marks on it', () => {
  const picture = { x: 10, y: 5, angle: 350, scale: 0.1, width: 200, height: 100 };
  const close = (found, wanted) => equal(JSON.stringify(found, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 || 0 : v)), JSON.stringify(wanted));
  const placed = ({ x, y, angle, scale }) => ({ x, y, angle, scale });
  // Together: only moved. A little askew: the same.
  close(pinched(picture, [[1, 1]], [[0, 0], [10, 0]], [[2, 3], [12, 3]]), { place: { ...placed(picture), x: 12, y: 8 }, marks: [[3, 4]] });
  close(pinched(picture, [], [[0, 0], [10, 0]], [[0, -0.2], [10.2, 0.2]]).place, { ...placed(picture), x: 10.1 });
  // A quarter turn, less the 3 degrees that are ignored, around the middle of the fingers.
  const turned = pinched(picture, [[5, 0]], [[0, 0], [10, 0]], [[5, -5], [5, 5]]);
  close([turned.place.angle, turned.place.scale, turned.marks], [77, 0.1, [[5, 0]]]);
  close(pinched(picture, [], [[0, 0], [-10, 0.1]], [[0, 0], [-10, -0.1]]).place.angle, 350); // across the half turn
  // Twice as far apart, less the 4%.
  const larger = pinched(picture, [[6, 0]], [[0, 0], [10, 0]], [[-5, 0], [15, 0]]);
  close([larger.place.angle, larger.place.scale, larger.marks], [350, 0.192, [[6.922, 0]]]);
  // An imported plan is not as wide. One that already was keeps its size, instead of jumping.
  const apart = [[-1e6, 0], [1e6, 0]];
  equal([1, 10].map((scale) => Math.round(pinched({ ...picture, scale }, [], [[0, 0], [10, 0]], apart, 1000).place.scale * picture.width)), [1000, 2000]);
  // Never lost: neither too small nor too large, even with both fingers on the same point.
  equal([[[5, 0], [5, 0]], [[-1e9, 0], [1e9, 0]]].map((to) => Math.round(pinched(picture, [], [[0, 0], [10, 0]], to).place.scale * picture.width)), [1, 10000]);
  equal(Number.isFinite(pinched(picture, [], [[0, 0], [0, 0]], [[0, 0], [1, 0]]).place.scale), true);
});
await test('a wall is touched beside its doors and windows', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  const shape = home.plan.shapes.find((one) => one.id === id);
  equal(freeSpot(home, shape, 0), [2, 0]);
  door(home, [2, 0], 1);
  equal([freeSpot(home, shape, 0), freeSpot(home, shape, 1)], [[0.75, 0], [4, 1.5]]); // both parts are as long: the first one
  door(home, [0.5, 0], 1);
  equal(freeSpot(home, shape, 0), [3.25, 0]);
  door(home, [2, 0], 4);
  equal(freeSpot(home, shape, 0), [2, 0]); // no free part
});

// The garage, which is a room of the plan.
const garage = () => {
  const home = started();
  const shape = room(home, 0, 0, 4, 3, 'Garage');
  const id = saveItem(home, null, { areaId: 'garden', name: 'Garage', place: '', notes: '', holds: true });
  linkRoom(home, id, shape);
  return { home, shape, id, it: () => home.items[0] };
};
await test('an item is a room of the plan, and follows it', () => {
  const { home, shape, id, it } = garage();
  equal([spotOf(home, it()), 'spot' in it(), roomAt(home, shape).id, itemsOn(home, GROUND).map(({ spot }) => spot.x)], [{ levelId: GROUND, x: 2, y: 1.5 }, false, id, [2]]);
  moveShape(home, shape, 10, 0);
  equal(spotOf(home, it()).x, 12);
  // Its place can be chosen in the room, never out of it.
  place(home, id, { levelId: GROUND, x: 11, y: 1 });
  equal([spotOf(home, it()).x, it().shapeId], [11, shape]);
  moveShape(home, shape, 10, 0);
  equal(spotOf(home, it()).x, 21);
  const { updatedAt } = it();
  linkRoom(home, id, shape);
  equal(it().updatedAt, updatedAt);
});
await test('a room of the plan is only one item, and only one that is a room', () => {
  const { home, shape, id } = garage();
  const other = room(home, 5, 0, 4, 3);
  addShape(home, { levelId: GROUND, kind: 'lawn', name: '', points: rectangle(0, 9, 2, 2) });
  const ids = (one) => freeShapes(home, one).map((free) => free.id);
  equal([ids(null), ids(id)], [[other], [shape, other]]);
  const mower = item(home, 'Mower');
  throws(() => linkRoom(home, mower, other), 'notFound');
  throws(() => linkRoom(home, id, 'gone'), 'notFound');
});
await test('a room without its drawing stays, and finds it again when it comes back', () => {
  const { home, shape, id, it } = garage();
  const before = snapshot(home);
  deleteShape(home, shape);
  equal([drawnAs(home, it()), spotOf(home, it()), itemsOn(home, GROUND)], [undefined, null, []]);
  restore(home, before);
  equal([roomAt(home, shape).id, snapshot(home) === before], [id, true]);
  place(home, id, null);
  equal(['shapeId' in it(), spotOf(home, it())], [false, null]);
  restore(home, before);
  equal([it().shapeId, snapshot(home) === before], [shape, true]);
  saveItem(home, id, { areaId: 'garden', name: 'Garage', place: '', notes: '', holds: false });
  equal('shapeId' in it(), false);
  restore(home, before); // not a room any more
  equal('shapeId' in it(), false);
});
await test('undoing takes off the link made since', () => {
  const { home, shape, id, it } = garage();
  linkRoom(home, id, null);
  const before = snapshot(home);
  linkRoom(home, id, shape);
  restore(home, before);
  equal([it().shapeId, snapshot(home) === before], [undefined, true]);
});
await test('the place chosen in a room of the plan moves and turns with it', () => {
  const { home, shape, id, it } = garage();
  const pool = room(home, 10, 0, 2, 2);
  linkShapes(home, shape, pool);
  place(home, id, { levelId: GROUND, x: 1, y: 1 });
  moveShape(home, shape, 0.5, 0);
  equal(spotOf(home, it()), { levelId: GROUND, x: 1.5, y: 1 });
  moveShape(home, pool, 20, 1); // those linked to it too
  equal(spotOf(home, it()), { levelId: GROUND, x: 21.5, y: 2 });
  unlinkShape(home, shape);
  turnShape(home, shape, 180);
  equal(spotOf(home, it()), { levelId: GROUND, x: 23.5, y: 3 });
  // A wall that goes past it: the middle, and the former place does not come back.
  reshape(home, shape, rectangle(20.5, 1, 1, 3));
  equal(['spot' in it(), spotOf(home, it()).x], [false, 21]);
});
await test('a place out of its room is refused', () => {
  const { home, shape, id, it } = garage();
  place(home, id, { levelId: GROUND, x: 1, y: 1 });
  const before = JSON.stringify(it());
  place(home, id, { levelId: GROUND, x: 10, y: 10 });
  place(home, id, { levelId: OUTSIDE, x: 1, y: 1 });
  equal(JSON.stringify(it()), before);
  // Undoing a link gives back the place it had, wherever it was.
  linkRoom(home, id, null);
  place(home, id, { levelId: GROUND, x: 10, y: 10 });
  const apart = snapshot(home);
  linkRoom(home, id, shape);
  restore(home, apart);
  equal([snapshot(home) === apart, spotOf(home, it()).x], [true, 10]);
});

const LEAK = { areaId: 'garden', itemId: null, name: 'Leak', notes: '', action: 'repair', priority: 'normal', since: '2026-12-01' };
await test('a problem is about a door, a window or a wall, and is shown there', () => {
  const home = started();
  const kitchen = room(home, 0, 0, 4, 3, 'Kitchen');
  room(home, 4, 0, 4, 3, 'Hall');
  const between = door(home, [4, 1.5]);
  const [a, b] = [{ id: between }, { id: kitchen, side: 0, at: 0.25 }].map((part) => saveProblem(home, null, { ...LEAK, part }, '2026-12-02'));
  const told = (part) => { const { kind, spot, rooms } = partOf(home, part); return [kind, spot.x, spot.y, rooms.map(({ name }) => name)]; };
  equal([told({ id: between }), told(home.problems[1].part)], [['door', 4, 1.5, ['Kitchen', 'Hall']], ['wall', 1, 0, ['Kitchen']]]);
  equal([a, b].map((id) => pinOf(home, home.problems.find((one) => one.id === id)).id), [`part:${between}`, `part:${kitchen}/0`]);
  equal(problemsOn(home, GROUND), []); // the part shows them
  moveShape(home, kitchen, 0, 10);
  equal(told(home.problems[1].part), ['wall', 1, 10, ['Kitchen']]);
  // Without the drawing, the problem stays.
  deleteOpening(home, between);
  equal([partOf(home, { id: between }), pinOf(home, home.problems[0]), openProblems(home).length, partOf(home, undefined)], [null, null, 2, null]);
  equal([partOf(home, { id: kitchen, side: 9, at: 0 }), partOf(home, { id: kitchen })], [null, null]);
});
await test('a level is put over the one below, with all that is on it', () => {
  const home = started();
  room(home, 1, 1, 6, 4, 'Kitchen');
  saveLevel(home, null, { name: 'Upstairs', below: false });
  const up = home.plan.levels.find(({ name }) => name === 'Upstairs').id;
  equal([besideOf(home, up).id, besideOf(home, GROUND), besideOf(home, OUTSIDE)], [GROUND, null, null]);
  const id = addShape(home, { levelId: up, kind: 'room', points: rectangle(21, 11, 6, 4) });
  addOpening(home, { levelId: up, kind: 'window', x: 24, y: 11, angle: 0, width: 1 });
  const lamp = item(home, 'Lamp');
  place(home, lamp, { levelId: up, x: 22, y: 12 });
  const other = item(home, 'Boiler');
  place(home, other, { levelId: GROUND, x: 2, y: 2 });
  const before = snapshot(home);
  equal(gapOf(home, up), [-20, -10]);
  moveLevel(home, up, gapOf(home, up));
  const at = () => { const { x, y, angle } = home.plan.openings[0]; const [a, b] = [lamp, other].map((one) => home.items.find((record) => record.id === one).spot); return [corner(home, id), [x, y, angle], [a.x, a.y], [b.x, b.y]]; };
  equal([at(), gapOf(home, up)], [[[1, 1], [4, 1, 0], [2, 2], [2, 2]], [0, 0]]);
  // A quarter turn, around the middle.
  moveLevel(home, up, [0, 0], 90);
  equal(at(), [[2, 0], [6, 3, 90], [5, 1], [2, 2]]);
  restore(home, before);
  equal(snapshot(home), before);
  // A smaller one goes from corner to corner, and comes back to the first one.
  reshape(home, id, rectangle(20, 20, 2, 1));
  const corners = [1, 2, 3, 4, 5].map(() => { moveLevel(home, up, gapOf(home, up)); return corner(home, id); });
  equal(corners, [[1, 1], [5, 1], [5, 4], [1, 4], [1, 1]]);
  // Without anything drawn, there is nothing to move.
  saveLevel(home, null, { name: 'Attic', below: false });
  const attic = home.plan.levels.find(({ name }) => name === 'Attic').id;
  moveLevel(home, attic, [1, 1]);
  equal([gapOf(home, attic), besideOf(home, attic).id === up], [[0, 0], true]);
});
await test('undoing puts what is about a wall back on its own one, even if another is closer', () => {
  const home = started();
  const id = room(home, 0, 0, 6, 2);
  const report = (part) => saveProblem(home, null, { ...LEAK, part }, '2026-12-02');
  report({ id, side: 1, at: 0.1 });
  report({ id, side: 1, at: 0.1 });
  const parts = () => home.problems.map(({ part }) => part);
  const [plan, before] = [snapshot(home), partsOn(home)];
  reshape(home, id, [[0, 0], [6, 2], [0, 2]]); // without its top right corner
  const [without, after] = [snapshot(home), partsOn(home)];
  equal(parts().map(({ side }) => side), [0, 0]);
  delete home.problems[1].part; // taken off the wall meanwhile: undoing does not put it back
  report({ id, side: 1, at: 0.5 }); // reported meanwhile: on the closest wall
  restore(home, plan, before);
  equal(parts(), [{ id, side: 1, at: 0.1 }, undefined, { id, side: 2, at: 0.5 }]);
  restore(home, without, after);
  equal(parts()[0], after[home.problems[0].id]);
});
await test('what is about a wall stays on it when corners are added, removed or undone', () => {
  const home = started();
  const id = room(home, 0, 0, 4, 3);
  equal(wallOf(home.plan.shapes[0], [3.5, 1]), { part: { id, side: 1, at: 0.333 }, away: 0.5 });
  saveProblem(home, null, { ...LEAK, part: { id, side: 2, at: 0.25 } }, '2026-12-02'); // at 3 m, at the bottom
  const [{ part }] = home.problems;
  const before = snapshot(home);
  reshape(home, id, [[0, 0], [2, 0], [4, 0], [4, 3], [0, 3]]);
  const here = () => { const { spot } = partOf(home, home.problems[0].part); return [home.problems[0].part.side, spot.x, spot.y]; };
  equal(here(), [3, 3, 3]);
  restore(home, before);
  equal([here(), home.problems[0].part], [[2, 3, 3], part]);
  const { updatedAt } = home.problems[0];
  reshape(home, id, rectangle(0, 0, 8, 3)); // the same walls, longer
  equal([here(), home.problems[0].updatedAt === updatedAt], [[2, 6, 3], true]);
});
await test('an item on a wall, a door or a window is beside it, in its room, and follows it', () => {
  const home = started();
  const [living, kitchen] = [room(home, 0, 0, 4, 3), room(home, 4, 0, 4, 3)];
  const frame = addOpening(home, { levelId: GROUND, kind: 'window', ...wallAt(home, GROUND, [2, 0], 0.5, 1) });
  const [socket, shutter, other] = [item(home, 'Socket'), item(home, 'Shutter'), item(home, 'Other')];
  mount(home, socket, { id: living, side: 1, at: 0.5 }); // the wall between the two rooms
  mount(home, other, { id: kitchen, side: 3, at: 0.5 });
  mount(home, shutter, { id: frame });
  const at = (id) => { const spot = spotOf(home, home.items.find((one) => one.id === id)); return spot && [spot.x, spot.y]; };
  equal([at(socket), at(other), at(shutter)], [[3.7, 1.5], [4.3, 1.5], [2, 0.3]]);
  equal(itemsOn(home, GROUND).length, 3);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  moveShape(home, living, 10, 0);
  equal([at(socket), at(shutter)], [[13.7, 1.5], [12, 0.3]]);
  // A corner more: it stays on its wall. Without the window, the item stays and has no place any more.
  reshape(home, living, [[10, 0], [12, 0], [14, 0], [14, 3], [10, 3]]);
  equal(at(socket), [13.7, 1.5]);
  deleteOpening(home, frame);
  equal([at(shutter), mountOf(home, home.items[1]), home.items[1].name], [null, null, 'Shutter']);
  throws(() => mount(home, shutter, { id: frame }), 'notFound');
  mount(home, socket, null);
  equal([at(socket), 'part' in home.items[0]], [null, false]);
});
await test('an item that is moved goes along the walls of its room, or leaves them', () => {
  const home = started();
  const living = room(home, 0, 0, 4, 3);
  const id = item(home, 'Radiator');
  const [record] = home.items;
  mount(home, id, { id: living, side: 0, at: 0.5 });
  const plan = snapshot(home);
  const move = (x, y) => { place(home, id, { levelId: GROUND, x, y }); return [record.part ?? null, record.spot ?? null]; };
  equal(move(1, 0.4), [{ id: living, side: 0, at: 0.25 }, null]);
  equal(move(3.8, 1.5), [{ id: living, side: 1, at: 0.5 }, null]);
  equal(move(2, 1.5), [null, { levelId: GROUND, x: 2, y: 1.5 }]);
  equal(move(2, 0.1), [null, { levelId: GROUND, x: 2, y: 0.1 }]); // a wall is only chosen on purpose
  restore(home, plan);
  equal([record.part, 'spot' in record], [{ id: living, side: 0, at: 0.5 }, false]);
  // A version that does not know the walls gives it a place: it is the one that counts.
  record.spot = { levelId: GROUND, x: 1, y: 1 };
  equal([mountOf(home, record), spotOf(home, record).x], [null, 1]);
  place(home, id, null);
  equal(['part' in record, 'spot' in record], [false, false]);
});
await test('an item on a wall is in the room that the plan has there, unless it is in another one', () => {
  const home = started();
  const garden = { areaId: 'garden', place: '', notes: '' };
  const shape = room(home, 0, 0, 4, 3);
  const hall = saveItem(home, null, { ...garden, name: 'Hall', holds: true });
  const shed = saveItem(home, null, { ...garden, name: 'Shed', holds: true });
  linkRoom(home, hall, shape);
  const [socket, tool] = [item(home, 'Socket'), saveItem(home, null, { ...garden, name: 'Tool', insideId: shed })];
  for (const id of [socket, tool]) mount(home, id, { id: shape, side: 0, at: 0.5 });
  equal(home.items.slice(2).map(({ insideId, heldIn }) => [insideId, heldIn]), [[hall, 'garden'], [shed, 'garden']]);
  throws(() => mount(home, shed, { id: shape, side: 0, at: 0.5 }), 'notFound');
});
await test('with small steps, an item leaves its wall or its window by going away from it', () => {
  const home = started();
  const living = room(home, 0, 0, 4, 3);
  const frame = addOpening(home, { levelId: GROUND, kind: 'window', ...wallAt(home, GROUND, [2, 0], 0.5, 1) });
  const [heater, shutter] = [item(home, 'Heater'), item(home, 'Shutter')];
  mount(home, heater, { id: living, side: 0, at: 0.5 });
  mount(home, shutter, { id: frame });
  const step = (id, right, down) => { const { x, y } = spotOf(home, home.items.find((one) => one.id === id)); place(home, id, { levelId: GROUND, x: x + right, y: y + down }, 0.35); };
  step(heater, 0.1, 0);
  equal(home.items[0].part, { id: living, side: 0, at: 0.525 });
  step(heater, 0, 0.1);
  equal([home.items[0].part, home.items[0].spot], [undefined, { levelId: GROUND, x: 2.1, y: 0.4 }]);
  step(shutter, 0.1, 0);
  equal([home.items[1].part, home.items[1].spot.x], [undefined, 2.1]);
});
await test('undoing takes an item out of the room that its wall gave, and not out of the one that was chosen', () => {
  const home = started();
  const shape = room(home, 0, 0, 4, 3);
  const [hall, shed] = ['Hall', 'Shed'].map((name) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', holds: true }));
  linkRoom(home, hall, shape);
  const id = item(home, 'Radiator');
  const [, , radiator] = home.items;
  const step = () => [snapshot(home), partsOn(home), insidesOn(home)];
  const part = { id: shape, side: 0, at: 0.5 };
  const before = step();
  mount(home, id, part);
  const after = step();
  equal(radiator.insideId, hall);
  restore(home, ...before);
  equal(['part' in radiator, 'insideId' in radiator, 'heldIn' in radiator], [false, false, false]);
  restore(home, ...after);
  equal([radiator.part, radiator.insideId], [part, hall]);
  radiator.insideId = shed; // chosen meanwhile
  restore(home, ...before);
  equal(['part' in radiator, radiator.insideId], [false, shed]);
  // The form of a new item tells its room, or that it has none.
  mount(home, item(home, 'Socket'), part, false);
  equal('insideId' in home.items[3], false);
});
await test('each change of an item on a wall is one that the other devices receive', () => {
  const home = started();
  const living = room(home, 0, 0, 4, 3);
  const id = item(home, 'Radiator');
  const [record] = home.items;
  const dates = [record.updatedAt];
  const steps = [() => mount(home, id, { id: living, side: 0, at: 0.5 }), () => place(home, id, { levelId: GROUND, x: 1, y: 0.3 }), () => place(home, id, { levelId: GROUND, x: 2, y: 1.5 }), () => mount(home, id, { id: living, side: 0, at: 0.5 }), () => mount(home, id, null)];
  for (const step of steps) { step(); dates.push(record.updatedAt); }
  equal([new Set(dates).size, [...dates].sort()], [6, dates]);
});
await test('an item leaves its wall for another level, and a window without a room is its place', () => {
  const home = started();
  const living = room(home, 0, 0, 4, 3);
  const up = saveLevel(home, null, { name: 'Up' });
  const [heater, screen] = [item(home, 'Heater'), item(home, 'Screen')];
  // In a corner: the wall is the one that was chosen, not the closest one.
  mount(home, heater, { id: living, side: 1, at: 0.05 });
  equal(spotOf(home, home.items[0]), { levelId: GROUND, x: 3.7, y: 0.15 });
  place(home, heater, { levelId: up, x: 3.7, y: 0.15 });
  equal([home.items[0].part, home.items[0].spot], [undefined, { levelId: up, x: 3.7, y: 0.15 }]);
  const alone = addOpening(home, { levelId: GROUND, kind: 'window', x: 9, y: 9, angle: 0, width: 1 });
  mount(home, screen, { id: alone });
  equal(spotOf(home, home.items[1]), { levelId: GROUND, x: 9, y: 9 });
});
await test('a level is only put over one that has rooms, and an empty one does not move', () => {
  const home = started();
  const cellar = saveLevel(home, null, { name: 'Cellar', below: true });
  const up = saveLevel(home, null, { name: 'Up' });
  equal([besideOf(home, GROUND), besideOf(home, OUTSIDE)], [null, null]);
  addShape(home, { levelId: up, kind: 'room', points: rectangle(0, 0, 2, 2) });
  equal([besideOf(home, cellar).id, besideOf(home, GROUND).id, besideOf(home, up)], [up, up, null]);
  const id = item(home, 'Lamp');
  place(home, id, { levelId: GROUND, x: 1, y: 1 });
  moveLevel(home, GROUND, [1, 1]);
  equal(home.items[0].spot.x, 1);
});
await test('a group is on the plan with its items, and those that are not are still to place', () => {
  const home = started();
  const add = (name, more) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', ...more });
  const group = add('Roses', { gathers: true });
  const [red, white] = [add('Red', { groupId: group }), add('White', { groupId: group })];
  const left = () => home.items.filter((one) => isToPlace(home, one)).map(({ name }) => name);
  equal(left(), ['Roses', 'Red', 'White']);
  place(home, red, { levelId: GROUND, x: 1, y: 1 });
  equal([left(), placedOf(home, home.items[0]).map(({ name }) => name)], [['White'], ['Red']]);
  place(home, white, { levelId: GROUND, x: 2, y: 1 });
  equal(left(), []);
  for (const id of [red, white]) place(home, id, null);
  place(home, group, { levelId: GROUND, x: 1, y: 1 }); // the group alone: each item can still have its own place
  equal(left(), ['Red', 'White']);
});
await test('a precise door is still a door for a version that does not know it, and an unknown one is shown as its kind', () => {
  const home = started();
  room(home, 0, 0, 4, 3);
  const add = (style, at) => addOpening(home, { levelId: GROUND, ...savedStyle(style), ...wallAt(home, GROUND, at, 0.5, STYLES[style].width) });
  const [front, plain] = [add('frontDoor', [2, 0]), add('window', [2, 3])];
  const saved = (id) => { const { kind, style } = home.plan.openings.find((one) => one.id === id); return [kind, style]; };
  equal([saved(front), saved(plain)], [['door', 'frontDoor'], ['window', undefined]]);
  // Drawn as a window, and told to be a patio door since: then a window again.
  changeOpening(home, plain, savedStyle('patioDoor'));
  equal([saved(plain), partOf(home, { id: plain }).kind, partOf(home, { id: plain }).style], [['door', 'patioDoor'], 'door', 'patioDoor']);
  changeOpening(home, plain, { width: 1 });
  equal(saved(plain), ['door', 'patioDoor']);
  changeOpening(home, plain, savedStyle('window'));
  equal(saved(plain), ['window', undefined]);
  equal([{ kind: 'door', style: 'revolving' }, { kind: 'window', style: 'frontDoor' }, { kind: 'hatch', style: 'electricGate' }, { kind: 'frontDoor' }, { kind: 'toString' }].map(styleOf), ['door', 'window', 'door', 'door', 'door']);
  changeOpening(home, plain, { ...savedStyle('leftWicketGarageDoor'), width: STYLES.leftWicketGarageDoor.width });
  equal([saved(plain), partOf(home, { id: plain }).length], [['door', 'leftWicketGarageDoor'], 2.4]);
  equal(stylesOf(['window']), ['window', 'slidingWindow']);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('the door in a garage door is on its side for who is outside, whatever the direction of the wall', () => {
  const home = started();
  room(home, 0, 0, 6, 5);
  const at = (y, angle, style) => garageDoorOf(home, { id: 'g', levelId: GROUND, ...savedStyle(style), x: 3, y, angle, width: 2.4 });
  // Outside is above the first wall: looking down at the plan, the left is where x grows. It is the other way round for the wall in front.
  const [left, right] = [[0.25, 1.05], [-1.05, -0.25]];
  const near = ({ inwards, wicket }) => [inwards, wicket.map((one) => Math.round(one * 100) / 100)];
  equal([at(0, 0, 'leftWicketGarageDoor'), at(0, 0, 'rightWicketGarageDoor')].map(near), [[1, left], [1, right]]);
  equal([at(0, 180, 'leftWicketGarageDoor'), at(5, 0, 'leftWicketGarageDoor'), at(5, 180, 'leftWicketGarageDoor')].map(near), [[-1, right], [-1, right], [1, left]]);
  equal([at(0, 0, 'garageDoor').wicket, garageDoorOf(home, { id: 'g', levelId: GROUND, ...savedStyle('leftWicketGarageDoor'), x: 3, y: 0, angle: 0, width: 1 }).wicket.map((one) => Math.round(one * 100) / 100)], [null, [-0.25, 0.35]]);
});
await test('a gate that two zones share stays with the one that does not move', () => {
  const home = started();
  addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 10, 5) });
  const path = addShape(home, { levelId: OUTSIDE, kind: 'path', points: rectangle(2, -4, 4, 4) });
  const id = addOpening(home, { levelId: OUTSIDE, kind: 'gate', x: 4, y: 0, angle: 0, width: 3 });
  moveShape(home, path, 0, -3);
  equal(opening(home, id), [4, 0, 0, 3]);
});
await test('a gate can be changed on a side whose corners were rounded', () => {
  const home = started();
  const lawn = addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 3, 5) });
  const id = addOpening(home, { levelId: OUTSIDE, kind: 'gate', x: 1.5, y: 0, angle: 0, width: 3 });
  for (let turn = 1; turn < 90; turn++) { turnShape(home, lawn, 1); changeOpening(home, id, savedStyle('electricGate')); }
  equal(Math.abs(opening(home, id)[3] - 3) < 0.05, true);
});
await test('an item on a gate is beside it, inside its zone, and stays on it when it is moved a little', () => {
  const home = started();
  addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 10, 5) });
  const [low, alone] = [[4, 5, 0], [20, 5, 90]].map(([x, y, angle]) => addOpening(home, { levelId: OUTSIDE, kind: 'gate', x, y, angle, width: 3 }));
  const [first, second] = [item(home, 'Motor'), item(home, 'Bell')];
  mount(home, first, { id: low });
  mount(home, second, { id: alone });
  equal(home.items.map((one) => spotOf(home, one)), [{ levelId: OUTSIDE, x: 4, y: 4 }, { levelId: OUTSIDE, x: 19, y: 5 }]);
  place(home, first, { levelId: OUTSIDE, x: 4.2, y: 4 });
  equal(home.items[0].part, { id: low });
});
await test('a gate goes on the side of a zone, or anywhere else', () => {
  const home = started();
  const lawn = addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 10, 2) });
  const near = (point, reach = 0.5, width = 3, fresh = false) => { const { x, y, angle, width: wide } = gateAt(home, OUTSIDE, point, reach, { width, angle: 20 }, fresh); return [x, y, angle, wide]; };
  equal([near([5, 0.3]), near([5, 5]), near([0.2, 0.1])], [[5, 0, 0, 3], [5, 5, 20, 3], [1.5, 0, 0, 3]]);
  // Far too short: it is not for a new gate either.
  equal(near([10.2, 1], 0.5, 5, true), [10.2, 1, 20, 5]);
  // A side that is a little too short: a new gate gets its width, one that is moved keeps its own.
  equal([near([10.2, 1], 0.5, 3, true), near([10.2, 1])], [[10, 1, 90, 2], [10.2, 1, 20, 3]]);
  const id = addOpening(home, { levelId: OUTSIDE, ...savedStyle('electricGate'), ...gateAt(home, OUTSIDE, [5, 0.1], 0.5, { width: 3, angle: 0 }) });
  equal([partOf(home, { id }).kind, partOf(home, { id }).style, partOf(home, { id }).rooms], ['gate', 'electricGate', []]);
  // It follows its zone, and stays when the zone is deleted.
  moveShape(home, lawn, 1, 1);
  equal(opening(home, id), [6, 1, 0, 3]);
  changeOpening(home, id, { angle: 30 });
  equal(opening(home, id), [6, 1, 30, 3]);
  changeOpening(home, id, { angle: 0, width: 12 });
  equal(opening(home, id), [6, 1, 0, 12]);
  // Across a side, or wider than it: changing the zone leaves the gate alone.
  reshape(home, lawn, rectangle(1, 1, 11, 2));
  equal(opening(home, id), [6, 1, 0, 12]);
  deleteShape(home, lawn);
  equal(openingsOn(home, OUTSIDE).map((one) => one.id), [id]);
  equal(endsOf({ x: 1, y: 1, angle: 0, width: 2 }), [[0, 1], [2, 1]]);
});
await test('a fence goes all along the side of a zone, and stays as long as it', () => {
  const home = started();
  const terrace = addShape(home, { levelId: OUTSIDE, kind: 'terrace', points: rectangle(0, 0, 30, 4) });
  room(home, 0, -3, 6, 3);
  equal(fenceAt(home, OUTSIDE, [4, 0.3], 0.5, 3), { x: 15, y: 0, angle: 0, width: 30 });
  equal(fenceAt(home, OUTSIDE, [40, 9], 0.5, 3), { x: 40, y: 9, angle: 0, width: 3 });
  const id = addOpening(home, { levelId: OUTSIDE, ...savedStyle('lowWall'), ...fenceAt(home, OUTSIDE, [4, 0.3], 0.5, 3) });
  const short = addOpening(home, { levelId: OUTSIDE, kind: 'fence', ...spanned([0, 4], [5, 4]) });
  equal([partOf(home, { id }).kind, partOf(home, { id }).style, partOf(home, { id }).rooms], ['fence', 'lowWall', []]);
  reshape(home, terrace, rectangle(0, 0, 12, 4));
  equal([opening(home, id), opening(home, short)], [[6, 0, 0, 12], [2.5, 4, 0, 5]]);
  // A corner that is added in the side cuts it in two: each part has its own, and both follow.
  reshape(home, terrace, [[0, 0], [5, 0], [12, 0], [12, 4], [0, 4]]);
  reshape(home, terrace, [[0, 0], [5, -2], [12, 0], [12, 4], [0, 4]]);
  const low = openingsOn(home, OUTSIDE).filter(({ style }) => style === 'lowWall').map((one) => endsOf(one).flat().map((value) => Math.round(value * 100) / 100 || 0));
  equal(low.sort(([a], [b]) => a - b), [[0, 0, 5, -2], [5, -2, 12, 0]]);
  const at = (x, length) => { const { x: middle, width } = lengthened(home, { levelId: OUTSIDE, x, y: 4, angle: 0, width: 4 }, length); return [middle, width]; };
  equal([at(2, 3), at(10, 3), at(6, 3)], [[1.5, 3], [10.5, 3], [5.5, 3]]); // at the left corner, at the right one, and at none
  deleteShape(home, terrace);
  equal(openingsOn(home, OUTSIDE).length, 3);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('a gate goes in a fence, which takes it when it is moved and leaves it in place when it is made longer', () => {
  const home = started();
  const fence = addOpening(home, { levelId: OUTSIDE, kind: 'fence', ...spanned([0, 0], [10, 0]) });
  const gate = addOpening(home, { levelId: OUTSIDE, kind: 'gate', ...gateAt(home, OUTSIDE, [3, 0.2], 0.5, { width: 1, angle: 40 }) });
  const beside = addOpening(home, { levelId: OUTSIDE, kind: 'gate', x: 3, y: 2, angle: 0, width: 1 });
  equal(opening(home, gate), [3, 0, 0, 1]);
  changeOpening(home, fence, { x: 6, y: 1 });
  equal([opening(home, gate), opening(home, beside)], [[4, 1, 0, 1], [3, 2, 0, 1]]);
  changeOpening(home, fence, spanned([1, 1], [21, 1]));
  equal(opening(home, gate), [4, 1, 0, 1]);
  changeOpening(home, fence, { angle: 90 });
  equal(opening(home, gate), [11, -6, 90, 1]);
});
await test('an opening without a door is in the wall of a room, and is a door for a version that does not know it', () => {
  const home = started();
  room(home, 0, 0, 6, 4);
  const id = addOpening(home, { levelId: GROUND, ...savedStyle('passage'), ...wallAt(home, GROUND, [3, 4], 0.5, STYLES.passage.width) });
  const { kind, style, width } = home.plan.openings[0];
  equal([kind, style, width, partOf(home, { id }).rooms.length], ['door', 'passage', 1.2, 1]);
});
await test('the height and the depth of a fence are the usual ones, or those that were told', () => {
  const home = started();
  const id = addOpening(home, { levelId: OUTSIDE, ...savedStyle('hedge'), ...spanned([0, 0], [10, 0]) });
  const fence = () => home.plan.openings[0];
  equal(bulkOf(fence()), { height: 1.6, depth: 0.6 });
  changeOpening(home, id, { height: 1.8, depth: 0.6 });
  equal([bulkOf(fence()), fence().height, fence().depth], [{ height: 1.8, depth: 0.6 }, 1.8, undefined]);
  changeOpening(home, id, { depth: 1 });
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  // A railing is thin.
  changeOpening(home, id, savedStyle('railing'));
  equal([bulkOf(fence()), 'depth' in fence()], [{ height: 1.8, depth: 0 }, false]);
  changeOpening(home, id, { height: 1 });
  equal('height' in fence(), false);
  for (const size of [0, NaN, 30]) throws(() => changeOpening(home, id, { height: size }), 'sizeInvalid');
  for (const size of [0, 'tall', null]) throws(() => parseHome(JSON.stringify({ ...home, plan: { ...home.plan, openings: [{ ...fence(), depth: size }] } })), 'invalidData');
});
await test('a zone can be raised or dug, a room cannot, and a flat one tells nothing', () => {
  const home = started();
  const id = addShape(home, { levelId: OUTSIDE, kind: 'pool', points: rectangle(0, 0, 8, 4) });
  const pool = () => home.plan.shapes.find((one) => one.id === id);
  const fields = { name: '', kind: 'pool', width: 8, height: 4 };
  saveShape(home, id, { ...fields, rise: -1.5 });
  equal(pool().height, -1.5);
  saveShape(home, id, fields); // not told: it stays
  equal([pool().height, JSON.stringify(parseHome(JSON.stringify(home)))], [-1.5, JSON.stringify(home)]);
  for (const rise of [NaN, 30, -30]) throws(() => saveShape(home, id, { ...fields, rise }), 'sizeInvalid');
  saveShape(home, id, { ...fields, rise: 0 });
  equal('height' in pool(), false);
  saveShape(home, id, { ...fields, kind: 'room', rise: 1 });
  equal('height' in pool(), false);
  throws(() => parseHome(JSON.stringify({ ...home, plan: { ...home.plan, shapes: [{ ...pool(), height: 'deep' }] } })), 'invalidData');
});

const shown = (points) => points.map((point) => point.map((value) => Math.round(value * 100) / 100 || 0));
const fenced = (home, points, fields = { kind: 'fence' }) => addOpening(home, { levelId: OUTSIDE, ...fields, ...traced(points) });
const fenceOf = (home, id) => home.plan.openings.find((one) => one.id === id);

await test('a fence can turn, and stays a single one that is moved and turned as a whole', () => {
  const home = started();
  const id = fenced(home, [[0, 0], [10, 0], [10, 6], [4, 6]]);
  const fence = () => fenceOf(home, id);
  equal([shown(lineOf(fence())), Math.round(lengthOf(fence()) * 100) / 100, fence().bends.length], [[[0, 0], [10, 0], [10, 6], [4, 6]], 22, 2]);
  // It is in the middle of its length, and not between its ends.
  const { spot, length } = partOf(home, { id });
  equal(shown([[spot.x, spot.y, length]]), [[10, 1, 22]]);
  changeOpening(home, id, { x: fence().x + 1, y: fence().y - 2 });
  equal(shown(lineOf(fence())), [[1, -2], [11, -2], [11, 4], [5, 4]]);
  // Turned by a version that does not know the corners: they follow.
  Object.assign(fence(), { angle: fence().angle + 90 });
  equal(shown(lineOf(fence())).map(([x], i, all) => Math.round(Math.hypot(x - (all[i + 1] ?? [x])[0], all[i][1] - (all[i + 1] ?? all[i])[1]) * 100) / 100), [10, 6, 6, 0]);
  // Straight again, nothing is left of the corners.
  changeOpening(home, id, traced([[0, 0], [5, 0]]));
  equal(['bends' in fence(), opening(home, id)], [false, [2.5, 0, 0, 5]]);
  for (const points of [[[0, 0], [5, 0], [5.01, 0]], [[0, 0], [900, 0], [900, 900]]]) throws(() => changeOpening(home, id, traced(points)), 'sizeInvalid');
});
await test('a fence can go all around, and is read again', () => {
  const home = started();
  const id = fenced(home, [[0, 0], [8, 0], [8, 5], [0, 5], [0, 0]]);
  equal([shown(lineOf(fenceOf(home, id))), Math.round(lengthOf(fenceOf(home, id)) * 100) / 100], [[[0, 0], [8, 0], [8, 5], [0, 5], [0, 0]], 26]);
  equal(parseHome(JSON.stringify(home)).plan, home.plan);
  for (const bends of [[], [[1]], [[1, 'a']], 'no', null]) throws(() => parseHome(JSON.stringify({ ...home, plan: { ...home.plan, openings: [{ ...fenceOf(home, id), bends }] } })), 'invalidData');
});
await test('a gate goes in any side of a fence that turns, and follows it', () => {
  const home = started();
  const id = fenced(home, [[0, 0], [10, 0], [10, 6]]);
  const gate = addOpening(home, { levelId: OUTSIDE, kind: 'gate', ...gateAt(home, OUTSIDE, [10.2, 3], 0.5, { width: 1, angle: 0 }) });
  equal(opening(home, gate), [10, 3, 90, 1]);
  equal(runsOf(fenceOf(home, id), openingsOn(home, OUTSIDE)).map(shown), [[[0, 0], [10, 0], [10, 2.5]], [[10, 3.5], [10, 6]]]);
  changeOpening(home, id, { x: fenceOf(home, id).x + 2 });
  equal(opening(home, gate), [12, 3, 90, 1]);
  // Another corner somewhere else leaves it where it is.
  changeOpening(home, id, traced([[2, 0], [6, -3], [12, 0], [12, 6]]));
  equal(opening(home, gate), [12, 3, 90, 1]);
});
await test('a fence around a zone follows its corners and its moves', () => {
  const home = started();
  const zone = addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(0, 0, 10, 6) });
  const id = fenced(home, [[0, 0], [10, 0], [10, 6]]);
  const alone = fenced(home, [[0, 20], [10, 20], [10, 26]]);
  reshape(home, zone, [[0, 0], [12, 0], [12, 6], [0, 6]]);
  equal(shown(lineOf(fenceOf(home, id))), [[0, 0], [12, 0], [12, 6]]);
  moveShape(home, zone, 1, 1);
  turnShape(home, zone, 90);
  const on = drawnAs; // the zone is not an item
  equal([on(home, { id: 'x' }), shown(lineOf(fenceOf(home, id)))], [undefined, shown(home.plan.shapes[0].points.slice(0, 3))]);
  equal(shown(lineOf(fenceOf(home, alone))), [[0, 20], [10, 20], [10, 26]]);
});
await test('a side of a fence has an exact length, and what comes after it follows', () => {
  const home = started();
  const id = fenced(home, [[0, 0], [4, 0], [4, 3], [9, 3]]);
  saveSpan(home, id, 1, { length: 5 });
  equal(shown(lineOf(fenceOf(home, id))), [[0, 0], [4, 0], [4, 5], [9, 5]]);
  saveSpan(home, id, 1, { corner: 180 });
  equal(shown(lineOf(fenceOf(home, id))), [[0, 0], [4, 0], [9, 0], [9, -5]]);
  throws(() => saveSpan(home, id, 1, { length: 0 }), 'sizeInvalid');
  throws(() => saveSpan(home, id, 1, { corner: 400 }), 'angleInvalid');
  throws(() => saveSpan(home, id, 3, { length: 1 }), 'notFound');
  // One that goes all around stays so, like a room.
  const around = fenced(home, [...rectangle(0, 0, 4, 3), [0, 0]]);
  saveSpan(home, around, 0, { length: 6 });
  equal(shown(lineOf(fenceOf(home, around))), [[0, 0], [6, 0], [6, 3], [0, 3], [0, 0]]);
});
await test('the middle of a side of a fence is touched out of its gates', () => {
  const home = started();
  const id = fenced(home, [[0, 0], [10, 0], [10, 4]]);
  addOpening(home, { levelId: OUTSIDE, kind: 'gate', x: 6, y: 0, angle: 0, width: 2 });
  equal(shown([0, 1].map((side) => freeSpan(home, fenceOf(home, id), side))), [[2.5, 0], [10, 2]]);
});
await test('fences that continue each other become a single one, with what was about them, and undoing gives it back', () => {
  const home = started();
  const a = fenced(home, [[0, 0], [5, 0]]);
  const b = fenced(home, [[10, 0], [5, 0]]);
  const c = fenced(home, [[10, 0.01], [10, 4]]);
  const wall = fenced(home, [[0, 0], [0, 4]], savedStyle('gardenWall'));
  const problem = saveProblem(home, null, { areaId: 'garden', itemId: null, name: 'Loose post', notes: '', action: 'repair', priority: 'normal', since: '2026-05-01', part: { id: c } }, '2026-05-15');
  equal([continuing(home, fenceOf(home, a)).others.map(({ id }) => id), continuing(home, fenceOf(home, wall)).others], [[b, c], []]);
  const [plan, parts, insides] = [snapshot(home), partsOn(home), insidesOn(home)];
  joinFences(home, a);
  // What was straight has no corner.
  equal([openingsOn(home, OUTSIDE).map(({ id }) => id), shown(lineOf(fenceOf(home, a)))], [[a, wall], [[0, 0], [10, 0], [10, 4]]]);
  equal(home.problems.find(({ id }) => id === problem).part, { id: a });
  restore(home, plan, parts, insides);
  equal([openingsOn(home, OUTSIDE).length, 'bends' in fenceOf(home, a), home.problems.find(({ id }) => id === problem).part], [4, false, { id: c }]);
});

await test('a gutter is along the walls, and is a fence for a version that does not know it', () => {
  const home = started();
  room(home, 0, 0, 8, 5);
  addShape(home, { levelId: OUTSIDE, kind: 'lawn', points: rectangle(-2, -0.3, 20, 20) });
  const onWall = fenceAt(home, GROUND, [3, 0.2], 0.5, 3, true);
  equal([onWall, fenceAt(home, OUTSIDE, [3, 0.1], 0.5, 3, true)], [{ x: 4, y: 0, angle: 0, width: 8 }, { x: 4, y: 0, angle: 0, width: 8 }]);
  const id = addOpening(home, { levelId: GROUND, ...savedStyle('gutter'), ...onWall });
  const gutter = fenceOf(home, id);
  equal([gutter.kind, gutter.style, familyOf(gutter), partOf(home, { id }).kind, familyOf({ kind: 'fence', style: 'hedge' })], ['fence', 'gutter', 'gutter', 'gutter', 'fence']);
  equal([stylesOf(['fence']).includes('gutter'), stylesOf(['gutter'])], [false, ['gutter', 'downpipe']]);
  // A gate does not go in it, and does not cut it.
  const gate = addOpening(home, { levelId: GROUND, kind: 'gate', x: 4, y: 0, angle: 0, width: 1 });
  equal([runsOf(gutter, openingsOn(home, GROUND)).length, opening(home, gate)], [1, [4, 0, 0, 1]]);
});
await test('a downpipe is put anywhere on a gutter, and goes with it', () => {
  const home = started();
  const house = room(home, 0, 0, 8, 5);
  const id = addOpening(home, { levelId: GROUND, ...savedStyle('gutter'), ...traced([[0, 0], [8, 0], [8, 5]]) });
  const pipe = addOpening(home, { levelId: GROUND, ...savedStyle('downpipe'), ...pipeAt(home, GROUND, [8.3, 2], 0.5) });
  const alone = addOpening(home, { levelId: GROUND, ...savedStyle('downpipe'), ...pipeAt(home, GROUND, [3, 9], 0.5) });
  const at = (one) => opening(home, one).slice(0, 2);
  equal([at(pipe), at(alone)], [[8, 2], [3, 9]]);
  changeOpening(home, id, { x: fenceOf(home, id).x + 1 });
  equal(at(pipe), [9, 2]);
  changeOpening(home, id, { x: fenceOf(home, id).x - 1 });
  // With the house, and with its wall.
  moveShape(home, house, 0, 3);
  equal([at(pipe), at(alone)], [[8, 5], [3, 9]]);
  reshape(home, house, rectangle(0, 3, 10, 5));
  equal([shown(lineOf(fenceOf(home, id))), at(pipe)], [[[0, 3], [10, 3], [10, 8]], [10, 5]]);
  // It can be moved along it, up to its end, and is not joined to another one.
  changeOpening(home, pipe, pipeAt(home, GROUND, [10.1, 8.2], 0.5));
  equal([at(pipe), continuing(home, fenceOf(home, pipe)).others], [[10, 8], []]);
  equal(parseHome(JSON.stringify(home)).plan, home.plan);
});

await test('a roof covers all the rooms of a level, then only the one that is touched, and is neither a room nor a zone', () => {
  const home = started();
  equal(roofAt(home, GROUND, [1, 1]), null);
  const living = room(home, 0, 0, 8, 5);
  room(home, 8, 0, 3, 4);
  const { points: whole } = roofAt(home, GROUND, [1, 1]);
  equal(shown(whole), shown(rectangle(-0.3, -0.3, 11.6, 5.6)));
  const id = addRoof(home, { levelId: GROUND, points: whole, form: 'gable', slope: 35 });
  equal(roofsOn(home, GROUND)[0].roof, { form: 'gable', slope: 35, side: 0 });
  equal([shapesOn(home, GROUND).map(({ id: shape }) => shape)[0], freeShapes(home, null).length], [living, 2]);
  equal([shown(roofAt(home, GROUND, [9, 1]).points), roofAt(home, GROUND, [20, 20])], [shown(rectangle(7.7, -0.3, 3.6, 4.6)), null]);
  // What is left out does not change, even what only a newer version knows.
  roofsOn(home, GROUND)[0].roof.color = 'red';
  saveRoof(home, id, { side: 1 });
  equal(roofsOn(home, GROUND)[0].roof, { form: 'gable', slope: 35, side: 1, color: 'red' });
  for (const slope of [-1, 76, NaN]) throws(() => saveRoof(home, id, { slope }), 'slopeInvalid');
  equal(parseHome(JSON.stringify(home)).plan, home.plan);
});
await test('a roof has problems and tasks, and goes with its level', () => {
  const home = started();
  room(home, 0, 0, 8, 5);
  const id = addRoof(home, { levelId: GROUND, ...roofAt(home, GROUND, [1, 1]), form: 'hip', slope: 30 });
  const found = partOf(home, { id });
  equal([found.kind, found.spot, found.rooms, partOf(home, { id, side: 0 })], ['roof', { levelId: GROUND, x: 4, y: 2.5 }, [], null]);
  moveLevel(home, GROUND, [2, 0]);
  equal(roofsOn(home, GROUND)[0].points[0], [1.7, -0.3]);
  deleteLevel(home, GROUND);
  equal([roofsOn(home, GROUND), partOf(home, { id })], [[], null]);
});
await test('a gutter can be along the edge of a roof, and stays there when the roof is moved', () => {
  const home = started();
  room(home, 0, 0, 8, 5);
  const roof = addRoof(home, { levelId: GROUND, ...roofAt(home, GROUND, [1, 1]), form: 'gable', slope: 35 });
  const onEdge = fenceAt(home, GROUND, [3, -0.4], 0.25, 3, true);
  equal(onEdge, { x: 4, y: -0.3, angle: 0, width: 8.6 });
  const id = addOpening(home, { levelId: GROUND, ...savedStyle('gutter'), ...onEdge });
  moveShape(home, roof, 0, -1);
  equal(opening(home, id), [4, -1.3, 0, 8.6]);
});
await test('a plan with an unknown roof is read, and one that is not a roof is refused', () => {
  const home = started();
  addRoof(home, { levelId: GROUND, points: rectangle(0, 0, 4, 4), form: 'gable', slope: 35 });
  const read = (roof) => parseHome(JSON.stringify({ ...home, plan: { ...home.plan, shapes: [{ ...home.plan.shapes[0], roof }] } }));
  equal(read({ form: 'dome', slope: 10, side: 0 }).plan.shapes[0].roof.form, 'dome');
  for (const roof of [{}, { form: 'hip', slope: '35', side: 0 }, { form: 'hip', slope: 35, side: 0.5 }, 'hip']) throws(() => read(roof), 'invalidData');
});

await test('a roof beside a smaller level only covers what this level leaves, against its wall', () => {
  const home = started();
  room(home, 0, 0, 9, 6);
  room(home, 9, 0, 2, 4);
  const up = saveLevel(home, null, { name: 'Up' });
  const over = addShape(home, { levelId: up, kind: 'room', points: rectangle(0, 0, 6, 4) });
  const { points, ...roof } = roofAt(home, GROUND, [8, 1]);
  equal([shown(points), roof], [shown(rectangle(6, -0.3, 5.3, 6.6)), { form: 'shed', side: 1 }]);
  const below = roofAt(home, GROUND, [1, 5]);
  equal([shown(below.points), below.side], [shown(rectangle(-0.3, 4, 6.6, 2.3)), 2]);
  // Under the level, there is none. Over it, it covers it as usual.
  equal([roofAt(home, GROUND, [1, 1]), shown(roofAt(home, up, [1, 1]).points)], [null, shown(rectangle(-0.3, -0.3, 6.6, 4.6))]);
  const id = addRoof(home, { levelId: GROUND, points, slope: 20, ...roof });
  equal(roofsOn(home, GROUND).find((one) => one.id === id).roof, { form: 'shed', slope: 20, side: 1 });
  reshape(home, over, rectangle(0, 0, 9, 6));
  equal(roofAt(home, GROUND, [8, 1]), null);
});

await test('the roof of a terrace outside goes on from the one of the house, and a single slope goes away from the house', () => {
  const home = started();
  room(home, 0, 0, 8, 5);
  const terrace = addShape(home, { levelId: OUTSIDE, kind: 'room', points: rectangle(1, 5, 5, 3) });
  // Without a roof on the house, only its rooms tell.
  const alone = roofAt(home, OUTSIDE, [2, 6]);
  equal(Object.keys(alone), ['points']);
  const id = addRoof(home, { levelId: OUTSIDE, ...alone, form: 'gable', slope: 20 });
  saveRoof(home, id, { form: 'shed' });
  const sideNow = () => roofsOn(home, OUTSIDE).find((one) => one.id === id).roof.side;
  equal(sideNow(), 2);
  // What the person chose stays.
  saveRoof(home, id, { side: 3 });
  saveRoof(home, id, { form: 'shed', slope: 15 });
  equal(sideNow(), 3);
  deleteShape(home, id);
  addRoof(home, { levelId: GROUND, ...roofAt(home, GROUND, [1, 1]), form: 'gable', slope: 35 });
  const { points, ...found } = roofAt(home, OUTSIDE, [2, 6]);
  equal([shown(points), found], [shown(rectangle(0.7, 4.7, 5.6, 3.6)), { form: 'shed', side: 2, slope: 18 }]);
  equal(shapesOn(home, OUTSIDE).map((one) => one.id), [terrace]);
  // At the pointed end of the house, two slopes go on with the same ridge, although it is then along the width.
  addShape(home, { levelId: OUTSIDE, kind: 'room', points: rectangle(8, 0, 2, 5) });
  addRoof(home, { levelId: OUTSIDE, points, form: 'flat', slope: 0 });
  const { points: beside, ...end } = roofAt(home, OUTSIDE, [9, 1]);
  equal([shown(beside), end], [shown(rectangle(7.7, -0.3, 2.6, 5.6)), { form: 'gable', side: 0, slope: 35 }]);
});
