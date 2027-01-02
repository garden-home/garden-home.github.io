// The plan seen as a model.
import { banded, rectangle } from '../app/js/geometry.js';
import { barsOf, boxOf, fencesOf, fitted, gatesOf, hides, layered, lens, ordered, reliefOf, shared, shifted, sidesSeen, standingAt, STOREY, stacked, swung, wallsOf, zoomed } from '../app/js/solid.js';
import { traced } from '../app/js/drawing.js';
import { equal, test } from './harness.js';

const SIZE = { width: 400, height: 600 };
const camera = (fields = {}) => ({ x: 0, y: 0, z: 0, scale: 10, turn: 0, tilt: 90, ...fields });
const near = (numbers) => numbers.map((value) => Math.round(value * 100) / 100 || 0);
const room = (id, ...box) => ({ id, levelId: 'ground', kind: 'room', name: id, points: rectangle(...box), updatedAt: '' });
const opening = (kind, x, y, width) => ({ id: kind, levelId: 'ground', kind, x, y, angle: 0, width, updatedAt: '' });

await test('from right above, the model is the plan', () => {
  equal(near(lens(camera(), SIZE).at([3, 4], 2.5)), [230, 340]);
});
await test('what is high goes up on the screen, and what is close is lower', () => {
  const { at, near: close } = lens(camera({ tilt: 30 }), SIZE);
  equal([near(at([0, 0], 2)), near(at([0, 4], 0)), close([0, 4]) > close([0, 0])], [[200, 282.68], [200, 320], true]);
  equal(near(lens(camera({ turn: 90 }), SIZE).at([3, 0], 0)), [200, 330]); // turned like the hands of a clock
});
await test('a place of the screen gives back the point of the floor', () => {
  const view = lens(camera({ turn: 33, tilt: 40, x: 2, y: -1 }), SIZE);
  equal(near(view.ground(view.at([5, 7], 2.7), 2.7)), [5, 7]);
});
await test('the model is moved with the finger, and zoomed around it', () => {
  const start = camera({ turn: 33, tilt: 40 });
  const point = lens(start, SIZE).ground([120, 80], 0);
  equal(near(lens(shifted(start, SIZE, [120, 80], [150, 200]), SIZE).at(point, 0)), [150, 200]);
  const closer = zoomed(start, SIZE, 2, [120, 80]);
  equal([closer.scale, near(lens(closer, SIZE).at(point, 0))], [20, [120, 80]]);
  equal([zoomed(start, SIZE, 1000, [0, 0]).scale, zoomed(start, SIZE, 0.001, [0, 0]).scale], [400, 3]);
});
await test('it is never seen from below, nor from its side', () => {
  equal([swung(camera(), -30, 50), swung(camera(), 400, -200)].map(({ turn, tilt }) => [turn, tilt]), [[330, 90], [40, 20]]);
});
await test('everything is seen at first, from any side', () => {
  const points = rectangle(10, 20, 30, 8).flatMap((point) => [[point, 0], [point, 2.5]]);
  for (const turn of [0, 30, 145, 270]) {
    const { at } = lens(fitted({ turn, tilt: 45 }, SIZE, points), SIZE);
    const seen = points.map(([point, high]) => at(point, high));
    equal([turn, seen.every(([x, y]) => x >= 23.9 && x <= 376.1 && y >= 35.9 && y <= 564.1)], [turn, true]);
    const xs = seen.map(([x]) => x);
    equal(near([(Math.min(...xs) + Math.max(...xs)) / 2]), [200]);
  }
  equal(fitted({ turn: 0, tilt: 45 }, SIZE, []).scale > 4, true);
});
await test('it turns in place, even when it is high and seen from low', () => {
  const points = rectangle(10, 20, 10, 8).flatMap((point) => [[point, 0], [point, 8]]);
  const first = fitted({ turn: 330, tilt: 25 }, SIZE, points);
  for (const turn of [0, 90, 180]) {
    const { at } = lens(swung(first, turn, 0), SIZE);
    const seen = points.map(([point, high]) => at(point, high));
    const middle = (axis) => { const all = seen.map((place) => place[axis]); return (Math.min(...all) + Math.max(...all)) / 2; };
    equal([turn, ...near([middle(0), middle(1)])], [turn, 200, 300]);
  }
});
await test('two rooms have the wall between them in common, and no other', () => {
  const walls = wallsOf([room('a', 0, 0, 4, 3), room('b', 1, 3.2, 2, 3), room('c', 4, 3, 2, 2)], []);
  const names = [...shared(walls)].filter(([, others]) => others.length).map(([{ shape, side }, others]) => [`${shape.id}${side}`, others.map((other) => `${other.shape.id}${other.side}`)]);
  equal(names, [['a2', ['b0']], ['b0', ['a2']]]);
});
await test('the walls have the holes of their doors and windows, within their corners', () => {
  const walls = wallsOf([room('a', 0, 0, 4, 3), room('b', 4, 0, 4, 3)], [opening('window', 1, 0, 1.4), opening('door', 4, 0.3, 0.9)]);
  equal(walls.filter(({ holes }) => holes.length).map(({ shape, side, holes: [{ from, to, bottom, top }] }) => [shape.id, side, ...near([from, to, bottom, top])]),
    [['a', 0, 0.3, 1.7, 0.9, 2.1], ['a', 1, 0, 0.75, 0, 2.1], ['b', 3, 2.25, 3, 0, 2.1]]);
});
await test('a gate stands alone, unless it is in the wall of a room', () => {
  const rooms = [room('a', 0, 0, 4, 3)];
  equal(gatesOf(rooms, [opening('gate', 2, 0, 1), opening('door', 9, 9, 1)]), []);
  const [gate] = gatesOf(rooms, [opening('gate', 8, 9, 2)]);
  equal([gate.gate, gate.edge, gate.holes.map(({ from, to, bottom, top }) => [from, to, bottom, top]), hides(gate, camera({ turn: 45 }))], [true, [[7, 9], [9, 9]], [[0, 2, 0, 1.6]], false]);
});
await test('a wall hides its room when it is in front of it, whatever the way it was drawn', () => {
  const back = { ...room('a', 0, 0, 4, 3), points: rectangle(0, 0, 4, 3).reverse() };
  const hiding = (shape, turn) => wallsOf([shape], []).filter((wall) => hides(wall, camera({ turn }))).map(({ edge }) => edge.flat().join());
  equal([hiding(room('a', 0, 0, 4, 3), 0), hiding(back, 0), hiding(room('a', 0, 0, 4, 3), 180)], [['4,3,0,3'], ['0,3,4,3'], ['0,0,4,0']]);
  equal(hiding(room('a', 0, 0, 4, 3), 45).length, 2);
});
await test('the furthest walls are drawn first, even a long one beside a short one', () => {
  // The middle of the long wall is closer than the short one, which is in front of it.
  const wall = (id, ...edge) => ({ shape: { id }, side: 0, edge, long: 1, holes: [], inward: [0, 1] });
  const view = lens(camera({ tilt: 45 }), SIZE);
  const names = (walls) => ordered(walls, view).map(({ shape }) => shape.id);
  const [long, short] = [wall('long', [0, 0], [20, 10]), wall('short', [0, 2], [2, 2])];
  equal([names([long, short]), names([short, long])], [['long', 'short'], ['long', 'short']]);
  // Those that cross are all drawn once.
  equal(names([wall('a', [0, 0], [4, 4]), wall('b', [0, 4], [4, 0])]).sort(), ['a', 'b']);
});
await test('the levels are on top of each other, the outside under the ground floor', () => {
  const level = (id, floor) => ({ id, floor, name: '', updatedAt: '' });
  equal(stacked([level('outside', null), level('cellar', -1), level('ground', 0), level('attic', 1)]), [{ level: 'cellar', z: -STOREY }, { level: 'outside', z: 0 }, { level: 'ground', z: 0 }, { level: 'attic', z: STOREY }]);
});
await test('a fence stands alone, with a hole where its gate is, and cuts no wall of a room', () => {
  const fence = { ...opening('fence', 5, 9, 10), style: 'lowWall' };
  equal(fencesOf([fence, opening('gate', 4, 9, 2), opening('gate', 4, 5, 2)]).map(({ edge, long, holes: [{ top }] }) => [edge, near([long, top])]), [[[[0, 9], [3, 9]], [3, 0.8]], [[[5, 9], [10, 9]], [5, 0.8]]]);
  equal(wallsOf([room('a', 0, 0, 4, 3)], [opening('fence', 2, 0, 4)]).flatMap(({ holes }) => holes), []);
});
await test('a hedge is a volume, seen from above and on the sides turned towards the person', () => {
  const seen = (turn) => boxOf({ points: banded([[0, 0], [4, 0]], 1)[0], first: true, last: true }, 2, camera({ turn })).map(({ top, points }) => [top, ...near(points.slice(0, 2).flatMap(([point, high]) => [...point, high]))]);
  const above = [true, 0, -0.5, 2, 4, -0.5, 2];
  equal([seen(0), seen(180)], [[[false, 4, 0.5, 0, 0, 0.5, 0], above], [[false, 0, -0.5, 0, 4, -0.5, 0], above]]);
  equal(seen(45).length, 3);
});
await test('a fence has posts and rails, and a railing has more bars', () => {
  equal(barsOf(3, 1, false).slice(0, 3), [[[0, 0], [0, 1]], [[1.5, 0], [1.5, 1]], [[3, 0], [3, 1]]]);
  equal([barsOf(3, 1, false).length, barsOf(3, 1, true).length, barsOf(900, 1, true).length], [6, 13, 153]);
});
const zone = (id, height, ...box) => ({ ...room(id, ...box), kind: 'terrace', ...(height && { height }) });
await test('a zone starts from the top of the one it is on: a pool is dug in its terrace', () => {
  const all = [zone('pool', -1.5, 4, 4, 4, 2), zone('terrace', 0.4, 2, 2, 8, 6), zone('lawn', 0, 0, 0, 20, 12), { ...room('shed', 2.5, 2.5, 1, 1), height: 9 }, zone('step', 0.3, 4, 4, 1, 1)];
  const relief = reliefOf(all);
  const told = Object.fromEntries([...relief].map(([{ id }, { under, base, top, ground }]) => [id, [under?.id ?? null, ...near([base, top, ground])]]));
  equal(told, { lawn: [null, 0, 0, 0], terrace: ['lawn', 0, 0.4, 0.4], pool: ['terrace', 0.4, -1.1, 0.4], shed: ['terrace', 0.4, 0.4, 0.4], step: ['pool', -1.1, -0.8, -0.8] });
  // On the lawn, on the terrace, at the edge of the pool, and on the side of the terrace for a railing.
  equal(near([standingAt(relief, [1, 1]), standingAt(relief, [9, 7]), standingAt(relief, [7, 5]), standingAt(relief, [10.01, 5], 0.05), standingAt(relief, [50, 50])]), [0, 0.4, 0.4, 0.4, 0]);
});
await test('what is raised is drawn after what is flat, the furthest first, and with what it holds', () => {
  const all = [zone('lawn', 0, 0, 0, 20, 12), zone('front', 0.5, 2, 8, 9, 3), zone('back', 0.5, 2, 1, 5, 3), zone('pool', -1, 3, 2, 2, 1), zone('path', 0, 15, 1, 1, 9), zone('pond', -1, 17, 1, 2, 2)];
  const names = (turn) => { const { low, high } = layered(reliefOf(all), lens(camera({ turn }), SIZE).near); return [low.map(({ id }) => id), high.map(({ id }) => id)]; };
  equal([names(0), names(180)], [[['lawn', 'path', 'pond'], ['back', 'pool', 'front']], [['lawn', 'path', 'pond'], ['front', 'back', 'pool']]]);
});
await test('the outside of what is raised is seen from the front, and the inside of a hole from the back', () => {
  for (const points of [rectangle(0, 0, 4, 3), rectangle(0, 0, 4, 3).reverse()]) equal([false, true].map((dug) => sidesSeen(points, camera(), dug).map((edge) => edge.map(([, y]) => y))), [[[3, 3]], [[0, 0]]]);
});

await test('a fence that turns has a side for each of its parts, which meet at the corner', () => {
  const hedge = { ...opening('fence', 2, 0, 1), ...traced([[0, 0], [4, 0], [4, 3]]), style: 'hedge' };
  const walls = fencesOf([hedge, { ...opening('gate', 4, 2, 1), angle: 90 }]);
  equal(walls.map(({ edge, band }) => [near(edge.flat()), band.first, band.last]), [[[0, 0, 4, 0], true, false], [[4, 0, 4, 1.5], false, true], [[4, 2.5, 4, 3], true, true]]);
  equal(walls.slice(0, 2).map(({ band }) => near(band.points.flat())), [[0, -0.3, 4.3, -0.3, 3.7, 0.3, 0, 0.3], [4.3, -0.3, 4.3, 1.5, 3.7, 1.5, 3.7, 0.3]]);
  // Where it goes on, no end is seen, from any side.
  const ends = (turn) => boxOf(walls[0].band, 1.6, camera({ turn })).filter(({ top }) => !top).map(({ points: [[from], [to]] }) => near([...from, ...to]));
  equal([0, 90, 180, 270].map((turn) => ends(turn).length), [1, 0, 1, 1]);
});
