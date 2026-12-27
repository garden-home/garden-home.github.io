// Points and outlines.
import { along, angle, bounds, clearest, edges, inside, project, rectangle, rounded, surface } from '../app/js/geometry.js';
import { equal, test } from './harness.js';

const L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]]; // a room in the shape of an L

await test('the surface and the bounds of an outline, whatever its direction', () => {
  equal([surface(rectangle(1, 2, 3, 4)), surface(L), surface([...L].reverse())], [12, 6, 6]);
  equal(bounds(L), { left: 0, top: 0, right: 4, bottom: 3 });
});
await test('a point is inside an outline or not, even in a hollow', () => {
  equal([[0.5, 2.5], [3, 0.5], [3, 2], [-1, 0.5], [5, 0.5]].map((point) => inside(point, L)), [true, true, false, false, false]);
});
await test('the closest place of an edge never goes beyond its ends', () => {
  const edge = [[0, 0], [10, 0]];
  equal([project([3, 4], edge), project([-3, 4], edge), project([12, 0], edge)], [{ at: 0.3, away: 4 }, { at: 0, away: 5 }, { at: 1, away: 2 }]);
  equal(project([3, 4], [[0, 0], [0, 0]]), { at: 0, away: 5 });
  equal([along(edge, 0.25), angle(edge), angle([[0, 0], [0, 2]])], [[2.5, 0], 0, 90]);
  equal(edges(L).length, 6);
});
await test('a name is written in the middle, or where there is room', () => {
  equal(clearest(rectangle(0, 0, 4, 2)), [2, 1]);
  const [x] = clearest(rectangle(0, 0, 8, 4), [rectangle(1, 0, 7, 4)]);
  equal(x < 1, true);
  const [, y] = clearest(rectangle(0, 0, 4, 8), [], [[2, 4]]);
  equal(Math.abs(y - 4) >= 1, true);
  equal(clearest(rectangle(0, 0, 2, 2), [rectangle(-1, -1, 4, 4)]), null);
});
await test('no useless digits are saved', () => equal([rounded(1.23456), rounded(-0.0001), Object.is(rounded(-0.0001), 0)], [1.235, 0, true]));
