// Where what is moved is put.
import { rectangle, sideOf, turned } from '../app/js/geometry.js';
import { aligned, between, pushed, pushedSpan, pushedTo, squared } from '../app/js/snapping.js';
import { equal, test } from './harness.js';

const near = (value) => (Array.isArray(value) ? value.map(near) : Math.round(value * 1000) / 1000 || 0);
const box = rectangle(0, 0, 4, 3);

await test('a shape is put in line by any of its sides', () => {
  const other = rectangle(10, 1, 2, 2);
  // Its right side against the left one of the other, and its bottom in line.
  equal(near(aligned(box, [5.93, 0.04], [other], 0.1).move), [6, 0]);
  equal(aligned(box, [5.93, 0.04], [other], 0.1).guides, [[0, 10], [1, 3]]);
  equal([aligned(box, [5.72, 0.52], [other], 0.1), near(aligned(rectangle(0.03, 0, 1, 1), [1.12, 0], [], 0.1).move)], [{ move: [5.7, 0.5], guides: [] }, [1.17, 0]]);
});
await test('a turned shape is put along one turned the same way', () => {
  const [a, b] = [turned(box, 30), turned(rectangle(6, 0, 4, 3), 30)];
  const [wanted] = turned([[1.95, 0.06]], 30);
  equal(near(aligned(a, wanted, [b], 0.1).move), near(turned([[2, 0]], 30)[0]));
  equal(aligned(a, [0.52, 0.52], [], 0.1).guides, []);
});
await test('a corner is put where its angles are right', () => {
  const snap = ([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  const move = (points, i, to) => near(squared(points, i, to, 0.1, snap).point);
  // Both sides beside it, even on a turned shape.
  const bent = [[0, 0], [4, 0], [5, 4], [0, 3]];
  equal(move(bent, 2, [4.06, 2.95]), [4, 3]);
  equal(move(turned(bent, 20), 2, turned([[4.06, 2.95]], 20)[0]), near(turned([[4, 3]], 20)[0]));
  // A single one: the length goes to the nearest 10 cm.
  equal(move(bent, 2, [4.06, 1.93]), [4, 1.9]);
  // Its own angle.
  const kite = [[0, 0], [2, -3], [4, 0], [2, 4]];
  const { point, rays } = squared(kite, 3, [2, 2.05], 0.1, snap);
  equal([near(point), rays.length], [[2, 2], 2]);
  equal(near(sideOf([...kite.slice(0, 3), point], 3).corner), 90);
  // Far from any, or onto the next corner.
  equal([move(bent, 2, [6.02, 5.04]), move(bent, 2, [4.05, 0.05])], [[6, 5], [4, 0]]);
  equal(move([[0, 0], [4, 0], [0, 3]], 2, [1.02, 5.03]), [1, 5]); // a triangle
});
await test('a side of a fence is pushed like a wall, and nothing is beside its first and last ones', () => {
  const line = [[0, 0], [4, 0], [4, 3], [9, 3]];
  equal(near(pushedSpan(line, 1, -1)), [[0, 0], [5, 0], [5, 3], [9, 3]]);
  equal(near(pushedSpan(line, 0, 1)), [[0, 1], [4, 1], [4, 3], [9, 3]]);
  equal(near(pushedSpan([[0, 0], [4, 0]], 0, 1)), [[0, 1], [4, 1]]);
  // One that goes all around is still closed.
  equal(near(pushedSpan([...box, box[0]], 0, -1)), [...rectangle(0, -1, 4, 4), [0, -1]]);
});
await test('a corner and an end of a fence are put at a right angle with the side before', () => {
  const line = [[0, 0], [4, 0], [5, 4]];
  const free = (point) => point;
  equal(near(squared(line, 2, [4.05, 4], 0.1, free, true).point), [4, 4]);
  equal(near(squared([...line, [9, 4]], 1, [5.04, 0.5], 0.1, free, true).point), [5, 0.5]);
  equal(squared([[0, 0], [4, 0]], 1, [4, 0.05], 0.1, free, true), { point: [4, 0.05], rays: [] });
});
await test('a side is pushed in parallel', () => {
  equal(pushed(box, 1, -1), rectangle(0, 0, 5, 3));
  equal(near(turned(pushed(turned(box, 40), 1, -1), -40)), rectangle(0, 0, 5, 3));
  // The sides beside it keep their direction.
  equal(near(pushed([[0, 0], [4, 0], [3, 2], [1, 2]], 0, -1)), [[-0.5, -1], [4.5, -1], [3, 2], [1, 2]]);
  // In line with the next one: only this side moves.
  equal(near(pushed([[0, 0], [2, 0], [4, 0], [4, 3], [0, 3]], 0, -1)), [[0, -1], [2, -1], [4, 0], [4, 3], [0, 3]]);
  equal(pushedTo([[4, 0], [4, 3]], -1.96, [rectangle(6, 5, 1, 1)], 0.1), { by: -2, guides: [[0, 6]] });
  equal(pushedTo([[0, 0], [4, 0]], 1.96, [rectangle(6, 2, 1, 1)], 0.1), { by: 2, guides: [[1, 2]] });
  equal([near(pushedTo([[4.03, 0], [4.03, 3]], -1, [], 0.1).by), near(pushedTo(turned(box, 30).slice(0, 2), 0.52, [], 0.1).by)], [-0.97, 0.5]);
});
await test('the free space between two shapes is measured', () => {
  equal([between(box, rectangle(6, 1, 2, 1)), between(box, rectangle(1, 1, 1, 1)), between(box, rectangle(3, 2, 4, 4)), between(box, rectangle(4, 0, 1, 1))], [2, 1, 0, 0]);
});
