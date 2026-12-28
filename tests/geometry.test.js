// Points and outlines.
import { along, angle, bounds, clearest, clustered, crossed, direction, edges, heart, inside, measured, overlap, project, rectangle, rounded, sideOf, surface, turned, withCorner, withLength } from '../app/js/geometry.js';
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
await test('the direction of an outline is the one of most of its edges', () => {
  const of = (points) => Math.round(direction(points) * 10) / 10;
  const box = rectangle(0, 0, 4, 2);
  equal([0, 10, 45, 80, 90, -30, 200].map((degrees) => Math.abs(of(turned(box, degrees, [5, 5])))), [0, 10, 45, 10, 0, 30, 20]);
  equal([of(turned(box, 10)), of(turned(box, 80)), of(turned(box, -30))], [10, -10, -30]);
  equal(of([[0, 0], [4, 0], [0, 3]]), 0); // the two short sides count more than the long one
  const far = 1 + Math.SQRT2;
  equal(of([[1, 0], [far, 0], [far + 1, 1], [far + 1, far], [far, far + 1], [1, far + 1], [0, far], [0, 1]]), 0); // eight equal sides: upright
  const { width, height } = measured(turned(box, 25));
  equal([width, height].map((value) => Math.round(value * 1000) / 1000), [4, 2]);
});
await test('the sides of an outline are measured and changed, whichever way its corners are listed', () => {
  const near = (points) => points.map((point) => point.map((value) => Math.round(value * 1000) / 1000 || 0));
  const box = rectangle(0, 0, 4, 3);
  const back = [...box].reverse(); // from the bottom left corner to the bottom right one
  equal([sideOf(box, 0), sideOf(back, 0), sideOf(box, 3)], [{ length: 4, corner: 90 }, { length: 4, corner: 90 }, { length: 3, corner: 90 }]);
  const corner = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
  equal(corner.map((_, i) => sideOf(corner, i).corner), [90, 90, 90, 270, 90, 90]);
  // An "L" keeps its right angles, and a rectangle too, even turned.
  equal(near(withLength(corner, 0, 5)), [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]]);
  equal(near(withLength(box, 3, 5)), [[0, -2], [4, -2], [4, 3], [0, 3]]);
  const wide = withLength(turned(box, 30), 0, 6);
  equal(near(turned(wide, -30)), rectangle(0, 0, 6, 3));
  // Only the end moves when the sides are not parallel.
  equal(near(withLength([[0, 0], [4, 0], [0, 3]], 0, 2)), [[0, 0], [2, 0], [0, 3]]);
  equal(near(withLength([[0, 0], [4, 0], [3, 3], [0, 4]], 0, 2)), [[0, 0], [2, 0], [3, 3], [0, 4]]);
  for (const points of [box, back]) {
    for (const wanted of [60, 120, 45.5]) {
      const next = withCorner(points, 1, wanted);
      equal([Math.round(sideOf(next, 1).corner * 1000) / 1000, Math.round(sideOf(next, 1).length * 1000) / 1000], [wanted, 3]);
      equal(next.filter((point, i) => point.join() === points[i].join()).length, 3);
    }
  }
});
await test('boxes that touch do not overlap, and an edge crosses a box or not', () => {
  const box = { left: 0, top: 0, right: 4, bottom: 2 };
  const moved = (x, y) => ({ left: x, top: y, right: x + 4, bottom: y + 2 });
  equal([[1, 1], [-3, -1], [4, 0], [0, 2], [5, 1]].map(([x, y]) => overlap(box, moved(x, y))), [true, true, false, false, false]);
  const edge = [
    [[-1, 1], [5, 1]], [[2, -1], [2, 3]], [[1, 1], [2, 1]], [[-1, -1], [5, 3]], [[1, 1], [9, 9]], // through it, or in it
    [[-1, 2], [5, 2]], [[0, -1], [0, 3]], [[5, 1], [9, 1]], [[-1, 1], [1, 4]], [[2, 3], [2, 9]], // along it, or beside it
  ];
  equal(edge.map((one) => crossed(box, one)), [true, true, true, true, true, false, false, false, false, false]);
});
await test('points that are too close are together', () => {
  const at = (...points) => points.map(([x, y, small = false]) => ({ at: [x, y], small }));
  equal(clustered([], 10, 5), []);
  equal(clustered(at([0, 0], [20, 0], [0, 10]), 10, 5), [[0], [1], [2]]);
  equal(clustered(at([0, 0], [30, 0], [0, 0], [31, 2]), 10, 5), [[0, 2], [1, 3]]);
  // Small ones can be closer, but not to a larger one, nor once they are together.
  equal(clustered(at([0, 0, true], [7, 0, true]), 10, 5), [[0], [1]]);
  equal(clustered(at([0, 0, true], [7, 0]), 10, 5), [[0, 1]]);
  equal(clustered(at([0, 0, true], [4, 0, true], [11, 0, true]), 10, 5), [[0, 1, 2]]);
  // The closest ones first: the others can then be far enough.
  equal(clustered(at([0, 0], [9, 0], [11, 0]), 9.5, 5), [[0], [1, 2]]);
});
await test('a point well inside an outline, even in an L', () => {
  equal(heart(rectangle(0, 0, 4, 2)), [2, 1]);
  const corner = [[0, 0], [10, 0], [10, 1], [1, 1], [1, 10], [0, 10]];
  equal(inside(heart(corner), corner), true);
});
