// Finds the rooms enclosed by lines that are drawn one by one, in meters. A wall can be a single line, or have two sides.
import { AppError } from './errors.js';
import { along, clearest, distance, edges, inside, project, surface } from './geometry.js';

/** @typedef {[Point, Point]} Segment */

const SAME = 0.01; // meters: closer than that, two points are one
const SMALLEST = 0.5; // m²: of a room
const NARROWEST = 0.42; // meters: narrower than that, it is the inside of a wall
const THICKEST = 0.6; // meters: what is left between an outline and the rooms in it, when it is only walls
const MOST = 5000; // lines
const CROSSINGS = 100000;

// How wide a long strip is.
/** @type {(area: number, around: number) => number} */
const width = (area, around) => (2 * area) / around;
/** @param {Point[]} points */
const around = (points) => edges(points).reduce((sum, edge) => sum + distance(...edge), 0);
/** @param {Point[]} points */
const signed = (points) => edges(points).reduce((sum, [[x, y], [u, v]]) => sum + x * v - u * y, 0) / 2;

// The place where two lines cross, or null.
/** @type {(one: Segment, other: Segment) => Point | null} */
export function crossing([[a, b], [c, d]], [[e, f], [g, h]]) {
  const slope = (c - a) * (h - f) - (d - b) * (g - e);
  if (Math.abs(slope) < 1e-12) return null;
  const at = ((e - a) * (h - f) - (f - b) * (g - e)) / slope;
  const other = ((e - a) * (d - b) - (f - b) * (c - a)) / slope;
  return at >= 0 && at <= 1 && other >= 0 && other <= 1 ? along([[a, b], [c, d]], at) : null;
}

// Each line is cut where another one touches it. The answer is a map: a point -> those it is linked to.
/** @param {Segment[]} segments */
function network(segments) {
  if (segments.length > MOST) throw new AppError('planTooLarge');
  /** @type {Point[][]} */
  const cuts = segments.map((segment) => [...segment]);
  const boxes = segments.map(([[a, b], [u, v]]) => [Math.min(a, u) - SAME, Math.min(b, v) - SAME, Math.max(a, u) + SAME, Math.max(b, v) + SAME]);
  let count = 0;
  segments.forEach((one, i) => {
    for (let j = i + 1; j < segments.length; j++) {
      const [box, next, other] = [boxes[i], boxes[j], segments[j]];
      if (box[0] > next[2] || next[0] > box[2] || box[1] > next[3] || next[1] > box[3]) continue;
      if (++count > CROSSINGS) throw new AppError('planTooLarge');
      cuts[i].push(...other.filter((point) => project(point, one).away <= SAME));
      cuts[j].push(...one.filter((point) => project(point, other).away <= SAME));
      const point = crossing(one, other);
      if (point) { cuts[i].push(point); cuts[j].push(point); }
    }
  });

  /** @type {Point[]} */
  const points = [];
  /** @type {Map<string, number[]>} */
  const cells = new Map(); // the points of each square, to find those that are close
  const numberOf = (/** @type {Point} */ point) => {
    const [column, line] = point.map((value) => Math.floor(value / SAME));
    for (let i = column - 1; i <= column + 1; i++) {
      for (let j = line - 1; j <= line + 1; j++) {
        const same = cells.get(`${i} ${j}`)?.find((other) => distance(points[other], point) <= SAME);
        if (same !== undefined) return same;
      }
    }
    const cell = `${column} ${line}`;
    cells.set(cell, [...(cells.get(cell) ?? []), points.length]);
    return points.push(point) - 1;
  };
  /** @type {Map<number, Set<number>>} */
  const links = new Map();
  const link = (/** @type {number} */ from, /** @type {number} */ to) => { links.set(from, (links.get(from) ?? new Set()).add(to)); };
  segments.forEach((segment, i) => {
    const sorted = cuts[i].map((point) => ({ point, ...project(point, segment) })).sort((a, b) => a.at - b.at).map(({ point }) => numberOf(point));
    sorted.slice(1).forEach((to, k) => { if (to !== sorted[k]) { link(sorted[k], to); link(to, sorted[k]); } });
  });
  return { points, links };
}

// Follows the lines, always turning to the same side: each way around is one side of them.
/** @param {{ points: Point[], links: Map<number, Set<number>> }} network */
function ways({ points, links }) {
  /** @type {Map<number, number[]>} */
  const sorted = new Map([...links].map(([from, others]) => {
    const direction = (/** @type {number} */ to) => Math.atan2(points[to][1] - points[from][1], points[to][0] - points[from][0]);
    return [from, [...others].sort((a, b) => direction(a) - direction(b))];
  }));
  const done = new Set();
  /** @type {number[][]} */
  const found = [];
  for (const [start, others] of sorted) {
    for (const first of others) {
      /** @type {number[]} */
      const way = [];
      for (let [from, to] = [start, first]; !done.has(`${from} ${to}`);) {
        done.add(`${from} ${to}`);
        way.push(from);
        const next = sorted.get(to) ?? [];
        [from, to] = [to, next[(next.indexOf(from) + next.length - 1) % next.length]];
      }
      if (way.length) found.push(way);
    }
  }
  return found;
}

// Without the points that are in the middle of a straight wall.
/** @param {Point[]} points */
function straightened(points) {
  const kept = [...points];
  for (let i = 0; i < kept.length && kept.length > 3;) {
    const [before, after] = [kept[(i || kept.length) - 1], kept[(i + 1) % kept.length]];
    if (project(kept[i], [before, after]).away < SAME) { kept.splice(i, 1); i = Math.max(0, i - 1); } else i++;
  }
  return kept;
}

/**
 * The outlines of the rooms, without the insides of the walls, the outline of the whole house, or what stands in a room.
 * @param {Segment[]} segments
 * @returns {Point[][]}
 */
export function enclosed(segments) {
  const net = network(segments);
  // A line with the same way on both sides encloses nothing: a wall that stops in a room, or that only links two others.
  for (const way of ways(net)) {
    const steps = new Set(way.map((from, i) => `${from} ${way[(i + 1) % way.length]}`));
    way.forEach((from, i) => {
      const to = way[(i + 1) % way.length];
      if (steps.has(`${to} ${from}`)) { net.links.get(from)?.delete(to); net.links.get(to)?.delete(from); }
    });
  }
  const outlines = ways(net).map((way) => way.map((i) => net.points[i])).filter((points) => signed(points) > 0).map(straightened)
    .filter((points) => surface(points) >= SMALLEST && width(surface(points), around(points)) >= NARROWEST)
    .sort((a, b) => surface(a) - surface(b));

  /** @type {{ points: Point[], middle: Point }[]} */
  let rooms = [];
  for (const points of outlines) {
    const within = rooms.filter(({ middle }) => inside(middle, points));
    const left = surface(points) - within.reduce((sum, room) => sum + surface(room.points), 0);
    if (within.length && width(left, around(points) + within.reduce((sum, room) => sum + around(room.points), 0)) < THICKEST) continue; // only walls around them
    const middle = clearest(points, [], []);
    if (!middle) continue;
    rooms = [...rooms.filter((room) => !within.includes(room)), { points, middle }];
  }
  return rooms.map(({ points }) => points);
}
