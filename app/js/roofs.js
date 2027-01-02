// The roofs: their slopes, seen from above, and how high each point of them is over their edge. Nothing else is saved than their outline, their form, their slope
// and the side their water goes to.
import { angle, bounds, edges, measured, project, rounded, turned } from './geometry.js';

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
/** @type {(shape: Shape) => ((point: Point) => number)[]} */
function lowSides(shape) {
  const { form, side } = roofOf(shape);
  const all = depthsOf(shape.points);
  return form === 'hip' ? all : form === 'gable' ? [all[side], all[(side + 2) % 4]] : form === 'shed' ? [all[side]] : [];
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
