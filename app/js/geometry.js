// Points and outlines, seen from above: x goes to the right and y down, in meters. An outline is a list of points, closed.

/** @type {(point: Point, other: Point) => number} */
export const distance = ([x, y], [u, v]) => Math.hypot(u - x, v - y);

// To the millimeter: more would only be noise in the saved data.
/** @param {number} value */
export const rounded = (value) => Math.round(value * 1000) / 1000 || 0;

/** @type {(points: Point[]) => [Point, Point][]} */
export const edges = (points) => points.map((point, i) => [point, points[(i + 1) % points.length]]);

/** @param {Point[]} points */
export const surface = (points) => Math.abs(edges(points).reduce((sum, [[x, y], [u, v]]) => sum + x * v - u * y, 0) / 2);

/**
 * @param {Point[]} points
 * @returns {Box}
 */
export function bounds(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

/** @type {(x: number, y: number, width: number, height: number) => Point[]} */
export const rectangle = (x, y, width, height) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];

/** @type {(point: Point, points: Point[]) => boolean} */
export const inside = ([x, y], points) => edges(points)
  .filter(([[a, b], [u, v]]) => (b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a).length % 2 === 1;

// The place of the edge that is the closest to a point: "at" goes from 0 to 1 along it.
/** @type {(point: Point, edge: [Point, Point]) => { at: number, away: number }} */
export function project(point, [[a, b], [u, v]]) {
  const length = (u - a) ** 2 + (v - b) ** 2;
  const at = length ? Math.max(0, Math.min(1, ((point[0] - a) * (u - a) + (point[1] - b) * (v - b)) / length)) : 0;
  return { at, away: distance(point, along([[a, b], [u, v]], at)) };
}

/** @type {(edge: [Point, Point], at: number) => Point} */
export const along = ([[a, b], [u, v]], at) => [a + (u - a) * at, b + (v - b) * at];

// In degrees.
/** @type {(edge: [Point, Point]) => number} */
export const angle = ([[a, b], [u, v]]) => (Math.atan2(v - b, u - a) * 180) / Math.PI;

/** @type {(point: Point, points: Point[]) => number} */
const gap = (point, points) => Math.min(...edges(points).map((edge) => project(point, edge).away));

// Where to write the name of an outline: far from its edges, out of what is drawn over it, and away from some points.
/** @type {(points: Point[], over: Point[][], avoided: Point[]) => Point | null} */
export function clearest(points, over = [], avoided = []) {
  const { left, top, right, bottom } = bounds(points);
  /** @type {Point | null} */
  let best = null;
  let room = 0;
  const STEPS = 16; // an even number: the middle is tried
  for (let i = 1; i < STEPS; i++) {
    for (let j = 1; j < STEPS; j++) {
      /** @type {Point} */
      const point = [left + ((right - left) * i) / STEPS, top + ((bottom - top) * j) / STEPS];
      if (!inside(point, points) || over.some((other) => inside(point, other))) continue;
      const middle = i === STEPS / 2 && j === STEPS / 2 ? 1.25 : 1; // preferred, unless it is much worse
      const free = middle * Math.min(gap(point, points), ...over.map((other) => gap(point, other)), ...avoided.map((other) => distance(point, other)));
      if (free > room) { room = free; best = point; }
    }
  }
  return best;
}
