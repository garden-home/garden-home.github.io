// Draws the model of the plan. What can be touched carries the same attributes as in plancanvas.js.
import { formatNumber, shapeName } from './context.js';
import { draw } from './dom.js';
import { KINDS, openingsOn, OUTSIDE, shapesOn } from './drawing.js';
import { along, bounds, clearest, clustered, inside, overlap, surface } from './geometry.js';
import { t } from './i18n.js';
import { APART, DOTS_APART, groupNode, hitOf, houseOf, NEAR, pinNode, touchable } from './plancanvas.js';
import { hides, lens, ordered, wallsOf, WALL_HEIGHT } from './solid.js';

/**
 * @param {SVGSVGElement} canvas
 * @param {{ home: Home, floors: Floor[], camera: ModelCamera, width: number, height: number, selected: Selected | null, states: Map<string, State[]>, only: State | null, named: boolean }} scene "named" when the pins are few, and all have their icon and their name
 */
export function paintModel(canvas, { home, floors, camera, width, height, selected, states, only, named: few }) {
  const view = lens(camera, { width, height });
  const { scale } = camera;
  const close = few || scale >= NEAR;
  const line = (/** @type {Point[]} */ points) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  /** @type {Set<string>} A door between two rooms is on two walls: both are touched, and one is reached with the keyboard. */
  const told = new Set();
  /** @type {(wall: Wall, z: number, house: boolean) => Node[]} */
  const wallNodes = (wall, z, house) => {
    const { edge, long, holes, inward, shape, side } = wall;
    /** @type {(from: number, to: number, bottom: number, top: number) => Point[]} */
    const face = (from, to, bottom, top) => /** @type {[number, number][]} */ ([[from, bottom], [to, bottom], [to, top], [from, top]]).map(([far, high]) => view.at(along(edge, far / (long || 1)), z + high));
    const front = hides(wall, camera);
    const d = [face(0, long, 0, WALL_HEIGHT), ...holes.map(({ from, to, bottom, top }) => face(from, to, bottom, top))].map((points) => `M${line(points)}Z`).join('');
    // The light always comes from the same side of the home.
    const shade = Math.abs(inward[0]) > Math.abs(inward[1]) ? 'side-wall' : 'end-wall';
    /** @type {Record<string, string>} */
    const hit = house ? { 'data-hit': 'house', 'data-id': '' } : { 'data-hit': 'wall', 'data-id': JSON.stringify([shape.id, side]) }; // with the keyboard, a wall is reached from its room
    return [
      draw('path', { d, 'fill-rule': 'evenodd', class: `wall ${shade}${front ? ' front' : ''}`, ...(front ? {} : hit) }),
      ...holes.map(({ opening: { id, kind }, from, to, bottom, top }) => {
        const window = kind === 'window';
        const first = !house && !told.has(id);
        told.add(id);
        return draw('polygon', { points: line(face(from, to, bottom, top)), class: `${window ? 'glass' : 'leaf'}${selected?.hit === 'opening' && selected.id === id ? ' selected' : ''}`, ...(first ? touchable('opening', id, t(window ? 'drawing.window' : 'drawing.door')) : !house ? { 'data-hit': 'opening', 'data-id': id } : front ? { 'pointer-events': 'none' } : hit) });
      }),
    ];
  };

  // What is at the same height is drawn together: a shed can be in front of the house, or behind it.
  /** @type {(z: number) => Node[]} */
  const storeyNodes = (z) => {
    const here = floors.filter((floor) => floor.z === z).map(({ level }) => ({ level, shapes: shapesOn(home, level).sort((a, b) => surface(b.points) - surface(a.points)) }));
    const flat = (/** @type {Shape} */ { points, kind }, attributes = {}) => draw('polygon', { points: line(points.map((point) => view.at(point, z))), class: `kind-${KINDS.includes(kind) ? kind : 'other'}`, ...attributes });
    const ground = (/** @type {Shape} */ shape) => flat(shape, touchable('shape', shape.id, `${shapeName(shape)}, ${t('drawing.surface', formatNumber(surface(shape.points), 1))}`));
    const all = here.flatMap(({ shapes }) => shapes);
    const isRoom = (/** @type {Shape} */ { kind }) => kind === 'room';
    // From the outside alone, the house is one thing.
    const house = floors.length === 1 && floors[0].level === OUTSIDE ? houseOf(home) : [];
    const houseWalls = new Set(house.length ? wallsOf(house, openingsOn(home, house[0].levelId)) : []);
    const walls = here.flatMap(({ level, shapes }) => wallsOf(shapes.filter(isRoom), openingsOn(home, level)));
    return /** @type {Node[]} */ ([
      ...all.filter((shape) => !isRoom(shape)).map(ground), ...all.filter(isRoom).map(ground),
      house.length > 0 && draw('g', touchable('house', '', t('drawing.house')), ...house.map((shape) => flat(shape))),
      ...ordered([...walls, ...houseWalls], view).flatMap((wall) => wallNodes(wall, z, houseWalls.has(wall))),
    ].filter(Boolean));
  };

  const pins = floors.flatMap(({ pins: all, z }) => all.map((record) => ({ record, at: view.at([record.spot.x, record.spot.y], z) })));
  const isBig = (/** @type {Pin} */ record) => selected?.hit === hitOf(record) && selected.id === record.id;
  const isDot = (/** @type {Pin} */ record) => !('since' in record) && !isBig(record) && !states.get(record.id)?.length && !close;
  // The one that is selected stays apart, over the others.
  const others = pins.filter(({ record }) => !isBig(record));
  const found = [...clustered(others.map(({ record, at }) => ({ at, small: isDot(record) })), APART, DOTS_APART).map((all) => all.map((i) => others[i])), ...pins.filter(({ record }) => isBig(record)).map((one) => [one])]
    .map((some) => ({ some: some.map(({ record }) => record), x: some.reduce((sum, { at }) => sum + at[0], 0) / some.length, y: some.reduce((sum, { at }) => sum + at[1], 0) / some.length }));

  /** @type {(x: number, y: number, wide: number, high: number) => Box} around a point */
  const around = (x, y, wide, high) => ({ left: x - wide / 2, right: x + wide / 2, top: y - high / 2, bottom: y + high / 2 });
  const taken = found.map(({ x, y }) => around(x, y, 36, 36));
  // The names go where there is room for them. Those of the shapes only when a single level is shown.
  const names = floors.length > 1 ? [] : floors.flatMap(({ level, z }) => shapesOn(home, level).sort((a, b) => surface(b.points) - surface(a.points)).flatMap((shape, i, all) => {
    const over = [...all.slice(i + 1), ...(level === OUTSIDE && shape.kind !== 'room' ? houseOf(home) : [])].map(({ points }) => points);
    const text = shapeName(shape);
    const seen = bounds(shape.points.map((point) => view.at(point, z)));
    const spot = clearest(shape.points, over, found.map(({ x, y }) => view.ground([x, y], z)));
    if (!spot || over.some((points) => inside(spot, points)) || seen.right - seen.left < text.length * 8 || seen.bottom - seen.top < 20) return [];
    const [x, y] = view.at(spot, z);
    const box = around(x, y, text.length * 8, 18);
    if (taken.some((other) => overlap(box, other))) return [];
    taken.push(box);
    return [draw('text', { x, y: y + 5, class: 'name' }, text)];
  }));

  canvas.replaceChildren(...[...new Set(floors.map(({ z }) => z))].flatMap(storeyNodes), ...names, ...found.map(({ some, x, y }) => {
    if (some.length > 1) return groupNode(some, states, only, x, y);
    const [record] = some;
    const big = isBig(record);
    const box = around(x, y + 29, record.name.length * 7.4 + 4, 17);
    const named = big || (close && !taken.some((other) => overlap(box, other)));
    if (named) taken.push(box);
    return pinNode(home, record, states, only, { x, y, big, dot: isDot(record), named: named ? [0, 34] : undefined });
  }));
}
