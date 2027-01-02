// The roofs: their slopes, seen from above, and how high each point of them is over their edge. Nothing else is saved than their outline, their form, their slope
// and the side their water goes to.
import { along, angle, bounds, distance, edges, heart, measured, project, rounded, turned } from './geometry.js';

export const FORMS = ['gable', 'hip', 'shed', 'flat']; // stored values: two slopes, four, one, or none
export const SLOPE = 35; // degrees: the usual one
export const STEEPEST = 75;

// One that is missing, or that only a newer version knows, is flat.
/** @type {(shape: Pick<Shape, 'roof'>) => { form: string, slope: number, side: number }} */
export function roofOf({ roof }) {
  const form = roof && FORMS.includes(roof.form) ? roof.form : 'flat';
  return { form, slope: form === 'flat' ? 0 : Math.min(STEEPEST, Math.max(0, roof?.slope ?? SLOPE)), side: (((roof?.side ?? 0) % 4) + 4) % 4 };
}

// How far a point is from each side of the rectangle around the outline: the top, the right, the bottom and the left one, when it is upright.
/** @type {(points: Point[]) => ((point: Point) => number)[]} */
function depthsOf(points) {
  const { turn, left, top, width, height } = measured(points);
  const upright = (/** @type {Point} */ point) => turned([point], -turn)[0];
  return [(point) => upright(point)[1] - top, (point) => left + width - upright(point)[0], (point) => top + height - upright(point)[1], (point) => upright(point)[0] - left];
}
// The sides from which a roof goes up: the water goes down to them.
/** @type {(shape: Pick<Shape, 'roof'>) => number[]} */
function lowOf(shape) {
  const { form, side } = roofOf(shape);
  return form === 'hip' ? [0, 1, 2, 3] : form === 'gable' ? [side, (side + 2) % 4] : form === 'shed' ? [side] : [];
}
/** @type {(shape: Shape) => ((point: Point) => number)[]} */
function lowSides(shape) {
  const all = depthsOf(shape.points);
  return lowOf(shape).map((i) => all[i]);
}
// The sides of the rectangle around an outline, in the same order.
/** @type {(points: Point[]) => [Point, Point][]} */
function sidesAround(points) {
  const { turn, left, top, width, height } = measured(points);
  return edges(turned([[left, top], [left + width, top], [left + width, top + height], [left, top + height]], turn));
}

// In meters, over the edge of the roof.
/** @type {(shape: Shape, point: Point) => number} */
export const heightAt = (shape, point) => {
  const sides = lowSides(shape);
  return sides.length ? Math.max(0, Math.min(...sides.map((depth) => depth(point)))) * Math.tan((roofOf(shape).slope * Math.PI) / 180) : 0;
};

// What is left of an outline where something that changes evenly is above zero.
/** @type {(points: Point[], value: (point: Point) => number) => Point[]} */
const cut = (points, value) => edges(points).flatMap(([from, to]) => {
  const [a, b] = [value(from), value(to)];
  const on = a / (a - b);
  return [...(a >= 0 ? [from] : []), ...((a > 0 && b < 0) || (a < 0 && b > 0) ? [/** @type {Point} */ ([from[0] + (to[0] - from[0]) * on, from[1] + (to[1] - from[1]) * on])] : [])];
});

// Each slope, seen from above: where its side is the closest one.
/** @type {(shape: Shape) => Point[][]} */
export function slopesOf(shape) {
  const sides = lowSides(shape);
  if (!sides.length) return [shape.points];
  return sides.map((depth) => sides.filter((other) => other !== depth).reduce((points, other) => cut(points, (point) => rounded(other(point) - depth(point))), shape.points))
    .filter((points) => points.length > 2 && bounds(points).right - bounds(points).left + bounds(points).bottom - bounds(points).top > 0.01);
}

// The upright parts under the slopes, along the edge of the roof, such as the pointed end of one with two slopes. In the order of the outline.
/** @type {(shape: Shape) => [Point, Point][]} */
export const endsUnder = (shape) => edges(shape.points).flatMap((edge) => {
  const on = (/** @type {Point} */ point) => project(point, edge).away < 0.01;
  return slopesOf(shape).flatMap((slope) => edges(slope).filter((side) => side.every(on) && Math.abs(Math.sin(((angle(side) - angle(edge)) * Math.PI) / 180)) < 0.01 && Math.max(...side.map((point) => heightAt(shape, point))) > 0.01));
});

const REACH = 0.75; // meters: two roofs that each go 30 cm beyond the same wall are one over the other
const SAME_WAY = Math.cos(Math.PI / 180);
// How far an edge is inside an outline, from one of its sides that it is along, and on how many meters. It goes the same way, or the other way round.
/** @type {(points: Point[], i: number, edge: [Point, Point], way: 1 | -1) => { inwards: number, shared: number } | null} */
function besideOf(points, i, edge, way) {
  const side = sidesAround(points)[i];
  if (Math.cos(((angle(side) - angle(edge)) * Math.PI) / 180) * way < SAME_WAY) return null;
  const all = depthsOf(points);
  const [far, long] = [edge.map(all[(i + 3) % 4]), distance(...side)];
  return { inwards: all[i](edge[0]), shared: Math.min(long, Math.max(...far)) - Math.max(0, Math.min(...far)) };
}

// The roof that one with a single slope goes on from, such as the one of a terrace against the house: its water comes from there, at the edge that is given.
/** @type {(shape: Shape, others: Shape[]) => { roof: Shape, edge: [Point, Point], inwards: number } | null} "inwards" is how far this edge is under it */
export function goesOnFrom(shape, others) {
  const { form, side } = roofOf(shape);
  if (form !== 'shed') return null;
  const found = others.filter(({ id }) => id !== shape.id).flatMap((roof) => lowOf(roof).flatMap((i) => {
    const edge = sidesAround(roof.points)[i];
    const beside = besideOf(shape.points, (side + 2) % 4, edge, -1);
    return beside && beside.inwards > -0.35 && beside.inwards < REACH && beside.shared > 0.5 ? [{ roof, edge, ...beside }] : [];
  }));
  return found.sort((a, b) => b.shared - a.shared)[0] ?? null;
}
// The roof with two slopes that it is at the pointed end of, and the side to have the ridge go on along the same line. Null when there is none.
/** @type {(points: Point[], others: Shape[]) => { roof: Shape, side: number } | null} */
export function ridgeFrom(points, others) {
  const found = others.filter((roof) => roofOf(roof).form === 'gable').flatMap((roof) => [1, 3].flatMap((turn) => {
    const edge = sidesAround(roof.points)[(roofOf(roof).side + turn) % 4];
    return [0, 1, 2, 3].flatMap((i) => {
      const beside = besideOf(points, i, edge, -1);
      return beside && Math.abs(beside.inwards) < REACH && beside.shared > 0.5 ? [{ roof, side: (i + 1) % 2, shared: beside.shared }] : [];
    });
  }));
  return found.sort((a, b) => b.shared - a.shared)[0] ?? null;
}
// The side its water goes to, when it is against some rooms: away from them. Null when there is none.
/** @type {(points: Point[], rooms: Point[][]) => number | null} */
export function awayFrom(points, rooms) {
  const middle = depthsOf(points);
  const outside = rooms.filter((room) => middle.some((depth) => depth(heart(room)) < 0));
  const against = [0, 1, 2, 3].map((i) => Math.max(0, ...outside.flatMap((room) => sidesAround(room)).map((edge) => { const beside = besideOf(points, i, edge, -1); return beside && Math.abs(beside.inwards) < REACH ? beside.shared : 0; })));
  const most = Math.max(...against);
  return most > 0.5 ? (against.indexOf(most) + 2) % 4 : null;
}

// How high the edge of each roof is, from the height it has over its own walls. One that goes on from another one starts at its edge, and "over" is all that it covers, a part of which is under the other one.
/** @type {(roofs: { shape: Shape, base: number }[]) => { shape: Shape, base: number, over: Point[] | null }[]} */
export function placedRoofs(roofs) {
  const shapes = roofs.map(({ shape }) => shape);
  /** @type {(one: { shape: Shape, base: number }, seen: Shape[]) => { shape: Shape, base: number, over: Point[] | null }} */
  const placed = ({ shape, base }, seen) => {
    const from = seen.includes(shape) ? null : goesOnFrom(shape, shapes);
    if (!from) return { shape, base, over: null };
    const before = placed(/** @type {{ shape: Shape, base: number }} */ (roofs.find((one) => one.shape === from.roof)), [...seen, shape]);
    const high = depthsOf(shape.points)[(roofOf(shape).side + 2) % 4];
    const points = from.inwards > 0 ? cut(shape.points, (point) => rounded(high(point) - from.inwards)) : shape.points;
    return { shape: { ...shape, points }, base: Math.max(0.1, before.base - heightAt(shape, from.edge[0])), over: shape.points };
  };
  return roofs.map((one) => placed(one, []));
}
// The steepest slope, up to the one of the roof it goes on from, that keeps its edge above a height, in whole degrees.
/** @type {(shape: Shape, from: { roof: Shape, edge: [Point, Point] }, eave: number, lowest: number) => number} */
export function gentle(shape, { roof, edge }, eave, lowest) {
  const away = depthsOf(shape.points)[roofOf(shape).side](edge[0]);
  return Math.min(roofOf(roof).slope, Math.max(1, Math.floor((Math.atan2(eave - lowest, away) * 180) / Math.PI)));
}

// The arrows that tell where the water of one or two slopes goes, seen from above.
/** @type {(shape: Shape) => Point[][]} */
export function downhill(shape) {
  const low = lowOf(shape);
  if (low.length > 2) return [];
  const sides = sidesAround(shape.points).map((side) => along(side, 0.5));
  return low.flatMap((i) => arrow(low.length === 2 ? along([sides[i], sides[(i + 2) % 4]], 0.5) : sides[(i + 2) % 4], sides[i]));
}
/** @type {(high: Point, low: Point) => Point[][]} */
function arrow(high, low) {
  const [from, to] = [along([high, low], 0.6), along([high, low], 0.85)];
  const head = distance(from, to) * 0.4;
  const back = along([to, from], 0.4);
  const across = (/** @type {number} */ way) => /** @type {Point} */ ([back[0] + ((to[1] - from[1]) / (distance(from, to) || 1)) * head * way, back[1] - ((to[0] - from[0]) / (distance(from, to) || 1)) * head * way]);
  return [[from, to], [across(1), to, across(-1)]];
}

// The outline around some rooms, straight along the largest one, which goes beyond the walls.
/** @type {(all: Point[][], largest: Point[], beyond: number) => Point[]} */
export function around(all, largest, beyond) {
  const { turn } = measured(largest);
  const { left, top, right, bottom } = bounds(turned(all.flat(), -turn));
  return turned([[left - beyond, top - beyond], [right + beyond, top - beyond], [right + beyond, bottom + beyond], [left - beyond, bottom + beyond]], turn);
}
// What a smaller level leaves uncovered where it is touched: a band along one of its sides, as long as the rooms that are there. It stops at the walls of this level.
/** @type {(rooms: Point[][], level: Point[][], point: Point, beyond: number) => { points: Point[], form: string, side: number } | null} the largest room first */
export function besideLevel(rooms, level, point, beyond) {
  const { turn } = measured(rooms[0]);
  const upright = (/** @type {Point[][]} */ all) => bounds(turned(all.flat(), -turn));
  const [[x, y]] = turned([point], -turn);
  const [all, up] = [upright(rooms), upright(level)];
  const side = [y < up.top && x >= up.left && x <= up.right, x > up.right, y > up.bottom && x >= up.left && x <= up.right, x < up.left].indexOf(true); // as in "depthsOf"
  if (side < 0) return null;
  const band = { left: side === 1 ? up.right : side === 3 ? all.left : up.left, right: side === 3 ? up.left : side === 1 ? all.right : up.right, top: side === 2 ? up.bottom : all.top, bottom: side === 0 ? up.top : all.bottom };
  const there = rooms.map((room) => upright([room])).map((box) => ({ left: Math.max(box.left, band.left), right: Math.min(box.right, band.right), top: Math.max(box.top, band.top), bottom: Math.min(box.bottom, band.bottom) }))
    .filter((box) => box.right - box.left > 0.1 && box.bottom - box.top > 0.1);
  if (!there.length) return null;
  const { left, top, right, bottom } = bounds(there.flatMap((box) => /** @type {Point[]} */ ([[box.left, box.top], [box.right, box.bottom]])));
  const out = (/** @type {number} */ i) => (side === (i + 2) % 4 ? 0 : beyond); // nothing beyond the wall it is against
  const [l, t, r, b] = [left - out(3), top - out(0), right + out(1), bottom + out(2)];
  return { points: turned([[l, t], [r, t], [r, b], [l, b]], turn), form: 'shed', side };
}
// The side to start with: the ridge is along the length.
/** @param {Point[]} points */
export const usualSide = (points) => { const { width, height } = measured(points); return width >= height ? 0 : 1; };
