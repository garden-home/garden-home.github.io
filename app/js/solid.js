// The plan seen as a model, from above and at an angle: where each point is on the screen, the walls and what hides what. Nothing is saved
// about heights: they are the usual ones. There is no perspective, so that what is parallel stays parallel.
import { bulkOf, endsOf, openingUnder, runsOf, spansOf } from './drawing.js';
import { along, banded, bounds, distance, edges, heart, inside, project, rounded, surface } from './geometry.js';

export const WALL_HEIGHT = 2.5; // meters, like all that follows
export const STOREY = 2.7; // from a floor to the next one
const GATE_HEIGHT = 1.6;
/** @type {(kind: string) => [number, number]} The bottom and the top of a window or a door */
const heights = (kind) => (kind === 'window' ? [0.9, 2.1] : [0, 2.1]);

const FLAT = 90; // degrees: seen from right above
const LOW = 20;

// Turned by some degrees, as far as it makes sense.
/** @type {(camera: ModelCamera, turn: number, tilt: number) => ModelCamera} */
export const swung = (camera, turn, tilt) => ({ ...camera, turn: (((camera.turn + turn) % 360) + 360) % 360, tilt: Math.min(FLAT, Math.max(LOW, camera.tilt + tilt)) });

// What a camera sees. Its "x", "y" and "z" are the point in the middle of the screen, around which it turns.
/** @type {(camera: ModelCamera, size: { width: number, height: number }) => Lens} */
export function lens({ x, y, z, scale, turn, tilt }, { width, height }) {
  const [a, b] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
  const [cos, sin, up, down] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  /** @param {Point} point how close to the person it is */
  const near = ([u, v]) => (u - x) * sin + (v - y) * cos;
  return {
    near,
    at: ([u, v], high) => [width / 2 + ((u - x) * cos - (v - y) * sin) * scale, height / 2 + (near([u, v]) * down - (high - z) * up) * scale],
    ground: ([right, low], high) => {
      const [u, v] = [(right - width / 2) / scale, ((low - height / 2) / scale + (high - z) * up) / down];
      return [x + u * cos + v * sin, y - u * sin + v * cos];
    },
  };
}

// The camera moved so that a point of a floor goes from a place of the screen to another one.
/** @type {(camera: ModelCamera, size: { width: number, height: number }, from: Point, to: Point) => ModelCamera} */
export function shifted(camera, size, from, to) {
  const { ground } = lens(camera, size);
  const [[x, y], [u, v]] = [ground(from, camera.z), ground(to, camera.z)];
  return { ...camera, x: camera.x + x - u, y: camera.y + y - v };
}

// Closer or further away, around a point of the screen.
/** @type {(camera: ModelCamera, size: { width: number, height: number }, factor: number, at: Point) => ModelCamera} */
export function zoomed(camera, size, factor, at) {
  const next = { ...camera, scale: Math.min(400, Math.max(3, camera.scale * factor)) };
  const [[x, y], [u, v]] = [lens(camera, size).ground(at, camera.z), lens(next, size).ground(at, camera.z)];
  return { ...next, x: next.x + x - u, y: next.y + y - v };
}

// The camera that sees all these points, from the same side. It turns around the middle of them all, as high as it is: they stay on the screen.
/** @type {(camera: Pick<ModelCamera, 'turn' | 'tilt'>, size: { width: number, height: number }, points: [Point, number][]) => ModelCamera} */
export function fitted({ turn, tilt }, size, points) {
  const all = points.length ? points : /** @type {[Point, number][]} */ ([[[0, 0], 0], [[12, 9], 0]]);
  const box = bounds(all.map(([point]) => point));
  const highs = all.map(([, high]) => high);
  const camera = { turn, tilt, scale: 1, x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, z: (Math.min(...highs) + Math.max(...highs)) / 2 };
  const { at } = lens(camera, { width: 0, height: 0 });
  const seen = all.map(([point, high]) => at(point, high));
  const [wide, tall] = [0, 1].map((axis) => 2 * Math.max(0.5, ...seen.map((place) => Math.abs(place[axis]))));
  return { ...camera, scale: Math.min(120, Math.max(4, Math.min((size.width - 48) / wide, (size.height - 72) / tall))) };
}

// The walls of some rooms, with the holes of their doors and windows, in meters along the wall. "inward" is the side of the room.
/** @type {(rooms: Shape[], openings: Opening[]) => Wall[]} */
export const wallsOf = (rooms, openings) => rooms.flatMap((shape) => {
  const all = edges(shape.points);
  const way = Math.sign(all.reduce((sum, [[x, y], [u, v]]) => sum + x * v - u * y, 0)) || 1;
  const under = openings.filter(({ kind }) => kind !== 'fence').map((opening) => ({ opening, on: openingUnder(shape, opening) }));
  return all.map((edge, side) => {
    const [[x, y], [u, v]] = edge;
    const long = distance(...edge);
    const holes = under.flatMap(({ opening, on }) => {
      if (on?.i !== side) return [];
      const [bottom, top] = heights(opening.kind);
      return [{ opening, from: Math.max(0, on.at * long - opening.width / 2), to: Math.min(long, on.at * long + opening.width / 2), bottom, top }];
    });
    return { shape, side, edge, long, holes, inward: /** @type {Point} */ ([(-(v - y) / (long || 1)) * way, ((u - x) / (long || 1)) * way]) };
  });
});

// The gates that are not in the wall of a room, such as those of a garden: each one is a wall of its own that is only a hole.
/** @type {(rooms: Shape[], openings: Opening[]) => Wall[]} */
export const gatesOf = (rooms, openings) => openings.filter((opening) => opening.kind === 'gate' && !rooms.some((shape) => openingUnder(shape, opening))).map((opening) => {
  const edge = endsOf(opening);
  return { shape: { ...opening, kind: 'gate', name: '', points: edge }, side: 0, edge, long: opening.width, gate: true, holes: [{ opening, from: 0, to: opening.width, bottom: 0, top: GATE_HEIGHT }], inward: [0, 0] };
});

// The fences, each one a wall of its own that is only a hole, like a gate. There is one for each of its sides, and on both sides of each of its gates.
/** @type {(openings: Opening[]) => Wall[]} */
export const fencesOf = (openings) => openings.filter(({ kind }) => kind === 'fence').flatMap((opening) => {
  const { height, depth } = bulkOf(opening);
  return runsOf(opening, openings).flatMap((run) => {
    const [bands, spans] = [banded(run, depth), spansOf(run)];
    return spans.map((edge, i) => {
      const long = distance(...edge);
      return { shape: { ...opening, name: '', points: edge }, side: 0, edge, long, gate: /** @type {true} */ (true), band: { points: bands[i], first: !i, last: i === spans.length - 1 }, holes: [{ opening, from: 0, to: long, bottom: 0, top: height }], inward: /** @type {Point} */ ([0, 0]) };
    });
  });
});

// How high the shapes of a level are. A zone starts from the top of the smallest one that its middle is in: a pool is dug in the terrace around it.
/** @type {(shapes: Shape[]) => Map<Shape, Relief>} the largest first */
export function reliefOf(shapes) {
  /** @type {Map<Shape, Relief>} */
  const found = new Map();
  for (const shape of [...shapes].sort((a, b) => surface(b.points) - surface(a.points))) {
    const middle = heart(shape.points);
    const under = [...found.keys()].reverse().find(({ kind, points }) => kind !== 'room' && inside(middle, points)) ?? null;
    const below = under && found.get(under);
    const isRoom = shape.kind === 'room';
    const base = (isRoom ? below?.ground : below?.top) ?? 0;
    const top = base + (isRoom ? 0 : shape.height ?? 0);
    found.set(shape, { under, base, top, ground: Math.max(base, top) });
  }
  return found;
}

// How high what stands at a point is: on the smallest shape there. On the side of several ones, such as a railing, it is on the highest.
/** @type {(relief: Map<Shape, Relief>, point: Point, within?: number) => number} */
export function standingAt(relief, point, within = 0) {
  const here = [...relief].filter(([{ points }]) => inside(point, points) || (within && edges(points).some((edge) => project(point, edge).away <= within))).map(([, { ground }]) => ground);
  return (within ? Math.max(0, ...here) : here.at(-1)) ?? 0;
}

// The zones in the order they are drawn. What is over the floor comes after the floors of the rooms: it is in front of them, and the furthest is first.
// What is on a zone comes just after it.
/** @type {(relief: Map<Shape, Relief>, near: (point: Point) => number) => { low: Shape[], high: Shape[] }} */
export function layered(relief, near) {
  const zones = [...relief].filter(([{ kind }]) => kind !== 'room');
  const isHigh = (/** @type {Shape | null} */ shape) => Boolean(shape && (relief.get(shape)?.ground ?? 0) > 0);
  /** @type {(some: [Shape, Relief][]) => Shape[]} */
  const placed = (some) => [...some.filter(([, { base, top }]) => top <= base), ...some.filter(([, { base, top }]) => top > base).sort(([a], [b]) => near(heart(a.points)) - near(heart(b.points)))]
    .flatMap(([shape]) => [shape, ...placed(zones.filter(([, { under }]) => under === shape))]);
  return { low: zones.flatMap(([shape]) => (isHigh(shape) ? [] : [shape])), high: placed(zones.filter(([shape, { under }]) => isHigh(shape) && !isHigh(under))) };
}

// The sides of a zone that are seen: the outside of one that is raised, or the inside of one that is dug.
/** @type {(points: Point[], camera: ModelCamera, dug: boolean) => [Point, Point][]} */
export function sidesSeen(points, { turn }, dug) {
  const all = edges(points);
  const way = (Math.sign(all.reduce((sum, [[x, y], [u, v]]) => sum + x * v - u * y, 0)) || 1) * (dug ? -1 : 1);
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  const near = (/** @type {[Point, Point]} */ edge) => { const [x, y] = along(edge, 0.5); return x * sin + y * cos; };
  return all.filter(([[a, b], [c, d]]) => ((d - b) * sin - (c - a) * cos) * way > 0.001).sort((a, b) => near(a) - near(b));
}

// What is seen of a fence that is deep: the sides that are turned towards the person, and its top. Each point has its height. Where it goes on after a corner, it has no end.
/** @type {(band: { points: Point[], first: boolean, last: boolean }, height: number, camera: ModelCamera) => { top: boolean, points: [Point, number][] }[]} */
export function boxOf({ points: base, first, last }, height, camera) {
  const inner = [...(last ? [] : [base[1]]), ...(first ? [] : [base[3]])]; // where its ends start
  return [
    ...sidesSeen(base, camera, false).filter(([from]) => !inner.includes(from)).map(([from, to]) => ({ top: false, points: /** @type {[Point, number][]} */ ([[from, 0], [to, 0], [to, height], [from, height]]) })),
    { top: true, points: base.map((point) => /** @type {[Point, number]} */ ([point, height])) },
  ];
}

// The posts and the rails of a fence, or the bars of a railing: the two ends of each line, as how far along it and how high.
/** @type {(long: number, height: number, railing: boolean) => [Point, Point][]} */
export function barsOf(long, height, railing) {
  const count = Math.max(1, Math.min(150, Math.ceil(long / (railing ? 0.3 : 2))));
  const posts = Array.from({ length: count + 1 }, (_, i) => /** @type {[Point, Point]} */ ([[(long * i) / count, 0], [(long * i) / count, height]]));
  return [...posts, ...(railing ? [0.1, 1] : [0.2, 0.55, 0.9]).map((part) => /** @type {[Point, Point]} */ ([[0, height * part], [long, height * part]]))];
}

// How far along a wall a place of the screen is, from 0 to 1. How high it is does not matter.
/** @type {(edge: [Point, Point], view: Lens, place: Point) => number} */
export function alongAt(edge, { at }, [x]) {
  const [[from], [to]] = edge.map((point) => at(point, 0));
  return Math.abs(to - from) < 1 ? 0.5 : rounded(Math.min(1, Math.max(0, (x - from) / (to - from))));
}

// Whether a wall hides its room: its inside is then on the other side.
/** @type {(wall: Wall, camera: ModelCamera) => boolean} */
export const hides = ({ inward: [x, y] }, { turn }) => x * Math.sin((turn * Math.PI) / 180) + y * Math.cos((turn * Math.PI) / 180) < -0.001;

const THICK = 0.5; // meters: two rooms that are closer than that have the same wall between them

// The walls of the other rooms that are at the same place as each one.
/** @type {(walls: Wall[]) => Map<Wall, Wall[]>} */
export const shared = (walls) => new Map(walls.map((wall) => [wall, walls.filter((other) => {
  if (other.shape === wall.shape) return false;
  const [from, to] = other.edge.map(([x, y]) => {
    const [[a, b], [u, v]] = wall.edge;
    const [right, down] = [(u - a) / (wall.long || 1), (v - b) / (wall.long || 1)];
    return { far: (x - a) * right + (y - b) * down, away: Math.abs((x - a) * down - (y - b) * right) };
  });
  return Math.max(from.away, to.away) < THICK && Math.min(wall.long, Math.max(from.far, to.far)) - Math.max(0, Math.min(from.far, to.far)) > 0.1;
})]));

// The walls in the order they are drawn: the furthest first. The middle of a wall is not enough to compare a long one and a short one: they are
// compared where one is in front of the other.
/** @type {(walls: Wall[], view: Lens) => Wall[]} */
export function ordered(walls, { at, near }) {
  const seen = walls.map(({ edge }) => {
    const ends = edge.map((point) => ({ x: at(point, 0)[0], near: near(point) })).sort((a, b) => a.x - b.x);
    return { left: ends[0], right: ends[1] };
  });
  /** @type {(i: number, x: number) => number} */
  const depth = (i, x) => { const { left, right } = seen[i]; return left.near + ((right.near - left.near) * (x - left.x)) / (right.x - left.x); };
  /** @type {(i: number, j: number) => boolean} */
  const behind = (i, j) => {
    const [from, to] = [Math.max(seen[i].left.x, seen[j].left.x), Math.min(seen[i].right.x, seen[j].right.x)];
    return to - from > 0.01 && depth(i, (from + to) / 2) < depth(j, (from + to) / 2) - 0.001;
  };
  /** @type {Wall[]} */
  const done = [];
  const visited = new Set();
  /** @param {number} i */
  const visit = (i) => {
    if (visited.has(i)) return; // rooms drawn one over the other can each hide a part of the other
    visited.add(i);
    walls.forEach((_, j) => { if (j !== i && behind(j, i)) visit(j); });
    done.push(walls[i]);
  };
  walls.forEach((_, i) => visit(i));
  return done;
}

// How high each level is. The outside is on the ground, under the ground floor. The lowest is first.
/** @type {(levels: Level[]) => { level: string, z: number }[]} */
export const stacked = (levels) => [...levels].sort((a, b) => (a.floor ?? -0.5) - (b.floor ?? -0.5)).map(({ id, floor }) => ({ level: id, z: (floor ?? 0) * STOREY }));
