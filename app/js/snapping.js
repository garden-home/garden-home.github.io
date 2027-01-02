// Where what is moved with a finger is put: in line with what is there, or at a right angle. "reach" is how far it is drawn, in meters.
import { along, angle, asRing, direction, distance, edges, project, turned } from './geometry.js';

const tenth = (/** @type {number} */ value) => Math.round(value * 10) / 10;
/** @type {(from: Point, to: Point) => Point} */
const unit = (from, to) => { const long = distance(from, to) || 1; return [(to[0] - from[0]) / long, (to[1] - from[1]) / long]; };
/** @type {([x, y]: Point, [u, v]: Point) => number} */
const cross = ([x, y], [u, v]) => x * v - y * u;
const isUpright = (/** @type {number} */ degrees) => Math.abs(degrees - 90 * Math.round(degrees / 90)) < 0.05;

// How much to move an outline, wanted to go by "move", so that one of its corners is in line with one of the others, across and down.
// Without any, its first corner goes to the nearest 10 cm. A turned outline is first put along those turned the same way.
/** @type {(points: Point[], move: Point, others: Point[][], reach: number) => { move: Point, guides: [number, number][] }} */
export function aligned(points, move, others, reach) {
  const line = (/** @type {Point[]} */ moving, /** @type {Point[]} */ fixed, /** @type {Point} */ wanted) => [0, 1].map((axis) => {
    let best = { by: wanted[axis], away: reach, at: NaN };
    for (const corner of moving) {
      for (const other of fixed) {
        const by = other[axis] - corner[axis];
        if (Math.abs(by - wanted[axis]) < best.away) best = { by, away: Math.abs(by - wanted[axis]), at: other[axis] };
      }
    }
    return best;
  });
  const turn = direction(points);
  if (turn) {
    const same = others.filter((other) => Math.abs(direction(other) - turn) < 0.1);
    const flat = (/** @type {Point[]} */ some) => turned(some, -turn);
    const found = line(flat(points), same.flatMap(flat), flat([move])[0]);
    if (found.some(({ at }) => !Number.isNaN(at))) return { move: turned([[found[0].by, found[1].by]], turn)[0], guides: [] };
  }
  const found = line(points, others.flat(), move);
  const [right, down] = found.map(({ by, at }, axis) => (Number.isNaN(at) ? tenth(points[0][axis] + by) - points[0][axis] : by));
  return { move: [right, down], guides: found.flatMap(({ at }, axis) => (Number.isNaN(at) ? [] : [/** @type {[number, number]} */ ([axis, at])])) };
}

// Where a corner goes so that angles are right: the one with each side beside it, if possible both, or its own one.
// "snap" puts a point in line with what is there. The rays are the sides at a right angle.
/** @type {(points: Point[], i: number, to: Point, reach: number, snap: (point: Point) => Point, open?: boolean) => { point: Point, rays: [Point, Point][] }} "open" for a line, whose ends have a single side */
export function squared(points, i, to, reach, snap, open = false) {
  const at = (/** @type {number} */ j) => (open ? points[i + j] : points[(i + j + points.length) % points.length]); // none beyond an end
  const [before, after] = [at(-1), at(1)];
  for (const end of [before, after]) if (end && distance(to, end) < reach) return { point: end, rays: [] }; // the two become one
  // The lines on which the angle at each end is right.
  const lines = points.length < 4 && !open ? [] : [[before, at(-2)], [after, at(2)]].filter(([end, far]) => end && far && distance(end, far) > 0.01)
    .map(([end, far]) => { const [x, y] = unit(end, far); return { end, way: /** @type {Point} */ ([-y, x]) }; });
  const off = (/** @type {{ end: Point, way: Point }} */ { end, way }) => Math.abs(cross(way, [to[0] - end[0], to[1] - end[1]]));
  const near = lines.filter((line) => off(line) < reach).sort((a, b) => off(a) - off(b));
  if (near.length === 2) {
    const [{ end, way }, other] = near;
    const slope = cross(way, other.way);
    if (Math.abs(slope) > 0.2) {
      const far = cross([other.end[0] - end[0], other.end[1] - end[1]], other.way) / slope;
      const point = /** @type {Point} */ ([end[0] + way[0] * far, end[1] + way[1] * far]);
      return { point, rays: [[before, point], [after, point]] };
    }
  }
  if (near.length) {
    const [{ end, way }] = near;
    const far = way[0] * (to[0] - end[0]) + way[1] * (to[1] - end[1]);
    const on = (/** @type {number} */ long) => /** @type {Point} */ ([end[0] + way[0] * long, end[1] + way[1] * long]);
    const degrees = angle([[0, 0], way]);
    let point = on(tenth(far));
    if (isUpright(degrees)) { // the other coordinate is still put in line
      const free = snap(on(far));
      point = Math.abs(way[0]) > 0.5 ? [free[0], end[1]] : [end[0], free[1]];
    }
    return { point, rays: [[end, point]] };
  }
  if (!before || !after) return { point: snap(to), rays: [] };
  // Its own angle is right anywhere on the circle that goes through both ends.
  const middle = along([before, after], 0.5);
  const radius = distance(before, after) / 2;
  if (Math.abs(distance(middle, to) - radius) < reach) {
    const [x, y] = unit(middle, to);
    const point = /** @type {Point} */ ([middle[0] + x * radius, middle[1] + y * radius]);
    return { point, rays: [[before, point], [after, point]] };
  }
  return { point: snap(to), rays: [] };
}

// The direction in which a side is pushed: at a right angle to it.
/** @type {(edge: [Point, Point]) => Point} */
export function across([start, end]) {
  const [x, y] = unit(start, end);
  return [-y, x];
}

// The outline with a side pushed by some meters. Its ends slide along the sides beside it, which keep their direction.
/** @type {(points: Point[], i: number, by: number, open?: boolean) => Point[]} "open" for a line: nothing is beside its first and last sides */
export function pushed(points, i, by, open = false) {
  const n = points.length;
  const [a, b] = [i, (i + 1) % n];
  const [x, y] = across([points[a], points[b]]);
  const slide = (/** @type {Point} */ end, /** @type {Point | null} */ far) => {
    if (!far) return /** @type {Point} */ ([end[0] + x * by, end[1] + y * by]);
    const [u, v] = unit(far, end);
    const slope = u * x + v * y;
    // Nearly in line with the side: it could not follow, and a new corner would be needed. The end moves straight instead.
    return /** @type {Point} */ (Math.abs(slope) < 0.2 ? [end[0] + x * by, end[1] + y * by] : [end[0] + (u * by) / slope, end[1] + (v * by) / slope]);
  };
  const [first, second] = [slide(points[a], open && !i ? null : points[(i - 1 + n) % n]), slide(points[b], open && i + 2 >= n ? null : points[(i + 2) % n])];
  return points.map((point, j) => (j === a ? first : j === b ? second : point));
}

/** @type {(line: Point[], i: number, by: number) => Point[]} the same for a side of a fence */
export const pushedSpan = (line, i, by) => asRing(line, (ring) => pushed(ring, i, by), () => pushed(line, i, by, true));

// How far to push a side: in line with a corner that is there, or to the nearest 10 cm.
/** @type {(edge: [Point, Point], by: number, others: Point[][], reach: number) => { by: number, guides: [number, number][] }} */
export function pushedTo(edge, by, others, reach) {
  const [x, y] = across(edge);
  const place = ([u, v] = edge[0]) => u * x + v * y;
  const now = place();
  const near = others.flat().map(place).sort((a, b) => Math.abs(a - now - by) - Math.abs(b - now - by))[0];
  const upright = isUpright(angle(edge));
  if (near !== undefined && Math.abs(near - now - by) < reach) return { by: near - now, guides: upright ? [Math.abs(x) > 0.5 ? [0, near * Math.sign(x)] : [1, near * Math.sign(y)]] : [] };
  return { by: upright ? tenth(now + by) - now : tenth(by), guides: [] };
}

// The free space between two outlines: none if they cross.
/** @type {(points: Point[], others: Point[]) => number} */
export function between(points, others) {
  const side = (/** @type {[Point, Point]} */ [a, b], /** @type {Point} */ point) => Math.sign(cross([b[0] - a[0], b[1] - a[1]], [point[0] - a[0], point[1] - a[1]]));
  const [some, more] = [edges(points), edges(others)];
  if (some.some((one) => more.some((two) => side(one, two[0]) * side(one, two[1]) < 0 && side(two, one[0]) * side(two, one[1]) < 0))) return 0;
  return Math.min(...points.flatMap((point) => more.map((edge) => project(point, edge).away)), ...others.flatMap((point) => some.map((edge) => project(point, edge).away)));
}
