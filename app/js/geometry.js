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

// The smallest side of what an outline takes.
/** @param {Point[]} points */
export const narrow = (points) => { const { left, top, right, bottom } = bounds(points); return Math.min(right - left, bottom - top); };

/** @type {(x: number, y: number, width: number, height: number) => Point[]} */
export const rectangle = (x, y, width, height) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];

/** @type {(point: Point, points: Point[]) => boolean} */
export const inside = ([x, y], points) => edges(points)
  .filter(([[a, b], [u, v]]) => (b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a).length % 2 === 1;

// A point well inside an outline: the mean of its corners, or the farthest from the walls when it is not inside, as in an L.
/** @type {(points: Point[]) => Point} */
export function heart(points) {
  /** @type {Point} */
  const mean = [points.reduce((sum, [x]) => sum + x, 0) / points.length, points.reduce((sum, [, y]) => sum + y, 0) / points.length];
  if (inside(mean, points)) return mean;
  const { left, top, right, bottom } = bounds(points);
  const steps = Array.from({ length: 19 }, (_, i) => (i + 1) / 20);
  const found = steps.flatMap((x) => steps.map((y) => /** @type {Point} */ ([left + (right - left) * x, top + (bottom - top) * y]))).filter((point) => inside(point, points))
    .map((point) => ({ point, away: Math.min(...edges(points).map((edge) => project(point, edge).away)) }));
  return found.reduce((best, one) => (one.away > best.away ? one : best), { point: mean, away: 0 }).point;
}

// The place of the edge that is the closest to a point: "at" goes from 0 to 1 along it.
/** @type {(point: Point, edge: [Point, Point]) => { at: number, away: number }} */
export function project(point, [[a, b], [u, v]]) {
  const length = (u - a) ** 2 + (v - b) ** 2;
  const at = length ? Math.max(0, Math.min(1, ((point[0] - a) * (u - a) + (point[1] - b) * (v - b)) / length)) : 0;
  return { at, away: distance(point, along([[a, b], [u, v]], at)) };
}

/** @type {(edge: [Point, Point], at: number) => Point} */
export const along = ([[a, b], [u, v]], at) => [a + (u - a) * at, b + (v - b) * at];

// What a line takes once it is as wide as told: four corners for each of its sides, in the order of "edges", cut where it turns so that the sides meet. The first
// two go along it, on its left, and the others come back.
/** @type {(points: Point[], wide: number) => Point[][]} */
export function banded(points, wide) {
  const ways = points.slice(1).map(([u, v], i) => { const [x, y] = points[i]; const long = distance([x, y], [u, v]) || 1; return [(u - x) / long, (v - y) / long]; });
  const closed = points.length > 3 && distance(points[0], points[points.length - 1]) < 0.01;
  const offs = points.map((_, i) => {
    const [before, after] = [ways[i - 1] ?? (closed ? ways[ways.length - 1] : ways[0]), ways[i] ?? (closed ? ways[0] : ways[ways.length - 1])];
    const [x, y] = [-(before[1] + after[1]), before[0] + after[0]];
    const long = Math.hypot(x, y); // 2 straight on, and 0 when it comes back on itself
    const far = wide / Math.max(0.8, long) / (long || 1); // not too far in a sharp corner
    return long < 0.01 ? [(-after[1] * wide) / 2, (after[0] * wide) / 2] : [x * far, y * far];
  });
  const at = (/** @type {number} */ i, /** @type {number} */ side) => /** @type {Point} */ ([points[i][0] + offs[i][0] * side, points[i][1] + offs[i][1] * side]);
  return ways.map((_, i) => [at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)]);
}

// In degrees.
/** @type {(edge: [Point, Point]) => number} */
export const angle = ([[a, b], [u, v]]) => (Math.atan2(v - b, u - a) * 180) / Math.PI;

// Around a point, to the right.
/** @type {(points: Point[], degrees: number, center?: Point) => Point[]} */
export function turned(points, degrees, [u, v] = [0, 0]) {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return points.map(([x, y]) => [u + (x - u) * cos - (y - v) * sin, v + (x - u) * sin + (y - v) * cos]);
}

// How much an outline is turned, from -45 to 45 degrees: the direction of most of its edges, or one at a right angle to it.
/** @param {Point[]} points */
export function direction(points) {
  const sides = edges(points).map((edge) => ({ long: distance(...edge), turn: angle(edge) - 90 * Math.round(angle(edge) / 90) }));
  const same = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b - 90 * Math.round((a - b) / 90)) < 0.5;
  const found = sides.map(({ long, turn }) => ({ long, turn, total: sides.reduce((sum, side) => sum + (same(side.turn, turn) ? side.long : 0), 0) }));
  const most = Math.max(...found.map(({ total }) => total)) - 0.01;
  // The longest edge is the most precise. If several directions are as good, the one closest to upright.
  const [{ turn }] = found.filter(({ total }) => total >= most).sort((a, b) => (same(a.turn, b.turn) ? b.long - a.long : Math.abs(a.turn) - Math.abs(b.turn)));
  return Math.abs(turn) < 0.05 ? 0 : turn;
}

// The size of an outline along its own sides, even when it is turned.
/** @param {Point[]} points */
export function measured(points) {
  const turn = direction(points);
  const { left, top, right, bottom } = bounds(turned(points, -turn));
  return { turn, left, top, width: right - left, height: bottom - top };
}

const turnOf = (/** @type {number} */ degrees) => ((degrees % 360) + 360) % 360;

// A side: its length, and the angle inside the outline with the side before it, in degrees.
/** @type {(points: Point[], i: number) => { length: number, corner: number }} */
export function sideOf(points, i) {
  const edge = edges(points)[i];
  const before = points.at(i - 1) ?? edge[0];
  return { length: distance(...edge), corner: turnOf(way(points) * (angle([edge[0], before]) - angle(edge))) };
}
// 1 if the corners are listed to the right around the outline, or -1.
const way = (/** @type {Point[]} */ points) => (edges(points).reduce((sum, [[x, y], [u, v]]) => sum + x * v - u * y, 0) < 0 ? -1 : 1);

// The outline with another length for a side: its start stays in place. The side after the next one follows if it is parallel, so that a rectangle stays one.
/** @type {(points: Point[], i: number, length: number) => Point[]} */
export function withLength(points, i, length) {
  const sides = edges(points);
  const [start, end] = sides[i];
  const now = distance(start, end);
  const [right, down] = [((end[0] - start[0]) * (length - now)) / now, ((end[1] - start[1]) * (length - now)) / now];
  const [next, after] = [(i + 1) % points.length, (i + 2) % points.length];
  const apart = turnOf(angle(sides[after]) - angle(sides[i])) % 180;
  const both = points.length > 3 && Math.min(apart, 180 - apart) < 0.5;
  return points.map(([x, y], j) => (j === next || (both && j === after) ? [x + right, y + down] : [x, y]));
}

// The outline with another angle between a side and the one before it: only the end of the side moves.
/** @type {(points: Point[], i: number, corner: number) => Point[]} */
export function withCorner(points, i, corner) {
  const [start, end] = edges(points)[i];
  const [moved] = turned([end], way(points) * (sideOf(points, i).corner - corner), start);
  return points.map((point, j) => (j === (i + 1) % points.length ? moved : point));
}

// The outline that a line draws when it comes back to where it starts, or null.
/** @type {(line: Point[]) => Point[] | null} */
export const ringOf = (line) => (line.length > 3 && distance(line[0], line[line.length - 1]) < 0.002 ? line.slice(0, -1) : null);
/** @type {(line: Point[], change: (outline: Point[]) => Point[], other: (line: Point[]) => Point[]) => Point[]} changed like an outline if it is one, which stays one */
export function asRing(line, change, other) {
  const ring = ringOf(line);
  if (!ring) return other(line);
  const next = change(ring);
  return [...next, next[0]];
}

// A side of a line: its length, and the angle with the side before it, from 0 to 180 degrees, or inside what it goes around. The first one has none.
/** @type {(line: Point[], i: number) => { length: number, corner?: number }} */
export function spanOf(line, i) {
  const ring = ringOf(line);
  if (ring) return sideOf(ring, i);
  const length = distance(line[i], line[i + 1]);
  if (!i) return { length };
  const corner = turnOf(angle([line[i], line[i + 1]]) - angle([line[i], line[i - 1]]));
  return { length, corner: Math.min(corner, 360 - corner) };
}
// What comes after the side follows, without changing. It still turns to the same hand.
/** @type {(line: Point[], i: number, length: number) => Point[]} */
export const withSpan = (line, i, length) => asRing(line, (ring) => withLength(ring, i, length), () => {
  const [x, y] = along([line[i], line[i + 1]], length / distance(line[i], line[i + 1]));
  return line.map(([u, v], j) => (j > i ? [u + x - line[i + 1][0], v + y - line[i + 1][1]] : [u, v]));
});
/** @type {(line: Point[], i: number, corner: number) => Point[]} */
export const withBend = (line, i, corner) => asRing(line, (ring) => withCorner(ring, i, corner), () => {
  const now = turnOf(angle([line[i], line[i + 1]]) - angle([line[i], line[i - 1]]));
  return [...line.slice(0, i + 1), ...turned(line.slice(i + 1), (now <= 180 ? corner : 360 - corner) - now, line[i])];
});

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

/** @type {(a: Box, b: Box) => boolean} */
export const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Whether an edge goes through a box: what is left of it once cut by each side.
/** @type {(box: Box, edge: [Point, Point]) => boolean} */
export function crossed({ left, top, right, bottom }, [[x, y], [u, v]]) {
  let [from, to] = [0, 1];
  for (const [start, by, least, most] of [[x, u - x, left, right], [y, v - y, top, bottom]]) {
    if (!by) {
      if (start <= least || start >= most) return false;
    } else {
      const [one, other] = [(least - start) / by, (most - start) / by];
      [from, to] = [Math.max(from, Math.min(one, other)), Math.min(to, Math.max(one, other))];
    }
  }
  return from < to;
}

// Points that are too close to be shown apart, as lists of their places in the list. "small" ones can be closer to each other.
/** @type {(points: { at: Point, small: boolean }[], apart: number, closer: number) => number[][]} */
export function clustered(points, apart, closer) {
  const groups = points.map(({ at, small }, i) => ({ at, small, all: [i] }));
  for (;;) {
    let [least, one, other] = [Infinity, 0, 0];
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const away = distance(groups[i].at, groups[j].at) / (groups[i].small && groups[j].small ? closer : apart);
        if (away < 1 && away < least) [least, one, other] = [away, i, j];
      }
    }
    if (least === Infinity) return groups.map(({ all }) => all);
    const [gone] = groups.splice(other, 1);
    const into = groups[one];
    const part = gone.all.length / (gone.all.length + into.all.length);
    groups[one] = { at: along([into.at, gone.at], part), small: false, all: [...into.all, ...gone.all] };
  }
}
