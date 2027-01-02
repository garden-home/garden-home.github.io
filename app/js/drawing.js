// The plan of the home: its levels, what is drawn on them, and where the items are. Changes work as in model.js.
import { AppError } from './errors.js';
import { along, angle, bounds, distance, edges, heart, inside, measured, project, rounded, sideOf, surface, turned, withBend, withCorner, withLength, withSpan } from './geometry.js';
import { erase, find } from './model.js';
import { around, awayFrom, besideLevel, gentle, goesOnFrom, ridgeFrom, roofOf, SLOPE, STEEPEST, usualSide } from './roofs.js';
import { hold, itemOf, membersOf, newId, now, openProblems, present, stamp } from './records.js';
import { compare, spaced } from './text.js';

export const KINDS = ['room', 'lawn', 'bed', 'terrace', 'path', 'pool', 'other']; // stored values

// What is in a wall, a gate, or what encloses a garden, with the usual width in meters, and height and depth for a fence: the kind alone, then those that are more precise, which are saved in "style". Stored values.
/** @type {Record<string, { kind: string, width: number, slides?: true, glazed?: true, double?: true, open?: true, lifts?: true, wicket?: 'left' | 'right', height?: number, depth?: number, family?: 'gutter' }>} "family" is for what is drawn like a fence, and is not one */
export const STYLES = {
  door: { kind: 'door', width: 0.9 },
  frontDoor: { kind: 'door', width: 0.9 },
  innerDoor: { kind: 'door', width: 0.8 },
  frenchDoor: { kind: 'door', width: 1.2, glazed: true, double: true },
  slidingDoor: { kind: 'door', width: 0.9, slides: true },
  patioDoor: { kind: 'door', width: 2.4, slides: true, glazed: true },
  garageDoor: { kind: 'door', width: 2.4, lifts: true }, // a single panel, that goes up under the ceiling
  leftWicketGarageDoor: { kind: 'door', width: 2.4, lifts: true, wicket: 'left' }, // the same, with a normal door in it, on this side for who is outside
  rightWicketGarageDoor: { kind: 'door', width: 2.4, lifts: true, wicket: 'right' },
  passage: { kind: 'door', width: 1.2, open: true }, // nothing closes it
  window: { kind: 'window', width: 1.4, glazed: true },
  slidingWindow: { kind: 'window', width: 1.4, slides: true, glazed: true },
  gate: { kind: 'gate', width: 3, double: true },
  wicketGate: { kind: 'gate', width: 1 },
  manualGate: { kind: 'gate', width: 3, double: true },
  electricGate: { kind: 'gate', width: 3.5, double: true },
  slidingGate: { kind: 'gate', width: 3.5, slides: true },
  fence: { kind: 'fence', width: 3, height: 1.6 }, // thin, like a railing: without a depth
  lowWall: { kind: 'fence', width: 3, height: 0.8, depth: 0.2 },
  gardenWall: { kind: 'fence', width: 3, height: 2, depth: 0.2 },
  railing: { kind: 'fence', width: 3, height: 1 },
  hedge: { kind: 'fence', width: 3, height: 1.6, depth: 0.6 },
  gutter: { kind: 'fence', family: 'gutter', width: 3, height: 2.5, depth: 0.15 }, // its height is the one of its top
  downpipe: { kind: 'fence', family: 'gutter', width: 0.1, height: 2.5, depth: 0.1 }, // upright: a single place, seen from above
};
/** @type {(kinds: string[]) => string[]} */
export const stylesOf = (kinds) => Object.keys(STYLES).filter((style) => kinds.includes(STYLES[style].family ?? STYLES[style].kind));
// One that only a newer version knows is shown as its kind, and an unknown kind as a door.
/** @type {(opening: Pick<Opening, 'kind' | 'style'>) => string} */
export function styleOf({ kind, style }) {
  const known = Object.hasOwn(STYLES, kind) && STYLES[kind].kind === kind ? kind : 'door';
  return style && Object.hasOwn(STYLES, style) && STYLES[style].kind === known ? style : known;
}
// How a style is saved: the kind says it all when nothing more precise was told.
/** @type {(style: string) => { kind: string, style?: string }} */
export const savedStyle = (style) => { const { kind } = STYLES[style]; return style === kind ? { kind } : { kind, style }; };

// What an opening is: its kind, except for a gutter and its downpipes, which are saved as fences for the versions that do not know them.
/** @type {(opening: Pick<Opening, 'kind' | 'style'>) => string} */
export const familyOf = (opening) => { const { family, kind } = STYLES[styleOf(opening)]; return family ?? kind; };
/** @type {(opening: Pick<Opening, 'kind' | 'style'>) => boolean} */
export const isPipe = (opening) => styleOf(opening) === 'downpipe';

// What can be anywhere, and on the side of a zone, unlike what is in the wall of a room.
/** @param {{ kind: string }} opening */
export const isFree = ({ kind }) => kind === 'gate' || kind === 'fence';

// How high and how deep a fence is: what was told, or else what is usual. A thin one has no depth.
/** @type {(fence: Opening) => { height: number, depth: number }} */
export function bulkOf(fence) {
  const { height = 1.6, depth } = STYLES[styleOf(fence)];
  return { height: fence.height ?? height, depth: depth === undefined ? 0 : fence.depth ?? depth };
}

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

// Those that were deleted, whose mark is kept.
/** @type {(home: Home) => Level[]} */
export const deletedLevels = (home) => (home.plan?.levels ?? []).filter(({ deletedAt }) => deletedAt);

// A roof is over the rooms: what looks for a room or a zone does not find it.
/** @type {(shape: Pick<Shape, 'kind'>) => boolean} */
export const isRoof = ({ kind }) => kind === 'roof';
/** @type {(home: Home, levelId: string) => Shape[]} */
export const drawnOn = (home, levelId) => present(home.plan?.shapes ?? []).filter((shape) => shape.levelId === levelId);
/** @type {(home: Home, levelId: string) => Shape[]} the rooms and the zones */
export const shapesOn = (home, levelId) => drawnOn(home, levelId).filter((shape) => !isRoof(shape));
/** @type {(home: Home, levelId: string) => Shape[]} */
export const roofsOn = (home, levelId) => drawnOn(home, levelId).filter(isRoof);
/** @type {(home: Home, levelId: string) => Opening[]} */
export const openingsOn = (home, levelId) => present(home.plan?.openings ?? []).filter((opening) => opening.levelId === levelId);

// The room of the plan that an item is, if it is still there. An item that is no longer a room has none.
/** @type {(home: Home, record: Item | Problem) => Shape | undefined} */
export const shapeOf = (home, record) => ('holds' in record && record.holds && record.shapeId
  ? present(home.plan?.shapes ?? []).find(({ id, levelId }) => id === record.shapeId && levels(home).some((level) => level.id === levelId)) : undefined);
// The item that a room of the plan is.
/** @type {(home: Home, shapeId: string) => Item | undefined} */
export const roomAt = (home, shapeId) => present(home.items).find((item) => shapeOf(home, item)?.id === shapeId);
// The rooms of the plan that an item can be: those that are not another one yet.
/** @type {(home: Home, id: string | null) => Shape[]} */
export const freeShapes = (home, id) => levels(home).flatMap((level) => shapesOn(home, level.id)).filter((shape) => shape.kind === 'room' && [undefined, id].includes(roomAt(home, shape.id)?.id));

/** @type {(shape: Shape, spot: Spot | undefined) => boolean} */
const isIn = (shape, spot) => spot?.levelId === shape.levelId && inside([spot.x, spot.y], shape.points);
// The items that are one of these rooms, with a place chosen in it.
/** @type {(home: Home, shapes: Shape[]) => (Item & { spot: Spot })[]} */
const placedIn = (home, shapes) => /** @type {any[]} */ (present(home.items).filter((item) => { const shape = shapeOf(home, item); return shape && shapes.includes(shape) && item.spot; }));

const BESIDE = 0.3; // meters, from a wall, a door or a window to the items on it
const BESIDE_GATE = 1; // there is room around it, and it is often seen from further away
const REACH = 0.7; // from further away, an item that is moved leaves them

// The part of the plan that an item is on, if it is still there. A place of its own comes first: only a version that does not know the parts gives both.
/** @type {(home: Home, item: Item) => Part | null} */
export const mountOf = (home, { part, spot, holds }) => (part && !spot && !holds && partOf(home, part) ? part : null);

// What is on a part is shown just beside it, in its room: the part can still be touched, and the two sides of a wall are told apart.
/** @type {(home: Home, part: Part) => Spot | null} */
function besidePart(home, part) {
  const found = partOf(home, part);
  if (!found) return null;
  const { spot, rooms: [room], opening } = found;
  if (!room && opening && isFree(opening)) { // inside its zone, if it is on the side of one
    const { x, y } = spot;
    const turn = angle(spanAt(opening, [x, y]));
    const [right, down] = [-Math.sin((turn * Math.PI) / 180) * BESIDE_GATE, Math.cos((turn * Math.PI) / 180) * BESIDE_GATE];
    const sides = /** @type {Point[]} */ ([[x + right, y + down], [x - right, y - down]]);
    const zones = shapesOn(home, spot.levelId).filter((shape) => sideUnder(shape, opening));
    const [u, v] = sides.find((point) => zones.some(({ points }) => inside(point, points))) ?? sides[0];
    return { levelId: spot.levelId, x: rounded(u), y: rounded(v) };
  }
  if (!room) return spot;
  const { side } = part.side === undefined ? wallOf(room, [spot.x, spot.y]).part : part;
  const [[x, y], [u, v]] = edges(room.points)[side ?? 0];
  const long = Math.max(SMALLEST, distance([x, y], [u, v]));
  const [right, down] = [((v - y) / long) * BESIDE, ((x - u) / long) * BESIDE];
  const next = [[spot.x + right, spot.y + down], [spot.x - right, spot.y - down]].find((point) => inside(/** @type {Point} */ (point), room.points));
  return next ? { levelId: spot.levelId, x: rounded(next[0]), y: rounded(next[1]) } : spot;
}

// Where an item is on the plan, unless its level was deleted. What is a room of the plan is always in it, and follows it, like what is on a wall.
/** @type {(home: Home, record: Item | Problem) => Spot | null} */
export function spotOf(home, record) {
  const { spot } = record;
  const shape = shapeOf(home, record);
  if (shape && !isIn(shape, spot)) {
    const [x, y] = heart(shape.points);
    return { levelId: shape.levelId, x, y };
  }
  const on = shape || 'since' in record ? null : mountOf(home, record);
  if (on) return besidePart(home, on);
  return spot && levels(home).some(({ id }) => id === spot.levelId) ? spot : null;
}
// The items of a group that are on the plan.
/** @type {(home: Home, item: Item) => Item[]} */
export const placedOf = (home, item) => membersOf(home, item).filter((one) => spotOf(home, one));
// Whether an item still has to be put on the plan. A group is there with its items: those that are not are told one by one.
/** @type {(home: Home, item: Item) => boolean} */
export const isToPlace = (home, item) => !spotOf(home, item) && !placedOf(home, item).length;

/** @type {(home: Home, levelId: string) => (Item & { spot: Spot })[]} */
export const itemsOn = (home, levelId) => /** @type {any[]} */ (present(home.items).map((item) => ({ ...item, spot: spotOf(home, item) })).filter(({ spot }) => spot?.levelId === levelId));

// What identifies a part of the plan. All that is about a wall is together, wherever it is along it.
export const PART = 'part:';
/** @type {(part: Part) => string} */
export const partKey = ({ id, side }) => `${PART}${id}${side === undefined ? '' : `/${side}`}`;

// The door, the window, the gate, the fence or the wall of a room that a part is, or null if it was deleted, with where it is and the rooms it is about.
/** @type {(home: Home, part: Part | undefined) => { kind: string, style: string, spot: Spot, rooms: Shape[], length: number, opening?: Opening, roof?: Shape } | null} */
export function partOf(home, part) {
  if (!part) return null;
  for (const { id: levelId } of levels(home)) {
    const rooms = shapesOn(home, levelId).filter(({ kind }) => kind === 'room');
    const opening = openingsOn(home, levelId).find(({ id }) => id === part.id);
    if (opening) return { kind: familyOf(opening), style: styleOf(opening), spot: { levelId, ...halfway(opening) }, rooms: opening.kind === 'fence' ? [] : rooms.filter((room) => openingUnder(room, opening)), length: lengthOf(opening), opening };
    const roof = part.side === undefined && roofsOn(home, levelId).find(({ id }) => id === part.id);
    if (roof) { const [x, y] = heart(roof.points); return { kind: 'roof', style: 'roof', spot: { levelId, x: rounded(x), y: rounded(y) }, rooms: [], length: 0, roof }; }
    const room = rooms.find(({ id }) => id === part.id);
    const edge = room && edges(room.points)[part.side ?? -1];
    if (room && edge) { const [x, y] = along(edge, part.at ?? 0.5); return { kind: 'wall', style: 'wall', spot: { levelId, x, y }, rooms: [room], length: distance(...edge) }; }
  }
  return null;
}

// The wall of a room that is the closest to a point.
/** @type {(shape: Shape, point: Point) => { part: Part, away: number }} */
export function wallOf(shape, point) {
  const [{ side, at, away }] = edges(shape.points).map((edge, i) => ({ side: i, ...project(point, edge) })).sort((a, b) => a.away - b.away);
  return { part: { id: shape.id, side, at: rounded(at) }, away };
}

// All that can be about a wall.
/** @param {Home} home */
const located = (home) => [...home.items, ...home.tasks, ...(home.problems ?? []), ...home.entries];

// The wall, the door or the fence that each record is about, by id of the record, to come back to it later with "restore".
/** @type {(home: Home) => Record<string, Part>} */
export const partsOn = (home) => Object.fromEntries(present(located(home)).flatMap(({ id, part }) => (part ? [[id, structuredClone(part)]] : [])));

// Does something that can add or remove corners: what is about a wall stays on the one it had in "former", or else on the closest one.
/** @type {(home: Home, work: () => void, former?: Record<string, Part>) => void} */
function keepWalls(home, work, former = {}) {
  const shapeOn = (/** @type {Part} */ { id }) => present(home.plan?.shapes ?? []).find((shape) => shape.id === id);
  const before = located(home).flatMap((record) => {
    const spot = !record.deletedAt && record.part?.side !== undefined && partOf(home, record.part)?.spot;
    return spot && record.part ? [{ record, spot, count: shapeOn(record.part)?.points.length }] : [];
  });
  work();
  for (const { record, spot, count } of before) {
    const shape = record.part && shapeOn(record.part);
    if (!shape || shape.points.length === count) continue;
    const known = former[record.id];
    record.part = known?.id === shape.id ? structuredClone(known) : wallOf(shape, [spot.x, spot.y]).part;
    stamp(record);
  }
}

// What was about a fence that another one took in is about it again, once it is back: see "joinFences".
/** @type {(home: Home, former: Record<string, Part>, back: string[]) => void} */
function giveBack(home, former, back) {
  for (const record of located(home)) {
    const known = former[record.id];
    if (record.deletedAt || !record.part || record.part.side !== undefined || !back.includes(known?.id) || known.id === record.part.id) continue;
    record.part = structuredClone(known);
    stamp(record);
  }
}

// What shows a problem on the plan: the door, the window or the wall it is about, or else the item if it is there, otherwise the problem itself, if it has a place.
/** @type {(home: Home, problem: Problem) => { id: string, spot: Spot } | null} */
export function pinOf(home, problem) {
  const part = partOf(home, problem.part);
  if (part && problem.part) return { id: partKey(problem.part), spot: part.spot };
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
  [...drawnOn(home, id), ...openingsOn(home, id)].forEach(erase);
  placeable(home).filter(({ spot }) => spot?.levelId === id).forEach((record) => place(home, record.id, null));
  erase(level);
}

// What is typed to turn something: at most a full turn, as the calculations fail with a huge angle.
/** @param {number} turn */
export function checkTurn(turn) {
  if (!(Math.abs(turn) <= 360)) throw new AppError('angleInvalid');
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

/** @type {(home: Home, fields: { levelId: string, kind: string, points: Point[], name?: string, height?: number }) => string} */
export function addShape(home, { levelId, kind, points, name = '', height }) {
  const plan = planOf(home);
  find(plan.levels, levelId);
  const shape = { id: newId(), levelId, kind, name, points: outline(points), ...(height && { height }), updatedAt: now() };
  plan.shapes.push(shape);
  return shape.id;
}

// Where a new roof goes: over all the rooms of a level, or over the one that is touched once there is a roof. Under a smaller level, it is only over the part that
// is touched beside this level, with its water going away from it. Beside a roof, it goes on from it. Null without any room there.
/** @type {(home: Home, levelId: string, point: Point) => { points: Point[], form?: string, side?: number, slope?: number } | null} */
export function roofAt(home, levelId, point) {
  const roomsOn = (/** @type {string} */ id) => shapesOn(home, id).filter(({ kind }) => kind === 'room').sort((a, b) => surface(b.points) - surface(a.points)).map(({ points }) => points);
  const rooms = roomsOn(levelId);
  const floor = levels(home).find(({ id }) => id === levelId)?.floor ?? null;
  const [above] = floor === null ? [] : levels(home).filter((level) => level.floor !== null && level.floor > floor).sort((a, b) => Number(a.floor) - Number(b.floor));
  const over = above ? roomsOn(above.id) : [];
  if (rooms.length && over.length) return rooms.some((points) => inside(point, points)) ? besideLevel(rooms, over, point, 0.3) : null;
  const covered = roofsOn(home, levelId).length ? rooms.filter((points) => inside(point, points)).slice(-1) : rooms;
  if (!covered.length) return null;
  const points = around(covered, covered[0], 0.3);
  for (const side of [0, 1, 2, 3]) {
    const shape = roofOver(levelId, points, side);
    const from = goesOnFrom(shape, roofsBeside(home, levelId));
    if (from) return { points, form: 'shed', side, slope: gentle(shape, from, 2.3, 1.3) }; // about where the roof of the house ends, and not too close to the ground
  }
  const ridge = ridgeFrom(points, roofsBeside(home, levelId));
  return ridge ? { points, form: 'gable', side: ridge.side, slope: roofOf(ridge.roof).slope } : { points };
}
// The levels that are on the same floor: the outside is on the one of the ground.
/** @type {(home: Home, levelId: string) => string[]} */
function sameFloor(home, levelId) {
  const all = levels(home);
  const floor = all.find(({ id }) => id === levelId)?.floor ?? 0;
  return all.filter((level) => (level.floor ?? 0) === floor).map(({ id }) => id);
}
/** @type {(home: Home, levelId: string) => Shape[]} */
const roofsBeside = (home, levelId) => sameFloor(home, levelId).flatMap((id) => roofsOn(home, id));
/** @type {(levelId: string, points: Point[], side: number) => Shape} one that is not saved */
const roofOver = (levelId, points, side) => ({ id: '', name: '', levelId, kind: 'roof', points, updatedAt: '', roof: { form: 'shed', slope: SLOPE, side } });
// The side to start with. The water of a single slope goes away from the house: from the roof it goes on from, or else from the rooms it is against.
// With two slopes, the ridge goes on from the one that is at its end, or else goes along the length.
/** @type {(home: Home, levelId: string, points: Point[], form: string) => number} */
export function firstSide(home, levelId, points, form) {
  const roofs = roofsBeside(home, levelId).filter((roof) => roof.points !== points);
  if (form !== 'shed') return ridgeFrom(points, roofs)?.side ?? usualSide(points);
  const on = [0, 1, 2, 3].find((side) => goesOnFrom(roofOver(levelId, points, side), roofs));
  return on ?? awayFrom(points, sameFloor(home, levelId).flatMap((id) => shapesOn(home, id)).filter(({ kind }) => kind === 'room').map((room) => room.points)) ?? usualSide(points);
}
/** @type {(home: Home, fields: { levelId: string, points: Point[], form: string, slope: number, side?: number }) => string} */
export function addRoof(home, { levelId, points, form, slope, side = firstSide(home, levelId, points, form) }) {
  const id = addShape(home, { levelId, kind: 'roof', points });
  saveRoof(home, id, { form, slope, side });
  return id;
}
/** @type {(home: Home, id: string, fields: { form?: string, slope?: number, side?: number }) => void} what is left out does not change */
export function saveRoof(home, id, fields) {
  const shape = find(planOf(home).shapes, id);
  if (fields.slope !== undefined && !(fields.slope >= 0 && fields.slope <= STEEPEST)) throw new AppError('slopeInvalid', STEEPEST);
  const first = fields.form === 'shed' && shape.roof?.form !== 'shed' && fields.side === undefined ? { side: firstSide(home, shape.levelId, shape.points, 'shed') } : {};
  shape.roof = { ...(shape.roof ?? { form: 'flat', slope: SLOPE, side: 0 }), ...first, ...fields };
  stamp(shape);
}

// The name can be empty: the kind is shown instead. The size is the one of the whole outline along its sides, which is stretched to it.
// It is then turned, in degrees, with the shapes it is linked to. "rise" is how high a zone is, or how deep when it is negative: a room has none.
/** @type {(home: Home, id: string, fields: { name: string, kind: string, width: number, height: number, turn?: number, rise?: number }) => void} */
export function saveShape(home, id, { name, kind, width, height, turn = 0, rise = find(planOf(home).shapes, id).height ?? 0 }) {
  const shape = find(planOf(home).shapes, id);
  if (!(width >= SMALLEST && height >= SMALLEST && width <= 1000 && height <= 1000)) throw new AppError('sizeInvalid');
  if (!(Math.abs(rise) <= 20)) throw new AppError('sizeInvalid');
  checkTurn(turn);
  const before = measured(shape.points);
  shape.name = spaced(name);
  shape.kind = kind;
  if (rise && kind !== 'room') shape.height = rounded(rise);
  else delete shape.height;
  if (Math.abs(width - before.width) < 0.001 && Math.abs(height - before.height) < 0.001) stamp(shape); // the outline stays exactly as it is
  else {
    const upright = turned(shape.points, -before.turn).map(([x, y]) => /** @type {Point} */ ([before.left + ((x - before.left) * width) / before.width, before.top + ((y - before.top) * height) / before.height]));
    reshape(home, id, turned(upright, before.turn));
  }
  turnShape(home, id, turn);
}

// The wall of a room that a door or a window is on, and where along it, from 0 to 1.
/** @type {(shape: Shape, opening: Opening) => { i: number, at: number } | null} */
export function openingUnder({ points }, { x, y }) {
  const found = edges(points).map((edge, i) => ({ i, ...project([x, y], edge) })).sort((a, b) => a.away - b.away)[0];
  return found.away <= ON_WALL ? found : null;
}

const WICKET = 0.8; // meters: the width of the door that is in a garage door
const JAMB = 0.15; // and how far it is from the end

// How a garage door is, along its own direction and across it: "inwards" is 1 when the room is on the side of its "y", or else -1, and "wicket" is where the
// door that is in it starts and ends, from its middle. Null without any. Between two rooms, or in none, the room is on the side of its "y".
/** @type {(home: Home, opening: Opening) => { inwards: 1 | -1, wicket: [number, number] | null }} */
export function garageDoorOf(home, opening) {
  const rooms = shapesOn(home, opening.levelId).filter(({ kind }) => kind === 'room');
  const hasRoom = (/** @type {number} */ across) => { const [point] = turned([[opening.x, opening.y + across]], opening.angle, [opening.x, opening.y]); return rooms.some(({ points }) => inside(point, points)); };
  const inwards = !hasRoom(0.3) && hasRoom(-0.3) ? -1 : 1;
  const { wicket } = STYLES[styleOf(opening)];
  const width = Math.min(WICKET, opening.width * 0.6);
  if (!wicket) return { inwards, wicket: null };
  // From outside, towards "y", the left is where "x" goes.
  const way = (wicket === 'left' ? 1 : -1) * inwards;
  const middle = way * Math.max(0, opening.width / 2 - JAMB - width / 2);
  return { inwards, wicket: [middle - width / 2, middle + width / 2] };
}

const SAME = 0.002; // meters: what is lost when the corners are rounded
/** @type {(edge: [Point, Point], opening: Opening) => boolean} whether it is along it, and not longer */
const goesAlong = (edge, opening) => distance(...edge) >= opening.width - SAME && Math.abs(Math.sin(((angle(edge) - opening.angle) * Math.PI) / 180)) < 0.01;
// The same for what goes with a shape: a gate or a fence that is across a side, or longer than it, is not on it.
/** @type {(shape: Shape, opening: Opening) => { i: number, at: number } | null} */
function sideUnder(shape, opening) {
  if (opening.bends || isPipe(opening)) return null; // along several sides: see "surrounds"
  const found = openingUnder(shape, opening);
  return !found || !isFree(opening) || goesAlong(edges(shape.points)[found.i], opening) ? found : null;
}

// Where a wall can be touched without touching its doors and windows: the middle of its longest free part.
/** @type {(home: Home, shape: Shape, side: number) => Point} */
export function freeSpot(home, shape, side) {
  const edge = edges(shape.points)[side];
  return along(edge, clearAt(edge, openingsOn(home, shape.levelId).filter((opening) => opening.kind !== 'fence' && openingUnder(shape, opening)?.i === side)));
}
// The same for a side of a fence, out of its gates, or of a gutter, out of its downpipes.
/** @type {(home: Home, fence: Opening, side: number) => Point} */
export function freeSpan(home, fence, side) {
  const edge = spansOf(lineOf(fence))[side];
  return along(edge, clearAt(edge, [...gatesIn(home, fence).filter((gate) => goesAlong(edge, gate)), ...pipesOn(home, fence)].filter(({ x, y }) => project([x, y], edge).away <= ON_WALL)));
}
// How far along an edge the middle of its longest free part is, from 0 to 1.
/** @type {(edge: [Point, Point], openings: Opening[]) => number} */
function clearAt(edge, openings) {
  const half = (/** @type {Opening} */ { width }) => width / 2 / Math.max(SMALLEST, distance(...edge));
  const taken = openings.map((opening) => { const { at } = project([opening.x, opening.y], edge); return [at - half(opening), at + half(opening)]; }).sort(([a], [b]) => a - b);
  let [end, best] = [0, { long: 0, at: 0.5 }];
  for (const [from, to] of [...taken, [1, 1]]) {
    if (from - end > best.long + 1e-6) best = { long: from - end, at: (from + end) / 2 };
    end = Math.max(end, to);
  }
  return best.at;
}
// Whether an opening is on the wall of a room, other than some of the shapes. For a gate or a fence, the side of a zone counts too.
/** @type {(home: Home, opening: Opening, except?: string[]) => boolean} */
const onRoom = (home, opening, except = []) => shapesOn(home, opening.levelId).some((other) => (other.kind === 'room' || isFree(opening)) && !except.includes(other.id) && sideUnder(other, opening));

// Both ends of a door, a window, a gate or a fence.
/** @type {(opening: Pick<Opening, 'x' | 'y' | 'angle' | 'width'>) => [Point, Point]} */
export function endsOf({ x, y, angle: turn, width }) {
  const [right, down] = [(Math.cos((turn * Math.PI) / 180) * width) / 2, (Math.sin((turn * Math.PI) / 180) * width) / 2];
  return [[x - right, y - down], [x + right, y + down]];
}

// The corners of a fence, from an end to the other: its bends are saved in its own frame, so that they follow it when it is moved or turned, even by a version
// that does not know them.
/** @type {(opening: Opening) => Point[]} */
export function lineOf(opening) {
  const [start, end] = endsOf(opening);
  return [start, ...turned((opening.bends ?? []).map(([right, down]) => [opening.x + right, opening.y + down]), opening.angle, [opening.x, opening.y]), end];
}
/** @type {(points: Point[]) => [Point, Point][]} the sides of a line that is not closed */
export const spansOf = (points) => points.slice(1).map((point, i) => [points[i], point]);
/** @type {(opening: Opening) => number} */
export const lengthOf = (opening) => (opening.bends ? spansOf(lineOf(opening)).reduce((sum, span) => sum + distance(...span), 0) : opening.width);
// The side of a fence that is the closest to a point.
/** @type {(opening: Opening, point: Point) => [Point, Point]} */
const spanAt = (opening, point) => spansOf(lineOf(opening)).map((span) => ({ span, away: project(point, span).away })).sort((a, b) => a.away - b.away)[0].span;
// The middle of a fence, along it: the one between its ends can be far from it.
/** @type {(opening: Opening) => { x: number, y: number }} */
function halfway(opening) {
  if (!opening.bends) return { x: opening.x, y: opening.y };
  let left = lengthOf(opening) / 2;
  for (const span of spansOf(lineOf(opening))) {
    const long = distance(...span);
    if (long >= left) { const [x, y] = along(span, left / (long || 1)); return { x: rounded(x), y: rounded(y) }; }
    left -= long;
  }
  return { x: opening.x, y: opening.y };
}

const CLOSED = 0.001; // meters: the width of a fence whose ends are at the same place. None at all would not be read
// The other way round: the fence that goes through some points. A corner in the middle of a straight line is kept, as it is perhaps about to be moved.
/** @type {(points: Point[]) => Trace} */
export function traced(points) {
  const [start, end] = [points[0], points[points.length - 1]];
  const where = spanned(start, end);
  if (points.length < 3) return { ...where, bends: undefined };
  const { x, y, angle: turn } = where;
  return { ...where, width: Math.max(CLOSED, where.width), bends: turned(points.slice(1, -1), -turn, [x, y]).map(([right, down]) => [rounded(right - x), rounded(down - y)]) };
}

// The other way round: what goes from a point to another one.
/** @type {(from: Point, to: Point) => { x: number, y: number, angle: number, width: number }} */
export const spanned = (from, to) => { const [x, y] = along([from, to], 0.5); return { x: rounded(x), y: rounded(y), angle: rounded(angle([from, to])), width: rounded(distance(from, to)) }; };

// A fence with another length: the end that is at a corner of a shape stays where it is, or else the first one.
/** @type {(home: Home, fence: Opening, length: number) => { x: number, y: number, angle: number, width: number }} */
export function lengthened(home, fence, length) {
  const [start, end] = endsOf(fence);
  const isCorner = (/** @type {Point} */ point) => shapesOn(home, fence.levelId).some(({ points }) => points.some((corner) => distance(corner, point) <= ON_WALL));
  const last = isCorner(end) && !isCorner(start);
  const [x, y] = along(last ? [end, start] : [start, end], length / 2 / fence.width);
  return { x: rounded(x), y: rounded(y), angle: fence.angle, width: length };
}

// Where an opening goes on an edge, as close as possible to a place of it: it does not go beyond the corners, and is made narrower if it has to.
/** @type {(edge: [Point, Point], at: number, width: number) => { x: number, y: number, width: number }} */
function fitted(edge, at, width) {
  const length = distance(...edge);
  const fitting = Math.min(width, length);
  const margin = fitting / 2 / length;
  const [x, y] = along(edge, Math.max(margin, Math.min(1 - margin, at)));
  return { x: rounded(x), y: rounded(y), width: rounded(fitting) };
}

// Whether a fence with corners is along the sides of some shapes: it then goes with them.
/** @type {(shapes: Shape[], opening: Opening) => boolean} */
const surrounds = (shapes, opening) => Boolean(opening.bends) && spansOf(lineOf(opening)).every((span) => shapes.some(({ points }) => edges(points).some((edge) => span.every((point) => project(point, edge).away <= ON_WALL))));

// Gives another outline to a shape. The doors and windows of a wall that changes follow it, unless they are also on the wall of another room.
// A fence that is as long as its side stays so, and goes on each of both parts when a corner is added to it.
/** @type {(home: Home, id: string, points: Point[]) => void} */
export function reshape(home, id, points) {
  const shape = find(planOf(home).shapes, id);
  const next = outline(points);
  const [before, after] = [edges(shape.points), edges(next)];
  const gutters = openingsOn(home, shape.levelId).filter((opening) => styleOf(opening) === 'gutter').map((gutter) => ({ gutter, was: { ...gutter }, pipes: pipesOn(home, gutter) }));
  const same = (/** @type {[Point, Point]} */ edge, /** @type {[Point, Point]} */ other) => JSON.stringify(edge) === JSON.stringify(other);
  for (const opening of openingsOn(home, shape.levelId)) {
    const wall = sideUnder(shape, opening);
    if (!wall || after.some((edge) => same(edge, before[wall.i])) || onRoom(home, opening, [id])) continue;
    let target = after[wall.i];
    const whole = opening.kind === 'fence' && opening.width >= distance(...before[wall.i]) - SAME;
    let { at } = wall;
    if (next.length !== shape.points.length) { // a corner was added or removed: the closest of the new walls replaces the one that is gone
      const fresh = after.filter((edge) => distance(...edge) >= SMALLEST && !before.some((other) => same(edge, other)));
      const [nearest] = fresh.map((edge) => ({ edge, ...project([opening.x, opening.y], edge) })).sort((a, b) => a.away - b.away);
      if (!nearest) continue;
      target = nearest.edge;
      ({ at } = nearest);
      if (whole && next.length > shape.points.length) {
        for (const edge of fresh.filter((one) => one !== nearest.edge)) planOf(home).openings.push({ ...structuredClone(opening), id: newId(), ...spanned(...edge), updatedAt: now() });
      }
    }
    if (distance(...target) < (isFree(opening) && !whole ? opening.width - SAME : SMALLEST)) continue; // no room for it there
    Object.assign(opening, fitted(target, at, whole ? distance(...target) : opening.width), { angle: rounded(opening.angle + angle(target) - angle(before[wall.i])) });
    stamp(opening);
  }
  if (next.length === shape.points.length) {
    for (const fence of openingsOn(home, shape.levelId).filter((opening) => surrounds([shape], opening))) {
      const line = lineOf(fence);
      const moved = line.map((point) => { const i = shape.points.findIndex((corner) => distance(corner, point) <= ON_WALL); return i < 0 ? point : next[i]; });
      if (JSON.stringify(moved) === JSON.stringify(line)) continue;
      Object.assign(fence, traced(moved));
      stamp(fence);
    }
  }
  for (const { gutter, was, pipes } of gutters) follow(pipes, was, gutter);
  keepWalls(home, () => { shape.points = next; });
  stamp(shape);
  // A place that is no longer in the room is forgotten: it must not come back later.
  for (const item of placedIn(home, [shape])) {
    if (isIn(shape, item.spot)) continue;
    delete (/** @type {Item} */ (item)).spot;
    stamp(item);
  }
}

// The exact length of a side, in meters, and its angle with the side before it, in degrees. What is left out does not change.
/** @type {(home: Home, id: string, side: number, fields: { length?: number, corner?: number }) => void} */
export function saveSide(home, id, side, { length, corner }) {
  let { points } = find(planOf(home).shapes, id);
  if (!points[side]) throw new AppError('notFound');
  if (length !== undefined) {
    if (!(length >= 0.1 && length <= 1000)) throw new AppError('sizeInvalid');
    if (sideOf(points, side).length < 0.001) throw new AppError('shapeInvalid');
    points = withLength(points, side, length);
  }
  if (corner !== undefined) {
    if (!(corner > 0 && corner < 360)) throw new AppError('angleInvalid');
    points = withCorner(points, side, corner);
  }
  reshape(home, id, points);
}

// The shapes that move with one, itself included.
/** @type {(home: Home, shape: Shape) => Shape[]} */
export const together = (home, shape) => drawnOn(home, shape.levelId).filter(({ id, group }) => id === shape.id || (group !== undefined && group === shape.group));

// Two shapes then move and turn together, with those each one was already linked to. Nothing else about them changes.
/** @type {(home: Home, id: string, otherId: string) => void} */
export function linkShapes(home, id, otherId) {
  const [shape, other] = [id, otherId].map((one) => find(planOf(home).shapes, one));
  if (shape.levelId !== other.levelId) throw new AppError('notFound');
  const all = new Set([...together(home, shape), ...together(home, other)]);
  const group = newId(); // a new one: a shape deleted meanwhile, or linked on another device, does not come along
  for (const one of all) {
    one.group = group;
    stamp(one);
  }
}

// The shape is on its own again. The others stay linked, if there are several.
/** @type {(home: Home, id: string) => void} */
export function unlinkShape(home, id) {
  const shape = find(planOf(home).shapes, id);
  const others = together(home, shape).filter((other) => other !== shape);
  for (const one of others.length === 1 ? [shape, ...others] : [shape]) {
    delete one.group;
    stamp(one);
  }
}

// What a shape and those linked to it turn around: it stays in place when they turn.
/** @type {(home: Home, shape: Shape) => Point} */
export function pivotOf(home, shape) {
  const points = together(home, shape).flatMap((one) => one.points);
  return [points.reduce((sum, [x]) => sum + x, 0) / points.length, points.reduce((sum, [, y]) => sum + y, 0) / points.length];
}

// Moves a shape with those linked to it, and turns them. Their doors and windows follow, unless they are also on the wall of another room.
/** @type {(home: Home, id: string, frame: Frame) => void} */
function carry(home, id, frame) {
  const shape = find(planOf(home).shapes, id);
  const shapes = together(home, shape);
  const ids = shapes.map((one) => one.id);
  const beside = openingsOn(home, shape.levelId).filter((opening) => surrounds(shapes, opening) || (shapes.some((one) => sideUnder(one, opening)) && !onRoom(home, opening, ids)));
  const openings = [...beside, ...beside.flatMap((opening) => pipesOn(home, opening))];
  const items = placedIn(home, shapes);
  const next = laid({ shapes, openings: [...openings, ...items.map(({ spot: { x, y } }) => ({ kind: '', x, y, angle: 0, width: 1 }))] }, frame);
  shapes.forEach((one, i) => { one.points = next.shapes[i].points; stamp(one); });
  openings.forEach((one, i) => { const { x, y, angle: turn } = next.openings[i]; Object.assign(one, { x, y, angle: rounded(turn % 360) }); stamp(one); });
  items.forEach((item, i) => { const { x, y } = next.openings[openings.length + i]; item.spot = { ...item.spot, x: rounded(x), y: rounded(y) }; stamp(item); });
}

/** @type {(home: Home, id: string, right: number, down: number) => void} */
export const moveShape = (home, id, right, down) => carry(home, id, { x: right, y: down, angle: 0, scale: 1 });

// The level of the house that another one is put in line with: the closest one below that has rooms, or else above. The outside has none.
/** @type {(home: Home, levelId: string) => Level | null} */
export function besideOf(home, levelId) {
  const house = levels(home).filter(({ floor }) => floor !== null);
  const i = house.findIndex(({ id }) => id === levelId);
  const hasRooms = (/** @type {Level} */ { id }) => shapesOn(home, id).some(({ kind }) => kind === 'room');
  return i < 0 ? null : [...house.slice(0, i).reverse(), ...house.slice(i + 1)].find(hasRooms) ?? null;
}

// Moves all that is on a level, and turns it around its middle.
/** @type {(home: Home, levelId: string, move: Point, degrees?: number) => void} */
export function moveLevel(home, levelId, [right, down], degrees = 0) {
  const [shapes, openings] = [drawnOn(home, levelId), openingsOn(home, levelId)];
  const records = placeable(home).filter(({ spot }) => spot?.levelId === levelId);
  if (!shapes.length || (!right && !down && !degrees)) return;
  const box = bounds(shapes.flatMap(({ points }) => points));
  const [[x, y]] = turned([[0, 0]], degrees, [(box.left + box.right) / 2, (box.top + box.bottom) / 2]);
  const next = laid({ shapes, openings: [...openings, ...records.map(({ spot }) => ({ kind: '', x: spot?.x ?? 0, y: spot?.y ?? 0, angle: 0, width: 1 }))] }, { x: x + right, y: y + down, angle: degrees, scale: 1 });
  shapes.forEach((one, i) => { one.points = next.shapes[i].points; stamp(one); });
  openings.forEach((one, i) => { const { x: u, y: v, angle: turn } = next.openings[i]; Object.assign(one, { x: u, y: v, angle: rounded(turn % 360) }); stamp(one); });
  records.forEach((one, i) => { const { x: u, y: v } = next.openings[openings.length + i]; one.spot = { levelId, x: rounded(u), y: rounded(v) }; stamp(one); });
}

// How far a level has to go to be in a corner of the one it is put in line with: the top left one, or the next one if it is already in one of them.
// A smaller level can be over any part of the other one.
/** @type {(home: Home, levelId: string) => Point} */
export function gapOf(home, levelId) {
  const beside = besideOf(home, levelId);
  if (!beside || !shapesOn(home, levelId).length) return [0, 0];
  const [from, to] = [levelId, beside.id].map((id) => { const all = shapesOn(home, id); const rooms = all.filter(({ kind }) => kind === 'room'); return bounds((rooms.length ? rooms : all).flatMap(({ points }) => points)); });
  const gaps = /** @type {['left' | 'right', 'top' | 'bottom'][]} */ ([['left', 'top'], ['right', 'top'], ['right', 'bottom'], ['left', 'bottom']]).map(([x, y]) => /** @type {Point} */ ([rounded(to[x] - from[x]), rounded(to[y] - from[y])]));
  const here = gaps.findIndex(([x, y]) => !x && !y);
  return [...gaps.slice(here + 1), ...gaps].find(([x, y]) => x || y) ?? [0, 0];
}

/** @type {(home: Home, id: string, degrees: number) => void} */
export function turnShape(home, id, degrees) {
  if (!degrees) return;
  const [[x, y]] = turned([[0, 0]], degrees, pivotOf(home, find(planOf(home).shapes, id)));
  carry(home, id, { x, y, angle: degrees, scale: 1 });
}

// Its doors and windows go with it, except on a wall shared with another room. A gate and a fence stay: they can be anywhere.
/** @type {(home: Home, id: string) => void} */
export function deleteShape(home, id) {
  const shape = find(planOf(home).shapes, id);
  erase(shape);
  openingsOn(home, shape.levelId).filter((opening) => !isFree(opening) && openingUnder(shape, opening) && !onRoom(home, opening)).forEach(erase);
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

// Where a gate or a fence goes near a point: on the side of any shape, a zone too, on a fence for a gate, or else right there. A side that is a little too short is only
// for one that is "fresh", which takes its width.
/** @type {(home: Home, levelId: string, point: Point, reach: number, gate: { kind?: string, width: number, angle: number }, fresh?: boolean) => { x: number, y: number, angle: number, width: number }} */
export function gateAt(home, levelId, point, reach, { kind, width, angle: turn }, fresh = false) {
  const fences = kind === 'fence' ? [] : openingsOn(home, levelId).filter((one) => familyOf(one) === 'fence').flatMap((one) => spansOf(lineOf(one)));
  const sides = [...shapesOn(home, levelId).flatMap(({ points }) => edges(points)), ...fences].filter((edge) => distance(...edge) >= (fresh ? width / 2 : width - SAME));
  const [nearest] = sides.map((edge) => ({ edge, ...project(point, edge) })).sort((a, b) => a.away - b.away);
  if (!nearest || nearest.away > reach) return { x: rounded(point[0]), y: rounded(point[1]), angle: turn, width };
  return { angle: rounded(angle(nearest.edge)), ...fitted(nearest.edge, nearest.at, width) };
}

// Where a new fence goes near a point: all along the side of a zone, or else right there. A gutter is along the wall of a room, or of the house when it is seen from outside.
/** @type {(home: Home, levelId: string, point: Point, reach: number, width: number, gutter?: boolean) => { x: number, y: number, angle: number, width: number }} */
export function fenceAt(home, levelId, point, reach, width, gutter = false) {
  const shapes = gutter && levelId === OUTSIDE ? shapesOn(home, GROUND) : shapesOn(home, levelId);
  const sides = [...shapes.filter(({ kind }) => (kind === 'room') === gutter), ...(gutter ? roofsOn(home, levelId) : [])].flatMap(({ points }) => edges(points)).filter((edge) => distance(...edge) >= SMALLEST);
  const [nearest] = sides.map((edge) => ({ edge, ...project(point, edge) })).sort((a, b) => a.away - b.away);
  return nearest && nearest.away <= reach ? spanned(...nearest.edge) : { x: rounded(point[0]), y: rounded(point[1]), angle: 0, width };
}
// Where a downpipe goes near a point: on a gutter, up to its ends, or else right there.
/** @type {(home: Home, levelId: string, point: Point, reach: number) => { x: number, y: number, angle: number, width: number }} */
export function pipeAt(home, levelId, point, reach) {
  const spans = openingsOn(home, levelId).filter((one) => styleOf(one) === 'gutter').flatMap((one) => spansOf(lineOf(one)));
  const [nearest] = spans.map((span) => ({ span, ...project(point, span) })).sort((a, b) => a.away - b.away);
  const [x, y] = nearest && nearest.away <= reach ? along(nearest.span, nearest.at) : point;
  return { x: rounded(x), y: rounded(y), angle: 0, width: STYLES.downpipe.width };
}

/** @type {(width: number, kind: string) => void} */
function checkWidth(width, kind) {
  if (!(width >= SMALLEST && width <= (kind === 'fence' ? 1000 : 20))) throw new AppError('sizeInvalid');
}

// Each side of a fence that turns has a length, and so does the whole of it.
/** @param {Point[]} points */
function checkLine(points) {
  const long = spansOf(points).map((span) => distance(...span));
  if (!(Math.min(...long) >= SMALLEST - SAME && long.reduce((sum, one) => sum + one, 0) <= 1000)) throw new AppError('sizeInvalid');
}

/** @type {(home: Home, fields: { levelId: string, kind: string, style?: string, x: number, y: number, angle: number, width: number, bends?: Point[] }) => string} */
export function addOpening(home, fields) {
  const plan = planOf(home);
  find(plan.levels, fields.levelId);
  const opening = { id: newId(), ...fields, updatedAt: now() };
  if (opening.bends) checkLine(lineOf(opening));
  else { checkWidth(fields.width, fields.kind); delete opening.bends; }
  plan.openings.push(opening);
  return opening.id;
}

// Where a block that is not on the plan yet would be: around a point, turned and stretched.
/** @type {(block: Block, frame: Frame) => Block} */
export function laid({ shapes, openings }, { x, y, angle: turn, scale }) {
  /** @type {(point: Point) => Point} */
  const move = (point) => { const [[a, b]] = turned([point], turn); return [rounded(x + a * scale), rounded(y + b * scale)]; };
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
  checkTurn(turn);
  return { ...frame, scale: (frame.scale * width) / before, angle: (frame.angle + turn) % 360 };
}

// What it holds is then like what is drawn by hand.
/** @type {(home: Home, levelId: string, block: Block) => void} */
export function addBlock(home, levelId, { shapes, openings }) {
  for (const shape of shapes) addShape(home, { levelId, ...shape });
  for (const opening of openings) addOpening(home, { levelId, ...opening });
}

/** @type {(home: Home, id: string, changes: { width?: number, x?: number, y?: number, angle?: number, bends?: Point[], kind?: string, style?: string, height?: number, depth?: number }) => void} "style" goes with "kind", and is left out for the kind alone */
export function changeOpening(home, id, changes) {
  const opening = find(planOf(home).openings, id);
  const wanted = { ...opening, ...changes };
  if (wanted.bends) checkLine(lineOf(wanted));
  else if (changes.width !== undefined) checkWidth(changes.width, wanted.kind);
  for (const size of [changes.height, changes.depth]) if (size !== undefined && !(size >= 0.05 && size <= 20)) throw new AppError('sizeInvalid');
  const held = familyOf(opening) === 'fence' ? gatesIn(home, opening) : pipesOn(home, opening);
  const before = { ...opening };
  if (changes.kind) delete opening.style;
  Object.assign(opening, changes);
  if (!opening.bends) delete opening.bends;
  // What is usual is not saved.
  const usual = STYLES[styleOf(opening)];
  if (changes.height !== undefined && changes.height === usual.height) delete opening.height;
  if (changes.depth !== undefined && changes.depth === usual.depth) delete opening.depth;
  if (changes.kind && usual.depth === undefined) delete opening.depth;
  // The longest wall under it, if it is shared by two rooms. A gate or a fence that is turned, or too long for the side it was on, is no longer on it.
  const [wall] = shapesOn(home, opening.levelId).flatMap((shape) => {
    const found = sideUnder(shape, opening);
    return found ? [{ edge: edges(shape.points)[found.i], at: found.at }] : [];
  }).sort((a, b) => distance(...b.edge) - distance(...a.edge));
  if (wall) {
    if (opening.width > rounded(distance(...wall.edge)) + (isFree(opening) ? SAME : 0)) throw new AppError('widerThanWall');
    Object.assign(opening, fitted(wall.edge, wall.at, opening.width));
  }
  stamp(opening);
  follow(held, before, opening);
}

// A fence that is moved takes its gates, and a gutter its downpipes. One that has another length or other corners leaves them where they are, or as close as possible.
/** @type {(held: Opening[], before: Opening, opening: Opening) => void} */
function follow(held, before, opening) {
  const isWhole = opening.width === before.width && JSON.stringify(opening.bends) === JSON.stringify(before.bends);
  for (const one of held) {
    const moved = isWhole ? turned([[opening.x + one.x - before.x, opening.y + one.y - before.y]], opening.angle - before.angle, [opening.x, opening.y])[0] : /** @type {Point} */ ([one.x, one.y]);
    const edge = spanAt(opening, moved);
    if (distance(...edge) < one.width - SAME) continue;
    const turn = isWhole ? opening.angle - before.angle : angle(edge) - angle(spanAt(before, moved));
    const { at } = project(moved, edge);
    const [x, y] = along(edge, at);
    const next = isPipe(one) ? { x: rounded(x), y: rounded(y) } : { ...fitted(edge, at, one.width), width: one.width, angle: rounded((one.angle + turn) % 360) };
    if (Object.entries(next).every(([key, value]) => one[/** @type {'x' | 'y' | 'width' | 'angle'} */ (key)] === value)) continue;
    Object.assign(one, next);
    stamp(one);
  }
}

// The parts of a fence between its gates, each one with its corners.
/** @type {(fence: Opening, openings: Opening[]) => Point[][]} */
export function runsOf(fence, openings) {
  /** @type {Point[][]} */
  const runs = [[]];
  for (const span of spansOf(lineOf(fence))) {
    const long = distance(...span);
    const gates = openings.filter(({ kind }) => kind === 'gate' && familyOf(fence) === 'fence').flatMap((gate) => {
      const [from, to] = endsOf(gate).map((point) => project(point, span));
      return from.away < ON_WALL && to.away < ON_WALL ? [[from.at, to.at].map((at) => at * long).sort((a, b) => a - b)] : [];
    }).sort(([a], [b]) => a - b);
    let done = 0;
    for (const [from, to] of [...gates, [long, long]]) {
      const run = runs[runs.length - 1];
      if (from - done > 0.01) run.push(...(run.length ? [] : [along(span, done / long)]), along(span, from / long));
      if (from < long) runs.push([]);
      done = Math.max(done, to);
    }
  }
  return runs.filter((run) => run.length > 1);
}

// The downpipes of a gutter.
/** @type {(home: Home, gutter: Opening) => Opening[]} */
const pipesOn = (home, gutter) => (styleOf(gutter) === 'gutter' ? openingsOn(home, gutter.levelId).filter((one) => isPipe(one) && spansOf(lineOf(gutter)).some((span) => project([one.x, one.y], span).away <= ON_WALL)) : []);

// The gates that are in a fence.
/** @type {(home: Home, fence: Opening) => Opening[]} */
const gatesIn = (home, fence) => openingsOn(home, fence.levelId).filter((gate) => gate.kind === 'gate' && spansOf(lineOf(fence)).some((span) => goesAlong(span, gate) && project([gate.x, gate.y], span).away <= ON_WALL));

// An exact length for a side of a fence, in meters, or another angle with the side before it.
/** @type {(home: Home, id: string, side: number, fields: { length?: number, corner?: number }) => void} */
export function saveSpan(home, id, side, { length, corner }) {
  let line = lineOf(find(planOf(home).openings, id));
  if (!line[side + 1]) throw new AppError('notFound');
  if (length !== undefined) {
    if (!(length >= 0.1 && length <= 1000)) throw new AppError('sizeInvalid');
    line = withSpan(line, side, length);
  }
  if (corner !== undefined) {
    if (!(corner > 0 && corner < 360)) throw new AppError('angleInvalid');
    line = withBend(line, side, corner);
  }
  changeOpening(home, id, traced(line));
}

// The fences of the same kind that touch this one by an end, one after the other: they can be a single one.
/** @type {(home: Home, fence: Opening) => { others: Opening[], points: Point[] }} */
export function continuing(home, fence) {
  const same = (/** @type {Opening} */ one) => one.kind === 'fence' && !isPipe(one) && styleOf(one) === styleOf(fence) && JSON.stringify(bulkOf(one)) === JSON.stringify(bulkOf(fence));
  let left = openingsOn(home, fence.levelId).filter((one) => one.id !== fence.id && same(one));
  /** @type {Opening[]} */
  const others = [];
  let points = lineOf(fence);
  const touches = (/** @type {Point} */ point, /** @type {Point} */ other) => distance(point, other) <= ON_WALL;
  for (;;) {
    const [first, last] = [points[0], points[points.length - 1]];
    if (touches(first, last) && points.length > 2) break; // it already goes all around
    const next = left.map((one) => ({ one, line: lineOf(one) })).find(({ line }) => [line[0], line[line.length - 1]].some((end) => touches(end, first) || touches(end, last)));
    if (!next) break;
    const { one, line } = next;
    const atLast = touches(line[0], last) || touches(line[line.length - 1], last);
    const way = touches(line[0], atLast ? last : first) ? line : [...line].reverse();
    points = atLast ? [...points, ...way.slice(1)] : [...way.slice(1).reverse(), ...points];
    others.push(one);
    left = left.filter((other) => other !== one);
  }
  return { others, points };
}

// Makes a single fence of those that continue it. What was about the others is then about it: items, problems, tasks and what was done.
/** @type {(home: Home, id: string) => void} */
export function joinFences(home, id) {
  const fence = find(planOf(home).openings, id);
  const { others, points } = continuing(home, fence);
  if (!others.length) return;
  const straight = points.filter((point, i) => !i || i === points.length - 1 || project(point, [points[i - 1], points[i + 1]]).away > 0.01);
  const trace = traced(straight);
  if (trace.bends) checkLine(straight);
  for (const record of [...home.items, ...(home.problems ?? []), ...home.tasks, ...home.entries]) {
    if (record.deletedAt || !others.some((one) => one.id === record.part?.id)) continue;
    record.part = { id };
    stamp(record);
  }
  others.forEach(erase);
  Object.assign(fence, trace);
  if (!fence.bends) delete fence.bends;
  stamp(fence);
}

/** @type {(home: Home, id: string) => void} */
export const deleteOpening = (home, id) => erase(find(planOf(home).openings, id));

/** @type {(home: Home) => (Item | Problem)[]} */
const placeable = (home) => [...present(home.items), ...present(home.problems ?? [])];

// Puts an item on a wall, a door, a window, a gate or a fence, or takes it off with null. In the room that this part is, if it has no other one.
/** @type {(home: Home, id: string, part: Part | null, inRoom?: boolean) => void} without "inRoom", its room was just chosen */
export function mount(home, id, part, inRoom = true) {
  const item = find(home.items, id);
  if (part && (item.holds || !partOf(home, part))) throw new AppError('notFound');
  if (part) {
    item.part = structuredClone(part);
    delete item.spot; // it is where the part is
    const room = partOf(home, part)?.rooms.map((shape) => roomAt(home, shape.id)).find((one) => one?.areaId === item.areaId);
    if (inRoom && room && !item.insideId && !item.groupId) { item.insideId = room.id; hold(home, item); }
  } else delete item.part;
  stamp(item);
}

// The part that an item is on once it is moved to a spot: further along the same walls, or none any more.
/** @type {(home: Home, part: Part, spot: Spot, reach: number) => Part | null} */
function movedAlong(home, part, { levelId, x, y }, reach) {
  const [found, beside] = [partOf(home, part), besidePart(home, part)];
  if (!found || !beside || found.spot.levelId !== levelId) return null;
  if (part.side === undefined) return distance([x, y], [beside.x, beside.y]) <= reach - BESIDE ? part : null;
  const { part: next, away } = wallOf(found.rooms[0], [x, y]);
  return away <= reach ? next : null;
}

// Puts an item or a problem on the plan, moves it there, or takes it off with null: it is then no longer a room of the plan.
// What is a room of the plan stays in it: a place elsewhere changes nothing.
/** @type {(home: Home, id: string, spot: Spot | null, reach?: number) => void} */
export function place(home, id, spot, reach = REACH) {
  const record = find(placeable(home), id);
  if (!('since' in record)) {
    const on = spot && mountOf(home, record);
    const next = on && movedAlong(home, on, spot, reach);
    if (next) {
      record.part = next;
      stamp(record);
      return;
    }
    delete record.part;
  }
  if (spot) {
    find(planOf(home).levels, spot.levelId);
    const shape = shapeOf(home, record);
    if (shape && !isIn(shape, spot)) return;
    record.spot = { levelId: spot.levelId, x: rounded(spot.x), y: rounded(spot.y) };
  } else {
    delete record.spot;
    if ('shapeId' in record) delete record.shapeId;
  }
  stamp(record);
}

// Tells which room of the plan an item is, or none with null.
/** @type {(home: Home, id: string, shapeId: string | null) => void} */
export function linkRoom(home, id, shapeId) {
  const item = find(home.items, id);
  if ((item.shapeId ?? null) === shapeId) return;
  if (shapeId) {
    find(planOf(home).shapes, shapeId);
    if (!item.holds) throw new AppError('notFound');
    item.shapeId = shapeId;
    delete item.spot; // it is where the room is
  } else delete item.shapeId;
  stamp(item);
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
  rooms: Object.fromEntries(present(home.items).flatMap(({ id, shapeId }) => (shapeId ? [[id, shapeId]] : []))),
  mounts: Object.fromEntries(present(home.items).flatMap(({ id, part }) => (part ? [[id, part]] : []))),
});

// The room of each item, or an empty text, to come back to it with the wall that put it there.
/** @type {(home: Home) => Record<string, string>} */
export const insidesOn = (home) => Object.fromEntries(present(home.items).map(({ id, insideId = '' }) => [id, insideId]));

// Only what differs is changed, as a new change: another device must see it as the most recent one. "parts" comes from "partsOn" and "insides" from "insidesOn", at the same time as the plan.
/** @type {(home: Home, text: string, parts?: Record<string, Part>, insides?: Record<string, string>) => void} */
export function restore(home, text, parts, insides) {
  const gone = (home.plan?.openings ?? []).filter(({ deletedAt }) => deletedAt).map(({ id }) => id);
  keepWalls(home, () => comeBack(home, JSON.parse(text), insides), parts);
  const openings = present(home.plan?.openings ?? []).map(({ id }) => id);
  if (parts) giveBack(home, parts, openings.filter((id) => gone.includes(id)));
}

/** @type {(home: Home, wanted: { lists: Record<string, Dated[]>, spots: Record<string, Spot>, rooms: Record<string, string>, mounts: Record<string, Part> }, insides?: Record<string, string>) => void} */
function comeBack(home, wanted, insides) {
  // The rooms that the walls gave: one that was chosen since is not one of them.
  const given = new Map(present(home.items).map((item) => [item.id, (partOf(home, item.part)?.rooms ?? []).flatMap((shape) => roomAt(home, shape.id)?.id ?? [])]));
  for (const [name, records] of Object.entries(lists(home))) {
    for (const record of records) {
      const before = wanted.lists[name].find((/** @type {Dated} */ { id }) => id === record.id);
      if (!before && !record.deletedAt) erase(record);
      if (!before || (!record.deletedAt && JSON.stringify(content(record)) === JSON.stringify(before))) continue;
      for (const key of Object.keys(record)) if (key !== 'updatedAt' && !(key in before)) delete record[key]; // such as its deletion, or what it was linked to
      Object.assign(record, before); // without its dates
      stamp(record);
    }
  }
  for (const record of placeable(home)) {
    const before = wanted.spots[record.id];
    if (JSON.stringify(record.spot) === JSON.stringify(before)) continue;
    if (before) record.spot = before;
    else delete record.spot;
    stamp(record);
  }
  for (const item of present(home.items)) {
    const before = item.holds ? wanted.rooms[item.id] : undefined;
    const part = wanted.mounts[item.id];
    if (item.shapeId === before && JSON.stringify(item.part) === JSON.stringify(part)) continue;
    if (before) item.shapeId = before;
    else delete item.shapeId;
    if (insides?.[item.id] !== undefined && Boolean(item.part) !== Boolean(part) && (!item.insideId || given.get(item.id)?.includes(item.insideId))) {
      if (insides[item.id]) item.insideId = insides[item.id];
      else delete item.insideId;
      hold(home, item);
    }
    if (part) item.part = part;
    else delete item.part;
    stamp(item);
  }
}

// The corners of a picture on the plan. "x" and "y" are its middle, "scale" the meters of a pixel.
/** @type {(picture: Placed) => Point[]} */
export function cornersOf({ x, y, scale, angle: turn, width, height }) {
  const [right, down] = [(width * scale) / 2, (height * scale) / 2];
  return turned([[-right, -down], [right, -down], [right, down], [-right, down]], turn).map(([a, b]) => [x + a, y + b]);
}

// The place of a picture once the distance between two of its points is known. The first one stays where it is.
/** @type {(picture: Placed, from: Point, to: Point, meters: number) => { x: number, y: number, scale: number }} */
export function scaledTo({ x, y, scale }, from, to, meters) {
  const factor = meters / distance(from, to);
  if (!(meters > 0 && meters <= 10000 && Number.isFinite(factor))) throw new AppError('sizeInvalid');
  return { x: from[0] + (x - from[0]) * factor, y: from[1] + (y - from[1]) * factor, scale: scale * factor };
}

// Fingers never move in a perfect line: what is below these limits is not meant, and what is above starts from zero.
const [LEAST_TURN, LEAST_ZOOM] = [3, 0.04]; // degrees, and about 4%
/** @type {(value: number, least: number) => number} */
const meant = (value, least) => Math.sign(value) * Math.max(0, Math.abs(value) - least);

// Where a picture or an imported plan, and the marks on it, go when two fingers that were on some points come to other ones.
/** @type {(placed: Frame & { width: number }, marks: Point[], from: [Point, Point], to: [Point, Point], widest?: number) => { place: { x: number, y: number, angle: number, scale: number }, marks: Point[] }} */
export function pinched({ x, y, angle: before, scale, width }, marks, from, to, widest = 10000) {
  const turn = angle(to) - angle(from);
  const degrees = meant(turn - 360 * Math.round(turn / 360), LEAST_TURN);
  const wanted = Math.exp(meant(Math.log(Math.max(0.001, distance(...to)) / Math.max(0.001, distance(...from))), LEAST_ZOOM));
  const wide = scale * width; // at least 1 m and at most "widest", unless it was already beyond
  const factor = Math.min(Math.max(wide, widest), Math.max(Math.min(wide, 1), wanted * wide)) / wide;
  const [[a, b], [u, v]] = [along(from, 0.5), along(to, 0.5)];
  const [center, ...moved] = turned([[x, y], ...marks], degrees, [a, b]).map(([p, q]) => /** @type {Point} */ ([u + (p - a) * factor, v + (q - b) * factor]));
  return { place: { x: center[0], y: center[1], angle: (before + degrees) % 360, scale: scale * factor }, marks: moved };
}
