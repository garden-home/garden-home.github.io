// Reads a DXF file: its lines, its texts and its unit. What they mean on a plan is told by planfile.js.
// The file comes from elsewhere: nothing in it is trusted, neither its size nor what its blocks repeat.
import { AppError } from './errors.js';

/** @typedef {{ type: string, codes: [number, string][] }} Entity */
/** @typedef {(point: Point) => Point} Move */
/** @typedef {{ move: Move, layer: string, name: string, group: number, depth: number }} Place */

const MOST = 50000; // things drawn, or points: far more than a home needs
const DEEPEST = 8; // blocks inside blocks
const STEP = Math.PI / 12; // a curve becomes a line for each 15 degrees

// $INSUNITS, in meters. 0 tells nothing.
/** @type {Record<string, number>} */
const UNITS = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 10: 0.9144, 14: 0.1 };

// Older files are not in UTF-8.
/** @param {ArrayBuffer} bytes */
export function decode(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

// The file is a list of pairs: a code on a line, its value on the next one. The code 0 starts something new.
/** @param {string} text */
function entitiesOf(text) {
  const lines = text.split(/\r\n|\n|\r/);
  /** @type {Entity[]} */
  const entities = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    if (!/^\s*\d+\s*$/.test(lines[i])) throw new AppError('dxfInvalid');
    const code = Number(lines[i]);
    const value = lines[i + 1].trim();
    if (code === 0) {
      if (value === 'EOF') break;
      entities.push({ type: value, codes: [] });
    } else if (code !== 999) { // a comment
      if (!entities.length) throw new AppError('dxfInvalid');
      entities[entities.length - 1].codes.push([code, value]);
    }
  }
  return entities;
}

/** @type {(entity: Entity, code: number) => string | undefined} */
const textOf = ({ codes }, code) => codes.find(([other]) => other === code)?.[1];
/** @type {(entity: Entity, code: number, missing?: number) => number} */
function numberOf(entity, code, missing = 0) {
  const text = textOf(entity, code);
  const value = text ? Number(text) : missing;
  if (!Number.isFinite(value)) throw new AppError('dxfInvalid');
  return value;
}
/** @type {(entity: Entity, x?: number) => Point} */
const pointOf = (entity, x = 10) => [numberOf(entity, x), numberOf(entity, x + 10)];

/** @type {(center: Point, radius: number, from: number, sweep: number) => Point[]} */
function curve([x, y], radius, from, sweep) {
  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / STEP - 1e-9));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + (sweep * i) / steps;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

// The corners of a polyline. A "bulge" makes an arc of the edge that follows: it is the tangent of a quarter of its angle.
/** @type {(corners: { point: Point, bulge: number }[], closed: boolean) => Point[]} */
function polyline(corners, closed) {
  /** @type {Point[]} */
  const points = [];
  corners.forEach(({ point, bulge }, i) => {
    points.push(point);
    const next = corners[i + 1] ?? (closed ? corners[0] : undefined);
    if (!next || !bulge) return;
    const [[x, y], [u, v]] = [point, next.point];
    const away = (1 / bulge - bulge) / 4; // from the middle of the edge to the center, for a length of 1
    /** @type {Point} */
    const center = [(x + u) / 2 - (v - y) * away, (y + v) / 2 + (u - x) * away];
    points.push(...curve(center, Math.hypot(x - center[0], y - center[1]), Math.atan2(y - center[1], x - center[0]), 4 * Math.atan(bulge)).slice(1, -1));
  });
  return closed && corners.length ? [...points, corners[0].point] : points;
}

/** @param {Entity} entity */
function cornersOf({ codes }) {
  /** @type {{ point: Point, bulge: number }[]} */
  const corners = [];
  for (const [code, value] of codes) {
    const last = corners[corners.length - 1];
    if (code === 10) corners.push({ point: [Number(value), 0], bulge: 0 });
    else if (code === 20 && last) last.point[1] = Number(value);
    else if (code === 42 && last) last.bulge = Number(value);
  }
  return corners;
}

// Without the codes of its style. Its lines stay apart.
/** @param {string} text */
const plain = (text) => text
  .replace(/\\U\+([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
  .replace(/%%[uok]/gi, '').replace(/%%d/gi, '°')
  .replace(/\\P/g, '\n').replace(/\\~/g, ' ')
  .replace(/\\[ACcFfHQTWp][^;\\]*;/g, '').replace(/\\[LlOoKk]/g, '')
  .replace(/[{}]/g, '');

// Where a text is. When it is centered, its second point tells the middle. magicplan always puts it 1 to the right of the first one, which is
// the left of the text: the middle is then found from the letters, as wide as they are high there.
/** @type {(entity: Entity, letters: number) => Point} */
function middleOf(entity, letters) {
  const { type } = entity;
  const aligned = type !== 'MTEXT' && textOf(entity, 11) !== undefined && (numberOf(entity, 72) || numberOf(entity, type === 'TEXT' ? 73 : 74));
  const [[x, y], [u, v]] = [pointOf(entity), pointOf(entity, 11)];
  if (!aligned) return [x, y];
  return numberOf(entity, 72) === 1 && Math.abs(u - x - 1) < 1e-6 && v === y ? [x + (letters * numberOf(entity, 40)) / 2, y] : [u, v];
}

/**
 * @param {string} text
 * @param {(name: string) => boolean} skipped the layers whose blocks are not read
 * @returns {Drawing}
 */
export function readDxf(text, skipped = () => false) {
  /** @type {Drawing} */
  const drawing = { unit: null, lines: [], texts: [] };
  /** @type {Map<string, { base: Point, content: Entity[] }>} */
  const blocks = new Map();
  /** @type {Entity[]} */
  const content = [];
  const hidden = new Set();
  let section = '';
  /** @type {{ base: Point, content: Entity[] } | null} */
  let block = null;
  let found = false;
  for (const entity of entitiesOf(text)) {
    const { type, codes } = entity;
    if (type === 'SECTION') {
      section = textOf(entity, 2) ?? '';
      found ||= section === 'ENTITIES';
      const at = codes.findIndex(([code, value]) => code === 9 && value === '$INSUNITS');
      if (section === 'HEADER' && at >= 0) drawing.unit = UNITS[codes[at + 1]?.[1]] ?? null;
    } else if (section === 'TABLES' && type === 'LAYER') {
      if (numberOf(entity, 62) < 0 || numberOf(entity, 70) & 1) hidden.add(textOf(entity, 2)); // turned off or frozen
    } else if (section === 'BLOCKS' && type === 'BLOCK') {
      block = { base: pointOf(entity), content: [] };
      blocks.set(textOf(entity, 2) ?? '', block);
    } else if (type === 'ENDBLK') block = null;
    else if (section === 'BLOCKS') block?.content.push(entity);
    else if (section === 'ENTITIES') content.push(entity);
  }
  if (!found) throw new AppError('dxfInvalid');

  let count = 0;
  let groups = 0;
  const counted = (/** @type {number} */ more) => { if ((count += more) > MOST) throw new AppError('planTooLarge'); };

  /** @type {(entities: Entity[], place: Place) => void} */
  function add(entities, place) {
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const { type } = entity;
      counted(1);
      const own = textOf(entity, 8) ?? '0';
      const layer = own === '0' && place.layer ? place.layer : own; // in a block, "0" is the layer where it is put
      /** @type {{ point: Point, bulge: number }[]} */
      const corners = [];
      if (type === 'POLYLINE') while (entities[i + 1]?.type === 'VERTEX') corners.push({ point: pointOf(entities[++i]), bulge: numberOf(entities[i], 42) });
      // Hidden, or on the sheet to print rather than on the plan.
      if (hidden.has(own) || hidden.has(layer) || numberOf(entity, 60) === 1 || numberOf(entity, 67) === 1) continue;
      // Seen from below: x goes the other way.
      const flipped = type !== 'LINE' && numberOf(entity, 230, 1) < 0;
      /** @type {Move} */
      const move = ([x, y]) => place.move([flipped ? -x : x, y]);
      const { name, group } = place;
      const draw = (/** @type {Point[]} */ points, /** @type {Point | undefined} */ center = undefined) => {
        counted(points.length);
        const moved = points.map(move);
        if (!moved.flat().every(Number.isFinite)) throw new AppError('dxfInvalid');
        if (moved.length > 1) drawing.lines.push({ layer, name, group, points: moved, ...(center && { center: move(center) }) });
      };
      const flags = numberOf(entity, 70);
      if (type === 'LINE') draw([pointOf(entity), pointOf(entity, 11)]);
      else if (type === 'LWPOLYLINE') draw(polyline(cornersOf(entity), Boolean(flags & 1)));
      else if (type === 'POLYLINE' && !(flags & 80)) draw(polyline(corners, Boolean(flags & 1))); // 16 and 64 are surfaces in space
      else if (type === 'ARC') {
        const [from, to] = [numberOf(entity, 50), numberOf(entity, 51)].map((angle) => (angle * Math.PI) / 180);
        const turn = 2 * Math.PI;
        draw(curve(pointOf(entity), numberOf(entity, 40), from, (((to - from) % turn) + turn) % turn || turn), pointOf(entity));
      } else if (type === 'TEXT' || type === 'MTEXT' || (type === 'ATTRIB' && !(flags & 1))) {
        const written = entity.codes.filter(([code]) => code === 1 || (type === 'MTEXT' && code === 3)).map(([, value]) => value).join('');
        const value = plain(written);
        const [x, y] = middleOf(entity, value.length);
        const [at, over] = [move([x, y]), move([x, y + numberOf(entity, 40)])];
        drawing.texts.push({ layer, text: value, at, height: Math.hypot(over[0] - at[0], over[1] - at[1]) });
      } else if (type === 'INSERT') {
        const called = textOf(entity, 2) ?? '';
        const inserted = blocks.get(called);
        if (!inserted || place.depth === DEEPEST || skipped(`${name} ${layer}`)) continue;
        const [x, y] = pointOf(entity);
        const [wide, high] = [numberOf(entity, 41, 1), numberOf(entity, 42, 1)];
        const angle = (numberOf(entity, 50) * Math.PI) / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        add(inserted.content, {
          layer, name: `${name} ${layer} ${called}`, group: ++groups, depth: place.depth + 1,
          move: ([a, b]) => {
            const [u, v] = [(a - inserted.base[0]) * wide, (b - inserted.base[1]) * high];
            return move([x + u * cos - v * sin, y + u * sin + v * cos]);
          },
        });
      }
    }
  }
  // On the plan, y goes down.
  add(content, { move: ([x, y]) => [x, -y], layer: '', name: '', group: 0, depth: 0 });
  return drawing;
}
