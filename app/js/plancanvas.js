// Draws a level of the plan. What can be touched carries a "data-hit" attribute, read by planscreens.js.
import { icon } from './components.js';
import { areaOf } from './records.js';
import { formatNumber, shapeName } from './context.js';
import { draw } from './dom.js';
import { freeSpot, GROUND, itemsOn, KINDS, openingsOn, OUTSIDE, problemsOn, shapesOn, together } from './drawing.js';
import { along, angle as angleOf, bounds, clearest, distance, edges, surface } from './geometry.js';
import { t } from './i18n.js';

const WALL = 0.16; // meters

/** @type {Record<State, () => string>} */
export const STATES = { late: () => t('plan.late'), now: () => t('plan.now'), problem: () => t('problem.one') };

// What is shown by a pin.
/** @type {(home: Home, level: string) => ((Item | Problem) & { spot: Spot })[]} */
export const pinned = (home, level) => [...itemsOn(home, level), ...problemsOn(home, level)];

// The outline of the house, shown outside: what is drawn on the ground floor.
/** @param {Home} home */
export const houseOf = (home) => shapesOn(home, GROUND).filter(({ kind }) => kind === 'room');

/** @type {(home: Home, level: string) => Point[]} */
export const contentOf = (home, level) => [
  ...[...shapesOn(home, level), ...(level === OUTSIDE ? houseOf(home) : [])].flatMap(({ points }) => points),
  ...pinned(home, level).map(({ spot }) => /** @type {Point} */ ([spot.x, spot.y])),
];

/**
 * @param {SVGSVGElement} canvas
 * @param {Scene} scene
 */
export function paint(canvas, scene) {
  const { home, level, camera: { x: left, y: top, scale }, width, height, editing, selected, states, only, guides, rays, measure, sketch, block, linking, over, marks } = scene;
  const X = (/** @type {number} */ x) => (x - left) * scale;
  const Y = (/** @type {number} */ y) => (y - top) * scale;
  const path = (/** @type {Point[]} */ points) => points.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
  const isSelected = (/** @type {string} */ hit, /** @type {string} */ id) => selected?.hit === hit && selected.id === id;
  /** @type {(hit: string, id: string, label: string, attributes?: Record<string, string | number>) => Record<string, string | number>} */
  const touchable = (hit, id, label, attributes = {}) => ({ 'data-hit': hit, 'data-id': id, 'data-key': `${hit}-${id}`, tabindex: 0, role: 'button', 'aria-label': label, ...attributes });

  const shapes = shapesOn(home, level).sort((a, b) => surface(b.points) - surface(a.points)); // the small ones over the large ones
  const zones = shapes.filter(({ kind }) => kind !== 'room');
  const rooms = shapes.filter(({ kind }) => kind === 'room').sort((a, b) => Number(isSelected('shape', a.id)) - Number(isSelected('shape', b.id)));
  const house = level === OUTSIDE ? houseOf(home) : [];
  const items = pinned(home, level);

  const chosen = editing && selected?.hit === 'shape' ? shapes.find(({ id }) => id === selected.id) : undefined;
  const linked = chosen ? together(home, chosen) : [];

  const outline = (/** @type {Shape} */ shape) => draw('polygon', {
    points: path(shape.points),
    class: `kind-${KINDS.includes(shape.kind) ? shape.kind : 'other'}${isSelected('shape', shape.id) ? ' selected' : linked.includes(shape) ? ' linked' : ''}`,
    'stroke-width': Math.max(isSelected('shape', shape.id) || linked.includes(shape) || shape.kind === 'room' ? 3 : 1, shape.kind === 'room' ? WALL * scale : 0),
    ...touchable('shape', shape.id, `${shapeName(shape)}, ${t('drawing.surface', formatNumber(surface(shape.points), 1))}`),
  });

  // The name of a shape, where nothing hides it. Left out when there is no room for it.
  const label = (/** @type {Shape} */ shape) => {
    const box = bounds(shape.points);
    const text = shapeName(shape);
    const high = (box.bottom - box.top) * scale;
    if ((box.right - box.left) * scale < text.length * 7 || high < 17) return [];
    const above = shape.kind === 'room' ? [] : [...house, ...shapes.filter((other) => other !== shape && surface(other.points) < surface(shape.points))];
    const spot = clearest(shape.points, above.map(({ points }) => points), items.map(({ spot: { x, y } }) => [x, y]));
    if (!spot) return [];
    const [x, y] = [X(spot[0]), Y(spot[1])];
    if (items.some(({ spot: at }) => Math.abs(X(at.x) - x) < 18 + text.length * 4 && Math.abs(Y(at.y) - y) < 26)) return [];
    return high < 60 ? [draw('text', { x, y: y + 5, class: 'name' }, text)]
      : [draw('text', { x, y: y - 3, class: 'name' }, text), draw('text', { x, y: y + 14 }, t('drawing.surface', formatNumber(surface(shape.points), 1)))];
  };

  const opening = (/** @type {Opening} */ { id, kind, x, y, angle, width: meters }) => {
    const long = meters * scale;
    const thick = Math.max(5, WALL * scale * 1.2);
    const window = kind === 'window';
    return draw('g', { transform: `translate(${X(x)} ${Y(y)}) rotate(${angle})`, class: `opening${isSelected('opening', id) ? ' selected' : ''}`, ...(editing ? touchable('opening', id, t(window ? 'drawing.window' : 'drawing.door')) : { 'aria-hidden': 'true' }) },
      draw('rect', { x: -long / 2, y: -thick / 2, width: long, height: thick, class: window ? 'gap framed' : 'gap' }),
      draw('path', { d: window ? `M${-long / 2} 0H${long / 2}` : `M${-long / 2} 0V${long}A${long} ${long} 0 0 0 ${long / 2} 0` }),
      editing && draw('rect', { x: -Math.max(long, 32) / 2, y: -16, width: Math.max(long, 32), height: 32, class: 'touch' }));
  };

  // An item, with what has to be done at its top right and a problem at its top left. Or a problem that has a place of its own.
  const pin = (/** @type {(Item | Problem) & { spot: Spot }} */ record) => {
    const alone = 'since' in record;
    const found = states.get(record.id) ?? [];
    const todo = found.find((state) => state !== 'problem');
    const glyph = icon(alone ? 'problem' : areaOf(home, record).icon);
    for (const [name, value] of Object.entries({ x: -9, y: alone ? -10 : -9, width: 18, height: 18 })) glyph.setAttribute(name, String(value));
    const hit = alone ? 'problem' : 'item';
    const big = isSelected(hit, record.id);
    return draw('g', { transform: `translate(${X(record.spot.x)} ${Y(record.spot.y)})`, class: `pin ${alone ? 'alone' : found.join(' ')}${only && !found.includes(only) ? ' dimmed' : ''}${big ? ' selected' : ''}`,
      ...touchable(hit, record.id, [record.name, ...found.map((state) => STATES[state]())].join(', ')) },
    draw('circle', { r: 22, class: 'touch' }), draw('circle', { r: big ? 19 : 16, class: 'disc' }), glyph,
    todo && draw('circle', { cx: 13, cy: -13, r: 8.5, class: 'mark' }),
    todo && draw('path', { d: todo === 'late' ? 'M13-17V-12.500M13-9.500v.1' : 'M13-13h.01', class: 'sign' }),
    !alone && found.includes('problem') && draw('path', { d: 'M-13-23-23-5H-3z', class: 'warning' }),
    !alone && found.includes('problem') && draw('path', { d: 'M-13-16.500V-12M-13-8.500v.1', class: 'warning-sign' }),
    (scale > 31 || big) && draw('text', { y: 34, class: 'name' }, record.name));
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

  // What the selected shape is changed with: its corners, the middle of its edges to add one, and the length of its edges.
  const handles = () => {
    const shape = chosen;
    if (!shape || linking) return [];
    const box = bounds(shape.points);
    const center = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    const sides = edges(shape.points).map((edge, i) => ({ i, turn: angleOf(edge), long: distance(...edge), middle: along(edge, 0.5), free: freeSpot(home, shape, i) }));
    return [
      ...sides.filter(({ long }) => long * scale > 30).map(({ i, long, middle: [x, y] }) => {
        const [away, down] = [x - center[0], y - center[1]];
        const far = Math.hypot(away, down) || 1;
        const text = t('drawing.length', formatNumber(long, 2));
        return draw('g', { transform: `translate(${X(x) + (away / far) * 26} ${Y(y) + (down / far) * 20})`, class: 'side', ...touchable('side', String(i), `${t('drawing.side', i + 1)}, ${text}`) },
          // Touched further out than it is written: a door or a window on the wall is not under it.
          draw('rect', { x: (away / far) * 20 - 30, y: (down / far) * 12 - 16, width: 60, height: 32, class: 'touch' }), draw('text', { y: 5, class: 'length' }, text));
      }),
      ...sides.filter(({ long }) => long * scale > 70).map(({ i, turn, free: [x, y] }) => draw('g', { transform: `translate(${X(x)} ${Y(y)}) rotate(${turn})`, class: `middle${selected?.side === i ? ' selected' : ''}`, ...touchable('middle', String(i), t('drawing.side', i + 1)) },
        draw('circle', { r: 18, class: 'touch' }), draw('rect', { x: -12, y: -5, width: 24, height: 10, rx: 5 }))),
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

  canvas.classList.toggle('over-picture', over);
  canvas.replaceChildren(.../** @type {Node[]} */ ([
    ...zones.map(outline), editing && grid(), ...home2d, ...rooms.map(outline), ...openingsOn(home, level).map(opening), ...shapes.flatMap(label),
    sketch && draw('polygon', { points: path(sketch), class: 'sketch' }),
    sketch && draw('text', { x: (X(sketch[0][0]) + X(sketch[2][0])) / 2, y: (Y(sketch[0][1]) + Y(sketch[2][1])) / 2 + 5, class: 'name' }, t('drawing.size', formatNumber(Math.abs(sketch[2][0] - sketch[0][0]), 2), formatNumber(Math.abs(sketch[2][1] - sketch[0][1]), 2))),
    ...guides.map(([axis, value]) => draw('path', { d: axis ? `M0 ${Y(value)}H${width}` : `M${X(value)} 0V${height}`, class: 'guide' })),
    ...rays.map((ray) => draw('path', { d: `M${path(ray).replace(' ', 'L')}`, class: 'guide' })),
    ...handles(), ...items.map(pin), imported, bubble,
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
