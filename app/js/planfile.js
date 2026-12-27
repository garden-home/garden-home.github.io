// Makes a block of rooms, doors and windows from the lines of a DXF file. The names of the layers help when they are known, but are not needed.
import { readDxf } from './dxf.js';
import { AppError, codeOf } from './errors.js';
import { angle, bounds, distance, edges, inside, project, rounded } from './geometry.js';
import { crossing, enclosed } from './outlines.js';
import { spaced } from './text.js';

/** @typedef {[Point, Point]} Segment */
/** @typedef {{ kind: string, points: Point[] }} Mark a door or a window, as it is drawn */

const DOOR = /door|porte/i;
const WINDOW = /window|fen[eêé]tre/i;
const WALLS = /wall|mur|room|pi[eè]ce/i;
const OTHERS = /dim|cot(e|ation)|furn|meuble|mobilier|text|annot|hatch|hachure|grid|symbol|defpoints|appliance|cabinet|plumbing|(room|wall)items|flooring/i;
const REACH = 0.4; // meters: from a door to the side of its wall
const MOST = 300; // rooms, or doors and windows

/** @param {string} name */
const kindOf = (name) => (DOOR.test(name.replace(/(in|out)doors?/gi, '')) ? 'door' : WINDOW.test(name) ? 'window' : null);

// Many files do not tell their unit: a home measures a few meters, or tens of them.
/** @param {number} size */
const guess = (size) => (size <= 60 ? 1 : size <= 6000 ? 0.01 : 0.001);

/** @type {(points: Point[]) => Segment[]} */
const steps = (points) => points.slice(1).map((point, i) => [points[i], point]);
/** @type {(point: Point, points: Point[]) => number} */
const gap = (point, points) => Math.min(...points.map((other) => distance(point, other)));

// The lines of a block are a single door or window. Those that are not in a block are put together when they touch.
/** @type {(lines: DrawnLine[]) => Mark[]} */
function marksOf(lines) {
  /** @type {Map<number, Mark>} */
  const marks = new Map();
  /** @type {{ kind: string, points: Point[], box: Box }[]} */
  let loose = [];
  for (const { layer, name, group, points: drawn, center } of lines) {
    const kind = kindOf(`${name} ${layer}`);
    if (!kind) continue;
    const points = center ? [...drawn, center] : drawn; // a door can be drawn by its arc alone
    if (group && kindOf(name)) {
      const mark = marks.get(group) ?? { kind, points: [] };
      mark.points.push(...points);
      marks.set(group, mark);
      continue;
    }
    const touches = (/** @type {Box} */ a, /** @type {Box} */ b) => a.left < b.right + 0.05 && b.left < a.right + 0.05 && a.top < b.bottom + 0.05 && b.top < a.bottom + 0.05;
    const box = bounds(points);
    const near = loose.filter((other) => other.kind === kind && touches(other.box, box));
    const all = [...near.flatMap((other) => other.points), ...points];
    loose = [...loose.filter((other) => !near.includes(other)), { kind, points: all, box: bounds(all) }];
    if (loose.length > MOST) throw new AppError('planTooLarge');
  }
  if (marks.size > MOST) throw new AppError('planTooLarge');
  return [...marks.values(), ...loose];
}

/** @type {(one: Segment, other: Segment) => boolean} */
const aligned = (one, other) => Math.abs(Math.sin(((angle(one) - angle(other)) * Math.PI) / 180)) < 0.05;

// A wall is often cut by its doors and windows: each side of it is closed again, from the end of a wall to what faces it.
/** @type {(mark: Mark, walls: Segment[]) => Segment[]} */
function closing({ points }, walls) {
  const { left, top, right, bottom } = bounds(points);
  const longest = Math.max(right - left, bottom - top) * 1.5 + 0.1;
  const near = walls.filter((wall) => {
    const box = bounds(wall);
    return box.left < right + 1 && box.right > left - 1 && box.top < bottom + 1 && box.bottom > top - 1;
  });
  /** @type {{ segment: Segment, away: number }[]} */
  const found = [];
  for (const wall of near) {
    const length = distance(...wall);
    if (!length) continue;
    for (const [from, end] of [wall, /** @type {Segment} */ ([wall[1], wall[0]])]) {
      const start = gap(end, points);
      if (start > REACH) continue;
      const ahead = (/** @type {number} */ far) => /** @type {Point} */ ([end[0] + ((end[0] - from[0]) / length) * far, end[1] + ((end[1] - from[1]) / length) * far]);
      // It starts a little further, not to meet the frame of the door at its own end.
      const ray = /** @type {Segment} */ ([ahead(0.02), ahead(longest)]);
      const [hit] = near.filter((other) => other !== wall)
        .flatMap((other) => [crossing(ray, other), ...other.filter((point) => project(point, ray).away < 0.01)])
        .filter((point) => point !== null).sort((a, b) => distance(a, end) - distance(b, end));
      if (hit && distance(hit, end) > 0.3 && gap(hit, points) <= REACH) found.push({ segment: [end, hit], away: start + gap(hit, points) });
    }
  }
  // An open door also reaches the wall that faces it, or the next one: only what goes along its own wall is closed.
  const [best] = found.sort((a, b) => a.away - b.away);
  if (!best) return [];
  const [[x, y], [u, v]] = best.segment;
  const aside = (/** @type {Point} */ [a, b]) => Math.abs((a - x) * (v - y) - (b - y) * (u - x)) / distance(...best.segment); // from its line
  return found.map(({ segment }) => segment).filter((segment) => aligned(segment, best.segment) && aside(segment[0]) <= REACH);
}

// On the wall of a room it is the closest to: as wide as it is drawn along that wall. In a corner, an open door is as close to both walls: the one
// it cuts tells which.
/** @type {(mark: Mark, cut: Segment | undefined, walls: Segment[]) => { kind: string, x: number, y: number, angle: number, width: number } | null} */
function openingOf({ kind, points }, cut, walls) {
  const [best] = walls.filter((wall) => !cut || aligned(wall, cut)).flatMap((wall) => {
    const places = points.map((point) => project(point, wall));
    if (Math.min(...places.map(({ away }) => away)) > REACH) return [];
    const ats = places.map(({ at }) => at);
    const [from, to] = [Math.min(...ats), Math.max(...ats)];
    const width = (to - from) * distance(...wall);
    return width < 0.3 ? [] : [{ wall, at: (from + to) / 2, width, away: places.reduce((sum, { away }) => sum + away, 0) }];
  }).sort((a, b) => a.away - b.away);
  if (!best) return null;
  const { wall: [[x, y], [u, v]], at, width } = best;
  return { kind, x: x + (u - x) * at, y: y + (v - y) * at, angle: angle(best.wall), width };
}

// The first line of a text that is a name, rather than a size such as "12.5 m²" or "3 x 4".
/** @param {string} text */
const nameIn = (text) => text.split('\n').map(spaced).find((line) => /\p{L}{2}/u.test(line) && !/^[\d\s.,x×*'"+-]+\s*(mm|cm|m|m2|m²|sqm|sq ?ft|ft)?\.?$/i.test(line)) ?? '';

// A room can have several texts, such as its name and its use: the highest one is its name. Some files put each word on a line of its own.
/** @type {(texts: DrawnText[], points: Point[]) => string} */
function nameOf(texts, points) {
  const within = texts.filter(({ at }) => inside(at, points)).sort((a, b) => a.at[1] - b.at[1]);
  const first = within.findIndex(({ text }) => nameIn(text));
  if (first < 0) return '';
  const words = [nameIn(within[first].text)];
  let last = within[first];
  for (const next of within.slice(first + 1)) {
    const { at: [x, y], height, text } = next;
    const word = nameIn(text) || (/^\s*\d{1,2}\s*$/.test(text) ? spaced(text) : ''); // "Bedroom", then "2"
    if (!word || y - last.at[1] > height * 2 || Math.abs(x - last.at[0]) > height * 2) continue;
    words.push(word);
    last = next;
  }
  return words.join(' ').slice(0, 80);
}

/**
 * The block is around the point 0, 0. "guessed" tells that the file does not give its unit.
 * @param {string} text
 * @returns {Block & { guessed: boolean }}
 */
export function readPlan(text) {
  // The furniture can be drawn with far more lines than the walls: it is only read when there is no room without it.
  let left = false;
  const drawing = readDxf(text, (name) => (OTHERS.test(name) && !kindOf(name) ? (left = true) : false));
  try {
    return planOf(drawing);
  } catch (error) {
    if (!left || codeOf(error) !== 'dxfNoRoom') throw error;
    return planOf(readDxf(text));
  }
}

/** @type {(drawing: Drawing) => Block & { guessed: boolean }} */
function planOf({ unit, lines, texts }) {
  const drawn = lines.filter(({ layer, name }) => !OTHERS.test(`${name} ${layer}`));
  if (!lines.length) throw new AppError('dxfNoRoom');
  // One point after another: there can be too many for a single call of Math.min.
  const size = (/** @type {DrawnLine[]} */ some) => {
    const boxes = some.map(({ points }) => bounds(points));
    const reach = (/** @type {(box: Box) => number} */ low, /** @type {(box: Box) => number} */ high) => boxes.reduce((max, box) => Math.max(max, high(box)), -Infinity) - boxes.reduce((min, box) => Math.min(min, low(box)), Infinity);
    return Math.max(reach((box) => box.left, (box) => box.right), reach((box) => box.top, (box) => box.bottom));
  };
  const scale = unit ?? guess(size(drawn.length ? drawn : lines));
  const scaled = (/** @type {Point} */ [x, y]) => /** @type {Point} */ ([x * scale, y * scale]);
  const all = lines.map((line) => ({ ...line, points: line.points.map(scaled), center: line.center && scaled(line.center) }));
  const marks = marksOf(all);
  const plain = all.filter(({ layer, name }) => !kindOf(`${name} ${layer}`));

  // The layers of the walls if some are named so, then everything but what is known to be something else, then everything.
  /** @type {Point[][]} */
  let rooms = [];
  /** @type {Segment[][]} */
  let closed = [];
  for (const chosen of [(/** @type {string} */ name) => WALLS.test(name) && !OTHERS.test(name), (/** @type {string} */ name) => !OTHERS.test(name), () => true]) {
    const walls = plain.filter(({ layer, name }) => chosen(`${name} ${layer}`)).flatMap(({ points }) => steps(points));
    closed = marks.map((mark) => closing(mark, walls));
    rooms = enclosed([...walls, ...closed.flat()]);
    if (rooms.length) break;
  }
  if (!rooms.length) throw new AppError('dxfNoRoom');
  if (rooms.length > MOST) throw new AppError('planTooLarge');

  const { left, top, right, bottom } = bounds(rooms.flat());
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  const names = texts.map((other) => ({ ...other, at: scaled(other.at), height: other.height * scale }));
  const walls = rooms.flatMap(edges);
  return {
    guessed: unit === null,
    shapes: rooms.map((points) => ({ kind: 'room', name: nameOf(names, points), points: points.map(([a, b]) => [rounded(a - x), rounded(b - y)]) })),
    openings: marks.map((mark, i) => openingOf(mark, closed[i][0], walls)).filter((opening) => opening !== null).map((opening) => ({ ...opening, x: opening.x - x, y: opening.y - y })),
  };
}
