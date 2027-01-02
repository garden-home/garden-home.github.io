// Draws a level of the plan. What can be touched carries a "data-hit" attribute, read by planscreens.js.
import { icon } from './components.js';
import { iconOf, openProblems, present } from './records.js';
import { formatNumber, openingName, shapeName } from './context.js';
import { draw } from './dom.js';
import { bulkOf, drawnOn, familyOf, freeSpan, freeSpot, garageDoorOf, GROUND, isFree, isPipe, itemsOn, KINDS, lineOf, openingsOn, OUTSIDE, partKey, partOf, problemsOn, roofsOn, runsOf, shapesOn, spansOf, styleOf, STYLES, together } from './drawing.js';
import { along, angle as angleOf, banded, bounds, clearest, clustered, crossed, distance, edges, inside, narrow, overlap, surface } from './geometry.js';
import { t } from './i18n.js';
import { downhill, slopesOf } from './roofs.js';

// A gate is over its fence, and a downpipe over its gutter, which is over the walls and under their doors.
const layerOf = (/** @type {Opening} */ one) => (isPipe(one) ? 2 : one.kind === 'fence' ? 0 : 1);
const WALL = 0.16; // meters
const RAISED = 2; // meters: how far a garage door goes under the ceiling
export const NEAR = 30; // pixels of a meter: from further away, the items are only dots
export const [APART, DOTS_APART] = [46, 24]; // pixels, with what is over the icons: items that are closer are shown as a single number

/** @type {Record<State, () => string>} */
export const STATES = { late: () => t('plan.late'), now: () => t('plan.now'), problem: () => t('problem.one') };

// What is shown by a pin.
/** @type {(home: Home, level: string) => ((Item | Problem) & { spot: Spot })[]} */
export const pinned = (home, level) => [...itemsOn(home, level), ...problemsOn(home, level)];
// What touching a pin means, and its icon.
/** @type {(record: Item | Problem | PartPin) => 'item' | 'problem' | 'part'} */
export const hitOf = (record) => ('onPart' in record ? 'part' : 'since' in record ? 'problem' : 'item');
/** @type {(home: Home, record: Item | Problem | PartPin) => string} */
export const glyphOf = (home, record) => ('onPart' in record ? partOf(home, record.onPart)?.kind ?? 'wall' : 'since' in record ? 'problem' : iconOf(home, record));

// The doors, windows and walls with something to tell. One that is alone has the name of what there is about it.
/** @type {(home: Home, level: string, states: Map<string, State[]>, name: (part: Part) => string) => PartPin[]} */
export function partsOn(home, level, states, name) {
  /** @type {Map<string, PartPin & { count: number }>} */
  const found = new Map();
  for (const { part, name: text } of [...openProblems(home), ...present(home.tasks)]) {
    const key = part && partKey(part);
    const spot = part && partOf(home, part)?.spot;
    if (!key || spot?.levelId !== level || !states.has(key)) continue;
    const known = found.get(key);
    found.set(key, known ? { ...known, name: name(part), count: known.count + 1 } : { id: key, onPart: part, name: text, spot, count: 1 });
  }
  return [...found.values()];
}

// The outline of the house, shown outside: what is drawn on the ground floor.
/** @param {Home} home */
export const houseOf = (home) => shapesOn(home, GROUND).filter(({ kind }) => kind === 'room');

/** @type {(home: Home, level: string) => Point[]} */
export const contentOf = (home, level) => [
  ...[...drawnOn(home, level), ...(level === OUTSIDE ? houseOf(home) : [])].flatMap(({ points }) => points),
  ...openingsOn(home, level).filter(isFree).flatMap(lineOf), // it can be away from everything
  ...pinned(home, level).map(({ spot }) => /** @type {Point} */ ([spot.x, spot.y])),
];

// What can be touched, or reached with the keyboard.
/** @type {(hit: string, id: string, label: string, attributes?: Record<string, string | number>) => Record<string, string | number>} */
export const touchable = (hit, id, label, attributes = {}) => ({ 'data-hit': hit, 'data-id': id, 'data-key': `${hit}-${id}`, tabindex: 0, role: 'button', 'aria-label': label, ...attributes });

// Over an icon: what has to be done at its top right, and a problem at its top left.
/** @param {State[]} found */
const marksOf = (found) => {
  const todo = found.includes('late') ? 'late' : found.find((state) => state !== 'problem');
  return [
    todo && draw('circle', { cx: 13, cy: -13, r: 8.5, class: 'mark' }),
    todo && draw('path', { d: todo === 'late' ? 'M13-17V-12.500M13-9.500v.1' : 'M13-13h.01', class: 'sign' }),
    found.includes('problem') && draw('path', { d: 'M-13-23-23-5H-3z', class: 'warning' }),
    found.includes('problem') && draw('path', { d: 'M-13-16.500V-12M-13-8.500v.1', class: 'warning-sign' }),
  ];
};

// How many are together, and the most urgent of what they have to tell.
/** @type {(all: Pin[], states: Map<string, State[]>, only: State | null, x: number, y: number) => SVGElement} */
export function groupNode(all, states, only, x, y) {
  const told = new Set(all.flatMap((record) => ['since' in record ? /** @type {State} */ ('problem') : [], states.get(record.id) ?? []].flat()));
  const found = /** @type {State[]} */ (['late', 'now', 'problem']).filter((state) => told.has(state) && !(state === 'now' && told.has('late')));
  return draw('g', { transform: `translate(${x} ${y})`, class: `pin group ${found.join(' ')}${only && !told.has(only) ? ' dimmed' : ''}`,
    ...touchable('group', JSON.stringify(all.map(({ id }) => id)), [t('drawing.near', all.length), ...found.map((state) => STATES[state]())].join(', ')) },
  draw('circle', { r: 22, class: 'touch' }), draw('circle', { r: 16, class: 'disc' }), draw('text', { y: 5, class: 'count' }, String(all.length)), ...marksOf(found));
}

// An item. Or a problem that has a place of its own. "named" is where its name is written, from its middle.
/** @type {(home: Home, record: Pin, states: Map<string, State[]>, only: State | null, look: { x: number, y: number, big: boolean, dot: boolean, named?: Point }) => SVGElement} */
export function pinNode(home, record, states, only, { x, y, big, dot, named }) {
  const alone = 'since' in record;
  const found = states.get(record.id) ?? [];
  const glyph = icon(glyphOf(home, record));
  for (const [name, value] of Object.entries({ x: -9, y: alone ? -10 : -9, width: 18, height: 18 })) glyph.setAttribute(name, String(value));
  return draw('g', { transform: `translate(${x} ${y})`, class: `pin ${alone ? 'alone' : found.join(' ')}${dot ? ' dot' : ''}${only && !found.includes(only) ? ' dimmed' : ''}${big ? ' selected' : ''}`,
    ...touchable(hitOf(record), record.id, [record.name, ...found.map((state) => STATES[state]())].join(', ')) },
  draw('circle', { r: 22, class: 'touch' }), draw('circle', { r: dot ? 6 : big ? 19 : 16, class: 'disc' }), !dot && glyph,
  ...(alone ? [] : marksOf(found)),
  named && draw('text', { x: named[0], y: named[1], class: 'name' }, record.name));
}

/**
 * @param {SVGSVGElement} canvas
 * @param {Scene} scene
 */
export function paint(canvas, scene) {
  const { home, level, camera: { x: left, y: top, scale }, width, height, editing, selected, states, only, guides, rays, measure, sketch, block, linking, over, marks, parts, wanted, beside } = scene;
  const X = (/** @type {number} */ x) => (x - left) * scale;
  const Y = (/** @type {number} */ y) => (y - top) * scale;
  const path = (/** @type {Point[]} */ points) => points.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
  const isSelected = (/** @type {string} */ hit, /** @type {string} */ id) => selected?.hit === hit && selected.id === id;

  const shapes = shapesOn(home, level).sort((a, b) => surface(b.points) - surface(a.points)); // the small ones over the large ones
  const zones = shapes.filter(({ kind }) => kind !== 'room');
  const rooms = shapes.filter(({ kind }) => kind === 'room').sort((a, b) => Number(isSelected('shape', a.id)) - Number(isSelected('shape', b.id)));
  const house = level === OUTSIDE ? houseOf(home) : [];
  const items = [.../** @type {Pin[]} */ (pinned(home, level)), ...parts].filter(({ id }) => !wanted || wanted.has(id));
  const close = scale >= NEAR || Boolean(wanted); // what is searched is always shown with its icon and its name

  const roofs = roofsOn(home, level);
  const chosen = editing && selected?.hit === 'shape' ? [...shapes, ...roofs].find(({ id }) => id === selected.id) : undefined;
  const linked = chosen ? together(home, chosen) : [];

  const outline = (/** @type {Shape} */ shape) => draw('polygon', {
    points: path(shape.points),
    class: `kind-${KINDS.includes(shape.kind) ? shape.kind : 'other'}${isSelected('shape', shape.id) ? ' selected' : linked.includes(shape) ? ' linked' : ''}`,
    'stroke-width': Math.max(isSelected('shape', shape.id) || linked.includes(shape) || shape.kind === 'room' ? 3 : 1, shape.kind === 'room' ? WALL * scale : 0),
    ...touchable('shape', shape.id, `${shapeName(shape)}, ${t('drawing.surface', formatNumber(surface(shape.points), 1))}`),
  });

  // A roof is over the rooms, which are still to be touched: only its edge is there, with its slopes. It is a part of the plan, like a door.
  const roofNode = (/** @type {Shape} */ shape) => draw('g', { class: `roof${isSelected(editing ? 'shape' : 'opening', shape.id) ? ' selected' : ''}`, ...touchable(editing ? 'shape' : 'opening', shape.id, t('drawing.roof')) },
    ...slopesOf(shape).map((slope) => draw('polygon', { points: path(slope), class: 'slope' })),
    ...downhill(shape).map((line) => draw('path', { d: line.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x)} ${Y(y)}`).join(''), class: 'down' })),
    draw('polygon', { points: path(shape.points), class: 'rim' }), draw('polygon', { points: path(shape.points), class: 'touch' }));

  const foundOf = (/** @type {Pin} */ record) => states.get(record.id) ?? [];
  const isBig = (/** @type {Pin} */ record) => isSelected(hitOf(record), record.id);
  // Only a dot from afar. What is selected, or has something to tell, always has its icon.
  const isDot = (/** @type {Pin} */ record) => !('since' in record) && !isBig(record) && !foundOf(record).length && !close;

  const walls = rooms.flatMap(({ points }) => edges(points)).map(([[x, y], [u, v]]) => /** @type {[Point, Point]} */ ([[X(x), Y(y)], [X(u), Y(v)]]));
  /** @type {(x: number, y: number, wide: number, high: number) => Box} around a point */
  const around = (x, y, wide, high) => ({ left: x - wide / 2, right: x + wide / 2, top: y - high / 2, bottom: y + high / 2 });
  // What is shown for the items, and where, in pixels. Those that are too close are together, except the one that is selected: it can then be moved away.
  const pins = (() => {
    const at = (/** @type {{ spot: Spot }} */ { spot }) => /** @type {Point} */ ([X(spot.x), Y(spot.y)]);
    const others = items.filter((record) => !isBig(record));
    const found = clustered(others.map((record) => ({ at: at(record), small: isDot(record) })), APART, DOTS_APART).map((all) => {
      const some = all.map((i) => others[i]);
      const [x, y] = [0, 1].map((axis) => some.reduce((sum, record) => sum + at(record)[axis], 0) / some.length);
      return { some, x, y };
    });
    const big = items.find(isBig);
    if (!big) return found;
    // The others make room for it, on the side where they are if there is some.
    const [u, v] = at(big);
    const free = found.filter(({ x, y }) => distance([x, y], [u, v]) >= APART);
    for (const one of found.filter((other) => !free.includes(other))) {
      const start = one.x === u && one.y === v ? -90 : angleOf([[u, v], [one.x, one.y]]);
      const sides = [0, 45, -45, 90, -90, 135, -135, 180].map((turn) => along([[u, v], [u + Math.cos(((start + turn) * Math.PI) / 180), v + Math.sin(((start + turn) * Math.PI) / 180)]], APART));
      const apart = sides.filter((point) => free.every((other) => distance(point, [other.x, other.y]) >= APART - 0.01));
      const [x, y] = apart.find((point) => !walls.some((wall) => crossed(around(...point, 36, 36), wall))) ?? apart[0] ?? sides[0];
      free.push({ ...one, x, y });
    }
    return [...free, { some: [big], x: u, y: v }];
  })();

  /** @type {Box[]} Where something is already written or drawn, in pixels: the names of the items go elsewhere. */
  const taken = [];

  // The name of a shape, where nothing hides it. Left out when there is no room for it.
  const label = (/** @type {Shape} */ shape) => {
    const box = bounds(shape.points);
    const text = shapeName(shape);
    const high = (box.bottom - box.top) * scale;
    if ((box.right - box.left) * scale < text.length * 7 || high < 17) return [];
    const above = shape.kind === 'room' ? [] : [...house, ...shapes.filter((other) => other !== shape && surface(other.points) < surface(shape.points))];
    const spot = clearest(shape.points, above.map(({ points }) => points), pins.map(({ x, y }) => [left + x / scale, top + y / scale]));
    // Beside the items: where there is the most room, or else higher or lower in the shape.
    const middle = (box.left + box.right) / 2;
    const [x, y] = [spot, ...[0.25, 0.75].map((part) => /** @type {Point} */ ([middle, box.top + (box.bottom - box.top) * part]))]
      .filter((point, i) => point && (!i || (inside(point, shape.points) && !above.some(({ points }) => inside(point, points)))))
      .map((point) => { const [a, b] = /** @type {Point} */ (point); return [X(a), Y(b)]; })
      .find(([a, b]) => !pins.some(({ x: u, y: v }) => Math.abs(u - a) < 18 + text.length * 4 && Math.abs(v - b) < 30)) ?? [];
    if (x === undefined) return [];
    taken.push(around(x, high < 60 ? y : y + 2, text.length * 8, high < 60 ? 18 : 36));
    return high < 60 ? [draw('text', { x, y: y + 5, class: 'name' }, text)]
      : [draw('text', { x, y: y - 3, class: 'name' }, text), draw('text', { x, y: y + 14 }, t('drawing.surface', formatNumber(surface(shape.points), 1)))];
  };

  // A fence follows its corners, and stops at its gates. Each of its sides is easy to touch.
  const fenceNode = (/** @type {Opening} */ one) => {
    const thick = Math.max(isPipe(one) ? 11 : 5, bulkOf(one).depth * scale);
    // A gutter is over the walls, which are still to be touched beside it. A downpipe is over its gutter.
    const deep = familyOf(one) === 'gutter' && !editing && !isPipe(one) ? Math.max(8, thick / 2) : Math.max(16, thick / 2);
    return draw('g', { class: `opening fence ${styleOf(one)}${isSelected('opening', one.id) ? ' selected' : ''}`, ...touchable('opening', one.id, openingName(one)) },
      ...(isPipe(one) ? [draw('circle', { cx: X(one.x), cy: Y(one.y), r: thick / 2, class: 'gap framed' })] : []), ...(isPipe(one) ? [] : runsOf(one, openingsOn(home, level))).map((run) => {
        const bands = banded(run, thick / scale);
        return draw('polygon', { points: path([...bands.flatMap(([from, to], i) => (i ? [to] : [from, to])), ...[...bands].reverse().flatMap(([, , to, from], i) => (i ? [from] : [to, from]))]), class: 'gap framed' });
      }),
      ...spansOf(lineOf(one)).map((span) => {
        const [[x, y], long] = [along(span, 0.5), Math.max(32, distance(...span) * scale)];
        return draw('rect', { transform: `translate(${X(x)} ${Y(y)}) rotate(${angleOf(span)})`, x: -long / 2, y: -deep, width: long, height: deep * 2, class: 'touch' });
      }));
  };
  const opening = (/** @type {Opening} */ one) => {
    const { id, x, y, angle, width: meters } = one;
    const long = meters * scale;
    if (one.kind === 'fence') return fenceNode(one);
    const thick = Math.max(5, WALL * scale * 1.2);
    const { kind, glazed, slides, double, open, lifts } = STYLES[styleOf(one)];
    // Easy to touch, but never up to the middle of a small room, which opens the room.
    const deep = editing ? 16 : Math.min(16, ...(partOf(home, { id })?.rooms ?? []).map(({ points }) => Math.max(thick / 2, (narrow(points) * scale) / 5)));
    // Two panels beside each other, a leaf on each side, a single one, or a pane. What is lifted is seen from above, once open, with the door that is in it.
    const half = long / 2;
    const { inwards, wicket } = lifts ? garageDoorOf(home, one) : { inwards: 1, wicket: null };
    const [hinge, latch] = (wicket ?? [0, 0]).map((at) => at * scale);
    const lifted = lifts && `M${-half} 0V${inwards * RAISED * scale}H${half}V0`;
    const drawnAs = open ? `M${-half} ${-thick / 2}V${thick / 2}M${half} ${-thick / 2}V${thick / 2}` : slides ? `M${-half} ${-thick / 4}H${long / 10}M${-long / 10} ${thick / 4}H${half}`
      : double ? `M${-half} 0V${half}A${half} ${half} 0 0 0 0 0A${half} ${half} 0 0 0 ${half} ${half}V0`
        : kind === 'window' ? `M${-half} 0H${half}` : lifts ? `M${-half} 0H${half}${wicket ? `M${hinge} 0V${inwards * (latch - hinge)}A${latch - hinge} ${latch - hinge} 0 0 ${inwards > 0 ? 0 : 1} ${latch} 0` : ''}` : `M${-half} 0V${long}A${long} ${long} 0 0 0 ${half} 0`;
    return draw('g', { transform: `translate(${X(x)} ${Y(y)}) rotate(${angle})`, class: `opening${isSelected('opening', id) ? ' selected' : ''}`, ...touchable('opening', id, openingName(one)) },
      draw('rect', { x: -half, y: -thick / 2, width: long, height: thick, class: glazed || isFree({ kind }) ? 'gap framed' : 'gap' }),
      lifted && draw('path', { d: lifted, class: 'lifted' }),
      draw('path', { d: drawnAs }),
      draw('rect', { x: -Math.max(long, 32) / 2, y: -deep, width: Math.max(long, 32), height: deep * 2, class: 'touch' }));
  };

  // Where each name is written: under its icon, or else over it or beside it. Left out when there is no room, except the one that is selected.
  const nameSpots = () => {
    /** @type {Map<string, Point>} */
    const found = new Map();
    const single = pins.flatMap(({ some, x, y }) => (some.length === 1 ? [{ record: some[0], x, y }] : []));
    const icons = pins.map(({ some, x, y }) => ({ some, box: around(x, y, some.length === 1 && isDot(some[0]) ? 14 : 36, some.length === 1 && isDot(some[0]) ? 14 : 36) }));
    const order = (/** @type {Pin} */ record) => (isBig(record) ? 0 : foundOf(record).length ? 1 : 2);
    for (const { record, x, y } of single.sort((a, b) => order(a.record) - order(b.record))) {
      if (isDot(record) || (!close && !isBig(record))) continue;
      const wide = record.name.length * 7.4 + 4;
      const spots = /** @type {Point[]} */ ([[x, y + 29], [x, y - 32], [x + 22 + wide / 2, y], [x - 22 - wide / 2, y],
        ...[29, -32].flatMap((down) => [0.2, -0.2, 0.4, -0.4].map((part) => [x + part * wide, y + down]))]);
      const free = spots.find(([u, v]) => {
        const box = around(u, v, wide, 17);
        return !taken.some((other) => overlap(around(u, v, wide + 12, 21), other)) && !icons.some((other) => other.some[0] !== record && overlap(box, other.box)) && !walls.some((wall) => crossed(box, wall));
      });
      const spot = free ?? (isBig(record) ? spots[0] : null);
      if (!spot) continue;
      taken.push(around(...spot, wide, 17));
      found.set(record.id, [spot[0] - x, spot[1] - y + 5]);
    }
    return found;
  };

  // Turns the selected shape, with those linked to it: beside them, where nothing else is touched. Without room, zooming out shows it.
  const turner = () => {
    const box = bounds(linked.flatMap(({ points }) => points));
    const [x, y] = [X((box.left + box.right) / 2), Y((box.top + box.bottom) / 2)];
    const place = [[x, Y(box.top) - 54], [x, Y(box.bottom) + 54], [X(box.left) - 76, y], [X(box.right) + 76, y]]
      .find(([right, down]) => right > 24 && right < width - 24 && down > 24 && down < height - 76); // the buttons are at the bottom
    if (!place) return null;
    const glyph = icon('turn');
    for (const [name, value] of Object.entries({ x: -9, y: -9, width: 18, height: 18 })) glyph.setAttribute(name, String(value));
    return draw('g', { transform: `translate(${place.join(' ')})`, class: 'turner', ...touchable('turn', '', t('drawing.turn')) }, draw('circle', { r: 22, class: 'touch' }), draw('circle', { r: 15 }), glyph);
  };

  // The length of each side, which is touched to type it, and its middle, which is dragged to push the side.
  /** @type {(sides: { edge: [Point, Point], out: Point, free: Point }[], hit: string) => Element[]} */
  const sidesOf = (sides, hit) => {
    const all = sides.map((side, i) => ({ ...side, i, long: distance(...side.edge) }));
    return [
      ...all.filter(({ long }) => long * scale > 30).map(({ i, long, edge, out: [right, down] }) => {
        const [x, y] = along(edge, 0.5);
        const text = t('drawing.length', formatNumber(long, 2));
        return draw('g', { transform: `translate(${X(x) + right * 26} ${Y(y) + down * 20})`, class: 'side', ...touchable('side', String(i), `${t('drawing.side', i + 1)}, ${text}`) },
          // Touched further out than it is written: a door or a window on the wall is not under it.
          draw('rect', { x: right * 20 - 30, y: down * 12 - 16, width: 60, height: 32, class: 'touch' }), draw('text', { y: 5, class: 'length' }, text));
      }),
      ...all.filter(({ long }) => long * scale > 70).map(({ i, edge, free: [x, y] }) => draw('g', { transform: `translate(${X(x)} ${Y(y)}) rotate(${angleOf(edge)})`, class: `middle${selected?.side === i ? ' selected' : ''}`, ...touchable(hit, String(i), t('drawing.side', i + 1)) },
        draw('circle', { r: 18, class: 'touch' }), draw('rect', { x: -12, y: -5, width: 24, height: 10, rx: 5 }))),
    ];
  };
  // What the selected shape or fence is changed with: its corners, the middle of its sides and their length.
  const handles = () => {
    const shape = chosen;
    const fence = editing && selected?.hit === 'opening' ? openingsOn(home, level).find(({ id, kind }) => id === selected.id && kind === 'fence') : undefined;
    if (fence && isPipe(fence)) return [];
    if (fence) {
      const points = lineOf(fence);
      const spans = spansOf(points);
      const box = bounds(points);
      const center = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
      const nameOf = (/** @type {number} */ i) => (i && i < spans.length ? t('drawing.corner', i) : t('drawing.end', i ? 2 : 1));
      return [
        ...sidesOf(spans.map((edge, i) => {
          const [x, y] = along(edge, 0.5);
          const [right, down] = [(edge[1][1] - edge[0][1]) / (distance(...edge) || 1), (edge[0][0] - edge[1][0]) / (distance(...edge) || 1)]; // across it, out of what it goes around
          const outwards = (x - center[0]) * right + (y - center[1]) * down || -(down || right);
          return { edge, out: /** @type {Point} */ ([right * Math.sign(outwards), down * Math.sign(outwards)]), free: freeSpan(home, fence, i) };
        }), 'span'),
        ...points.map(([x, y], i) => draw('g', { transform: `translate(${X(x)} ${Y(y)})`, class: `corner${selected?.corner === i ? ' selected' : ''}`, ...touchable('end', String(i), nameOf(i)) },
          draw('circle', { r: 20, class: 'touch' }), draw('circle', { r: selected?.corner === i ? 11 : 8.5 }))),
      ];
    }
    if (!shape || linking) return [];
    const box = bounds(shape.points);
    const center = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    return [
      ...sidesOf(edges(shape.points).map((edge, i) => {
        const [x, y] = along(edge, 0.5);
        const far = Math.hypot(x - center[0], y - center[1]) || 1;
        return { edge, out: /** @type {Point} */ ([(x - center[0]) / far, (y - center[1]) / far]), free: freeSpot(home, shape, i) };
      }), 'middle'),
      ...shape.points.map(([x, y], i) => draw('g', { transform: `translate(${X(x)} ${Y(y)})`, class: `corner${selected?.corner === i ? ' selected' : ''}`, ...touchable('corner', String(i), t('drawing.corner', i + 1)) },
        draw('circle', { r: 20, class: 'touch' }), draw('circle', { r: selected?.corner === i ? 11 : 8.5 }))),
      turner(),
    ];
  };

  const grid = () => {
    const step = [1, 5, 25, 125].find((meters) => meters * scale >= 14) ?? 625;
    let d = '';
    for (let x = Math.ceil(left / step) * step; X(x) < width; x += step) d += `M${X(x)} 0V${height}`;
    for (let y = Math.ceil(top / step) * step; Y(y) < height; y += step) d += `M0 ${Y(y)}H${width}`;
    return draw('path', { d, class: 'grid' });
  };

  const home2d = house.length ? [draw('g', { class: 'house', ...touchable('house', GROUND, t('drawing.house')) },
    ...['walls', 'floor'].flatMap((name) => house.map(({ points }) => draw('polygon', { points: path(points), class: name }))),
    ...(() => { const box = bounds(house.flatMap(({ points }) => points)); return [draw('text', { x: X((box.left + box.right) / 2), y: Y((box.top + box.bottom) / 2) + 5, class: 'name' }, t('drawing.house'))]; })())] : [];

  // What was read in a file is a single thing, until it is added.
  const imported = block && draw('g', { class: 'block', ...touchable('block', '', t('import.block')) },
    ...block.shapes.map(({ points }) => draw('polygon', { points: path(points) })),
    ...block.openings.map(({ x, y, angle, width: meters }) => draw('path', { transform: `translate(${X(x)} ${Y(y)}) rotate(${angle})`, d: `M${(-meters * scale) / 2} 0H${(meters * scale) / 2}` })),
    ...block.shapes.flatMap(({ name, points }) => {
      const box = bounds(points);
      const spot = name && (box.right - box.left) * scale > name.length * 7 && clearest(points, [], []);
      return spot ? [draw('text', { x: X(spot[0]), y: Y(spot[1]) + 5, class: 'name' }, name)] : [];
    }));

  // Above the finger, which hides what it moves.
  const wide = measure ? measure.text.length * 8 + 24 : 0;
  const high = measure ? Math.max(20, Y(measure.at[1]) - 66) : 0;
  const free = high < 170 ? 64 : 4; // beside the buttons at the top right
  const bubble = measure && draw('g', { transform: `translate(${Math.max(wide / 2 + 4, Math.min(width - wide / 2 - free, X(measure.at[0])))} ${high})`, class: 'measure' },
    draw('rect', { x: -wide / 2, y: -16, width: wide, height: 32, rx: 16 }), draw('text', { y: 5 }, measure.text));

  const labels = shapes.flatMap(label);
  const names = nameSpots(); // once the names of the rooms have their place
  canvas.classList.toggle('over-picture', over);
  canvas.replaceChildren(.../** @type {Node[]} */ ([
    ...zones.map(outline), editing && grid(), ...home2d, ...rooms.map(outline), ...openingsOn(home, level).sort((a, b) => layerOf(a) - layerOf(b)).map(opening), ...roofs.map(roofNode),
    ...beside.map(({ points }) => draw('polygon', { points: path(points), class: 'beside' })), ...labels,
    sketch && draw('polygon', { points: path(sketch), class: 'sketch' }),
    sketch && draw('text', { x: (X(sketch[0][0]) + X(sketch[2][0])) / 2, y: (Y(sketch[0][1]) + Y(sketch[2][1])) / 2 + 5, class: 'name' }, t('drawing.size', formatNumber(Math.abs(sketch[2][0] - sketch[0][0]), 2), formatNumber(Math.abs(sketch[2][1] - sketch[0][1]), 2))),
    ...guides.map(([axis, value]) => draw('path', { d: axis ? `M0 ${Y(value)}H${width}` : `M${X(value)} 0V${height}`, class: 'guide' })),
    ...rays.map((ray) => draw('path', { d: `M${path(ray).replace(' ', 'L')}`, class: 'guide' })),
    ...handles(), ...pins.map(({ some, x, y }) => (some.length > 1 ? groupNode(some, states, only, x, y) : pinNode(home, some[0], states, only, { x, y, big: isBig(some[0]), dot: isDot(some[0]), named: names.get(some[0].id) }))), imported, bubble,
    ...marks.map(([x, y]) => draw('g', { transform: `translate(${X(x)} ${Y(y)})`, class: 'target' }, draw('circle', { r: 11 }), draw('path', { d: 'M-18 0H18M0-18V18' }))),
  ].filter(Boolean)));
}

// The picture under the drawing.
/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ picture: Picture, image: ImageBitmap }} shown
 * @param {{ camera: Camera, width: number, height: number }} view
 */
export function paintPicture(canvas, { picture: { x, y, angle, scale, opacity, width: wide, height: high }, image }, { camera, width, height }) {
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1); // more would not be seen
  const [right, down] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== right || canvas.height !== down) Object.assign(canvas, { width: right, height: down });
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, right, down);
  context.globalAlpha = opacity;
  context.scale(ratio, ratio);
  context.translate((x - camera.x) * camera.scale, (y - camera.y) * camera.scale);
  context.rotate((angle * Math.PI) / 180);
  context.scale(scale * camera.scale, scale * camera.scale);
  context.drawImage(image, -wide / 2, -high / 2, wide, high);
}
