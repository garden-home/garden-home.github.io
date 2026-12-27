// The plan of the home: its levels, what is drawn on them, and where the items are. Changes work as in model.js.
import { AppError } from './errors.js';
import { along, angle, bounds, distance, edges, project, rounded } from './geometry.js';
import { erase, find } from './model.js';
import { itemOf, newId, now, openProblems, present, stamp } from './records.js';
import { compare, spaced } from './text.js';

export const KINDS = ['room', 'lawn', 'bed', 'terrace', 'path', 'pool', 'other']; // stored values

// The levels a plan starts with. They have the same id and date everywhere, like the first area.
export const OUTSIDE = 'outside';
export const GROUND = 'ground';

const ON_WALL = 0.05; // meters: a door closer than that to an edge is on it
const SMALLEST = 0.1; // meters: of a shape, a door or a window

/** @param {Home} home */
export function startPlan(home) {
  const updatedAt = '1970-01-01T00:00:00.000Z';
  home.plan ??= { levels: [{ id: OUTSIDE, name: '', floor: null, updatedAt }, { id: GROUND, name: '', floor: 0, updatedAt }], shapes: [], openings: [] };
}

/** @param {Home} home */
function planOf(home) {
  if (!home.plan) throw new AppError('notFound');
  return home.plan;
}

// The outside first, then from the lowest floor to the highest.
/** @param {Home} home */
export const levels = (home) => present(home.plan?.levels ?? []).sort((x, y) => (x.floor ?? -Infinity) - (y.floor ?? -Infinity) || compare(x.id, y.id));

/** @type {(home: Home, levelId: string) => Shape[]} */
export const shapesOn = (home, levelId) => present(home.plan?.shapes ?? []).filter((shape) => shape.levelId === levelId);
/** @type {(home: Home, levelId: string) => Opening[]} */
export const openingsOn = (home, levelId) => present(home.plan?.openings ?? []).filter((opening) => opening.levelId === levelId);

// Where an item is on the plan, unless its level was deleted.
/** @type {(home: Home, record: Item | Problem) => Spot | null} */
export const spotOf = (home, { spot }) => (spot && levels(home).some(({ id }) => id === spot.levelId) ? spot : null);
/** @type {(home: Home, levelId: string) => (Item & { spot: Spot })[]} */
export const itemsOn = (home, levelId) => /** @type {any[]} */ (present(home.items).filter((item) => spotOf(home, item)?.levelId === levelId));

// What shows a problem on the plan: the item it is about if it is there, otherwise the problem itself, if it has a place.
/** @type {(home: Home, problem: Problem) => { id: string, spot: Spot } | null} */
export function pinOf(home, problem) {
  const item = itemOf(home, problem);
  for (const record of item && !item.deletedAt ? [item, problem] : [problem]) {
    const spot = spotOf(home, record);
    if (spot) return { id: record.id, spot };
  }
  return null;
}
// The open problems with a place of their own.
/** @type {(home: Home, levelId: string) => (Problem & { spot: Spot })[]} */
export const problemsOn = (home, levelId) => /** @type {any[]} */ (openProblems(home).filter((problem) => {
  const pin = pinOf(home, problem);
  return pin?.id === problem.id && pin.spot.levelId === levelId;
}));

// Without an id, adds a level, above the others or below. Returns its id.
/** @type {(home: Home, id: string | null, fields: { name: string, below?: boolean }) => string} */
export function saveLevel(home, id, { name, below = false }) {
  const plan = planOf(home);
  const text = spaced(name);
  if (!text) throw new AppError('nameRequired');
  if (id) {
    const level = find(plan.levels, id);
    level.name = text;
    stamp(level);
    return id;
  }
  const floors = levels(home).map(({ floor }) => floor).filter((floor) => floor !== null);
  const floor = below ? Math.min(1, ...floors) - 1 : Math.max(-1, ...floors) + 1;
  const level = { id: newId(), name: text, floor, updatedAt: now() };
  plan.levels.push(level);
  return level.id;
}

// The items and the problems stay: they are only no longer on the plan.
/** @type {(home: Home, id: string) => void} */
export function deleteLevel(home, id) {
  const level = find(planOf(home).levels, id);
  if (levels(home).length === 1) throw new AppError('lastLevel');
  [...shapesOn(home, id), ...openingsOn(home, id)].forEach(erase);
  placeable(home).filter(({ spot }) => spot?.levelId === id).forEach((record) => place(home, record.id, null));
  erase(level);
}

/** @type {(points: Point[]) => Point[]} */
function outline(points) {
  if (points.length < 3 || !points.flat().every(Number.isFinite)) throw new AppError('shapeInvalid');
  /** @type {Point[]} */
  const next = points.map(([x, y]) => [rounded(x), rounded(y)]);
  // Two corners in a row at the same place are a single one: there is no wall between them.
  const kept = next.filter(([x, y], i) => { const [u, v] = next[(i || next.length) - 1]; return x !== u || y !== v; });
  if (kept.length < 3) throw new AppError('shapeInvalid');
  return kept;
}

/** @type {(home: Home, fields: { levelId: string, kind: string, points: Point[], name?: string }) => string} */
export function addShape(home, { levelId, kind, points, name = '' }) {
  const plan = planOf(home);
  find(plan.levels, levelId);
  const shape = { id: newId(), levelId, kind, name, points: outline(points), updatedAt: now() };
  plan.shapes.push(shape);
  return shape.id;
}

// The name can be empty: the kind is shown instead. The size is the one of the whole outline, which is stretched to it.
/** @type {(home: Home, id: string, fields: { name: string, kind: string, width: number, height: number }) => void} */
export function saveShape(home, id, { name, kind, width, height }) {
  const shape = find(planOf(home).shapes, id);
  if (!(width >= SMALLEST && height >= SMALLEST && width <= 1000 && height <= 1000)) throw new AppError('sizeInvalid');
  const { left, top, right, bottom } = bounds(shape.points);
  shape.name = spaced(name);
  shape.kind = kind;
  reshape(home, id, shape.points.map(([x, y]) => [left + ((x - left) * width) / (right - left), top + ((y - top) * height) / (bottom - top)]));
}

/** @type {(shape: Shape, opening: Opening) => { i: number, at: number } | null} */
function edgeUnder({ points }, { x, y }) {
  const found = edges(points).map((edge, i) => ({ i, ...project([x, y], edge) })).sort((a, b) => a.away - b.away)[0];
  return found.away <= ON_WALL ? found : null;
}
// Whether an opening is on the wall of a room, other than one of the shapes.
/** @type {(home: Home, opening: Opening, except?: string) => boolean} */
const onRoom = (home, opening, except) => shapesOn(home, opening.levelId).some((other) => other.kind === 'room' && other.id !== except && edgeUnder(other, opening));

// Where an opening goes on an edge, as close as possible to a place of it: it does not go beyond the corners, and is made narrower if it has to.
/** @type {(edge: [Point, Point], at: number, width: number) => { x: number, y: number, width: number }} */
function fitted(edge, at, width) {
  const length = distance(...edge);
  const fitting = Math.min(width, length);
  const margin = fitting / 2 / length;
  const [x, y] = along(edge, Math.max(margin, Math.min(1 - margin, at)));
  return { x: rounded(x), y: rounded(y), width: rounded(fitting) };
}

// Gives another outline to a shape. The doors and windows of a wall that changes follow it, unless they are also on the wall of another room.
/** @type {(home: Home, id: string, points: Point[]) => void} */
export function reshape(home, id, points) {
  const shape = find(planOf(home).shapes, id);
  const next = outline(points);
  const [before, after] = [edges(shape.points), edges(next)];
  const same = (/** @type {[Point, Point]} */ edge, /** @type {[Point, Point]} */ other) => JSON.stringify(edge) === JSON.stringify(other);
  for (const opening of openingsOn(home, shape.levelId)) {
    const wall = edgeUnder(shape, opening);
    if (!wall || after.some((edge) => same(edge, before[wall.i])) || onRoom(home, opening, id)) continue;
    let target = after[wall.i];
    let { at } = wall;
    if (next.length !== shape.points.length) { // a corner was added or removed: the closest of the new walls replaces the one that is gone
      const fresh = after.filter((edge) => distance(...edge) >= SMALLEST && !before.some((other) => same(edge, other)));
      const [nearest] = fresh.map((edge) => ({ edge, ...project([opening.x, opening.y], edge) })).sort((a, b) => a.away - b.away);
      if (!nearest) continue;
      target = nearest.edge;
      ({ at } = nearest);
    }
    if (distance(...target) < SMALLEST) continue; // no room for it there
    Object.assign(opening, fitted(target, at, opening.width), { angle: rounded(opening.angle + angle(target) - angle(before[wall.i])) });
    stamp(opening);
  }
  shape.points = next;
  stamp(shape);
}

// Its doors and windows go with it, except on a wall shared with another room.
/** @type {(home: Home, id: string) => void} */
export function deleteShape(home, id) {
  const shape = find(planOf(home).shapes, id);
  erase(shape);
  openingsOn(home, shape.levelId).filter((opening) => edgeUnder(shape, opening) && !onRoom(home, opening)).forEach(erase);
}

// The wall of a room near a point, where a door or a window can be put: it does not go beyond the corners.
/** @type {(home: Home, levelId: string, point: Point, reach: number, width: number) => { x: number, y: number, angle: number, width: number } | null} */
export function wallAt(home, levelId, point, reach, width) {
  const walls = shapesOn(home, levelId).filter(({ kind }) => kind === 'room').flatMap(({ points }) => edges(points)).filter((edge) => distance(...edge) >= SMALLEST);
  const [nearest] = walls.map((edge) => ({ edge, ...project(point, edge) })).sort((a, b) => a.away - b.away);
  if (!nearest || nearest.away > reach) return null;
  const { x, y, width: fitting } = fitted(nearest.edge, nearest.at, width);
  return { x, y, angle: rounded(angle(nearest.edge)), width: fitting };
}

/** @param {number} width */
function checkWidth(width) {
  if (!(width >= SMALLEST && width <= 20)) throw new AppError('sizeInvalid');
}

/** @type {(home: Home, fields: { levelId: string, kind: string, x: number, y: number, angle: number, width: number }) => string} */
export function addOpening(home, fields) {
  const plan = planOf(home);
  find(plan.levels, fields.levelId);
  checkWidth(fields.width);
  const opening = { id: newId(), ...fields, updatedAt: now() };
  plan.openings.push(opening);
  return opening.id;
}

// Where a block that is not on the plan yet would be: around a point, turned and stretched.
/** @type {(block: Block, frame: Frame) => Block} */
export function laid({ shapes, openings }, { x, y, angle: turn, scale }) {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  /** @type {(point: Point) => Point} */
  const move = ([a, b]) => [rounded(x + (a * cos - b * sin) * scale), rounded(y + (a * sin + b * cos) * scale)];
  return {
    shapes: shapes.map((shape) => ({ ...shape, points: shape.points.map(move) })),
    openings: openings.map((opening) => {
      const [u, v] = move([opening.x, opening.y]);
      return { ...opening, x: u, y: v, angle: rounded(opening.angle + turn), width: rounded(opening.width * scale) };
    }),
  };
}

// The frame that makes a block as wide as told, then turns it.
/** @type {(frame: Frame, before: number, width: number, turn: number) => Frame} */
export function resized(frame, before, width, turn) {
  if (!(width >= 1 && width <= 1000)) throw new AppError('sizeInvalid');
  if (!Number.isFinite(turn)) throw new AppError('angleInvalid');
  return { ...frame, scale: (frame.scale * width) / before, angle: (frame.angle + turn) % 360 };
}

// What it holds is then like what is drawn by hand.
/** @type {(home: Home, levelId: string, block: Block) => void} */
export function addBlock(home, levelId, { shapes, openings }) {
  for (const shape of shapes) addShape(home, { levelId, ...shape });
  for (const opening of openings) addOpening(home, { levelId, ...opening });
}

/** @type {(home: Home, id: string, changes: { width?: number, x?: number, y?: number, angle?: number }) => void} */
export function changeOpening(home, id, changes) {
  const opening = find(planOf(home).openings, id);
  if (changes.width !== undefined) checkWidth(changes.width);
  Object.assign(opening, changes);
  // The longest wall under it, if it is shared by two rooms.
  const [wall] = shapesOn(home, opening.levelId).flatMap((shape) => {
    const found = edgeUnder(shape, opening);
    return found ? [{ edge: edges(shape.points)[found.i], at: found.at }] : [];
  }).sort((a, b) => distance(...b.edge) - distance(...a.edge));
  if (wall) {
    if (opening.width > rounded(distance(...wall.edge))) throw new AppError('widerThanWall');
    Object.assign(opening, fitted(wall.edge, wall.at, opening.width));
  }
  stamp(opening);
}

/** @type {(home: Home, id: string) => void} */
export const deleteOpening = (home, id) => erase(find(planOf(home).openings, id));

/** @type {(home: Home) => (Item | Problem)[]} */
const placeable = (home) => [...present(home.items), ...present(home.problems ?? [])];

// Puts an item or a problem on the plan, moves it there, or takes it off with null.
/** @type {(home: Home, id: string, spot: Spot | null) => void} */
export function place(home, id, spot) {
  const record = find(placeable(home), id);
  if (spot) {
    find(planOf(home).levels, spot.levelId);
    record.spot = { levelId: spot.levelId, x: rounded(spot.x), y: rounded(spot.y) };
  } else delete record.spot;
  stamp(record);
}

/** @type {(home: Home) => Record<'levels' | 'shapes' | 'openings', any[]>} */
const lists = ({ plan }) => ({ levels: plan?.levels ?? [], shapes: plan?.shapes ?? [], openings: plan?.openings ?? [] });
/** @param {Dated} record */
const content = (record) => ({ ...record, updatedAt: undefined, deletedAt: undefined }); // left out of the JSON

// The plan as it is now, to come back to it later with "restore".
/** @param {Home} home */
export const snapshot = (home) => JSON.stringify({
  lists: Object.fromEntries(Object.entries(lists(home)).map(([name, records]) => [name, present(records).map(content)])),
  // Only what is on the plan: adding an item elsewhere does not change it.
  spots: Object.fromEntries(placeable(home).flatMap(({ id, spot }) => (spot ? [[id, spot]] : []))),
});

// Only what differs is changed, as a new change: another device must see it as the most recent one.
/** @type {(home: Home, text: string) => void} */
export function restore(home, text) {
  const wanted = JSON.parse(text);
  for (const [name, records] of Object.entries(lists(home))) {
    for (const record of records) {
      const before = wanted.lists[name].find((/** @type {Dated} */ { id }) => id === record.id);
      if (!before && !record.deletedAt) erase(record);
      if (!before || (!record.deletedAt && JSON.stringify(content(record)) === JSON.stringify(before))) continue;
      Object.assign(record, before); // without its dates
      delete record.deletedAt;
      stamp(record);
    }
  }
  for (const { id, spot = null } of placeable(home)) {
    const before = wanted.spots[id] ?? null;
    if (JSON.stringify(spot) !== JSON.stringify(before)) place(home, id, before);
  }
}
