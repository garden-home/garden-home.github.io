// Draws the model of the plan. What can be touched carries the same attributes as in plancanvas.js.
import { formatNumber, openingName, shapeName } from './context.js';
import { draw } from './dom.js';
import { bulkOf, garageDoorOf, isPipe, KINDS, openingsOn, OUTSIDE, shapesOn, STYLES, styleOf } from './drawing.js';
import { angle, along, bounds, clearest, clustered, inside, overlap, surface } from './geometry.js';
import { t } from './i18n.js';
import { APART, DOTS_APART, groupNode, hitOf, houseOf, NEAR, pinNode, touchable } from './plancanvas.js';
import { barsOf, boxOf, fencesOf, gatesOf, hides, layered, lens, ordered, reliefOf, shared, sidesSeen, standingAt, wallsOf, WALL_HEIGHT } from './solid.js';

const GUTTER = 0.15; // meters, from its top to its bottom
const WATER = 0.15; // meters, under the edge of a pool

// What does not depend on where the model is seen from: it is found once, and not each time a finger moves.
/** @type {(home: Home, floors: Floor[]) => Storey[]} */
export const storeysOf = (home, floors) => [...new Set(floors.map(({ z }) => z))].map((z) => {
  const here = floors.filter((floor) => floor.z === z).map(({ level, pins }) => ({ level, pins, shapes: shapesOn(home, level).sort((a, b) => surface(b.points) - surface(a.points)) }));
  const isRoom = (/** @type {Shape} */ { kind }) => kind === 'room';
  const reliefs = new Map(here.map(({ level, shapes }) => [level, reliefOf(shapes)]));
  // From the outside alone, the house is one thing.
  const house = floors.length === 1 && floors[0].level === OUTSIDE ? houseOf(home) : [];
  const houseWalls = new Set(house.length ? wallsOf(house, openingsOn(home, house[0].levelId)) : []);
  const walls = [...here.flatMap(({ level, shapes }) => wallsOf(shapes.filter(isRoom), openingsOn(home, level))), ...houseWalls];
  // The names of the shapes, only when a single level is shown: where neither another shape nor a pin is in the way.
  const names = floors.length > 1 ? [] : here.flatMap(({ pins, shapes }) => shapes.flatMap((shape, i) => {
    const over = isRoom(shape) ? [] : [...shapes.slice(i + 1), ...house].map(({ points }) => points);
    const spot = clearest(shape.points, over, pins.map(({ spot: { x, y } }) => [x, y]));
    return spot && !over.some((points) => inside(spot, points)) ? [{ shape, spot, text: shapeName(shape), high: reliefs.get(shape.levelId)?.get(shape)?.ground ?? 0 }] : [];
  }));
  // A gate and a fence stand in front of what is behind them, like a wall.
  const gates = here.flatMap(({ level, shapes }) => [...gatesOf(shapes.filter(isRoom), openingsOn(home, level)), ...fencesOf(openingsOn(home, level))]);
  for (const wall of [...walls, ...gates]) {
    const relief = reliefs.get(wall.shape.levelId);
    wall.base = houseWalls.has(wall) || !relief ? 0 : wall.gate ? standingAt(relief, along(wall.edge, 0.5), 0.05) : relief.get(wall.shape)?.base ?? 0;
  }
  return { z, reliefs, house, houseWalls, walls: [...walls, ...gates], shared: shared(walls), names };
});

/**
 * @param {SVGSVGElement} canvas
 * @param {{ home: Home, floors: Floor[], storeys: Storey[], camera: ModelCamera, width: number, height: number, selected: Selected | null, states: Map<string, State[]>, only: State | null, named: boolean }} scene "named" when the pins are few, and all have their icon and their name
 */
export function paintModel(canvas, { home, floors, storeys, camera, width, height, selected, states, only, named: few }) {
  const view = lens(camera, { width, height });
  const { scale } = camera;
  const close = few || scale >= NEAR;
  const line = (/** @type {Point[]} */ points) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  let dugs = 0;
  /** @type {Set<string>} A door between two rooms is on two walls: both are touched, and one is reached with the keyboard. */
  const told = new Set();
  /** @type {(wall: Wall, z: number) => Node} */
  const fenceNode = ({ edge, long, band, holes: [{ opening }] }, z) => {
    const { id } = opening;
    const style = styleOf(opening);
    const bulk = bulkOf(opening);
    // A gutter hangs under its height, and a downpipe goes down to the ground, along the levels below.
    const [from, tall] = style === 'gutter' ? [bulk.height - GUTTER, GUTTER] : isPipe(opening) ? [Math.min(0, -z), bulk.height - Math.min(0, -z)] : [0, bulk.height];
    const first = !told.has(id);
    told.add(id);
    const at = (/** @type {number} */ far, /** @type {number} */ high) => view.at(along(edge, far / (long || 1)), z + high);
    return draw('g', { class: `fence ${style}${selected?.hit === 'opening' && selected.id === id ? ' selected' : ''}`, ...(first ? touchable('opening', id, openingName(opening)) : { 'data-hit': 'opening', 'data-id': id }) },
      ...(bulk.depth && band ? boxOf(band, tall, camera).map(({ top, points }) => draw('polygon', { points: line(points.map(([point, high]) => view.at(point, z + from + high))), class: top ? 'top' : 'face' }))
        : [draw('polygon', { points: line([at(0, 0), at(long, 0), at(long, bulk.height), at(0, bulk.height)]), class: 'panel' }),
          draw('path', { d: barsOf(long, bulk.height, style === 'railing').map((ends) => `M${line(ends.map(([far, high]) => at(far, high))).replace(' ', 'L')}`).join(''), class: 'bars' })]));
  };
  /** @type {(wall: Wall, storey: Storey) => Node[]} */
  const wallNodes = (wall, { z: floor, houseWalls, shared: same }) => {
    const z = floor + (wall.base ?? 0);
    if (wall.holes[0]?.opening.kind === 'fence') return [fenceNode(wall, z)];
    const house = houseWalls.has(wall);
    const { edge, long, holes, inward, shape, side } = wall;
    /** @type {(from: number, to: number, bottom: number, top: number) => Point[]} */
    const face = (from, to, bottom, top) => /** @type {[number, number][]} */ ([[from, bottom], [to, bottom], [to, top], [from, top]]).map(([far, high]) => view.at(along(edge, far / (long || 1)), z + high));
    const front = hides(wall, camera) || same.get(wall)?.some((other) => hides(other, camera)); // also the one of the room behind
    const d = [face(0, long, 0, WALL_HEIGHT), ...holes.map(({ from, to, bottom, top }) => face(from, to, bottom, top))].map((points) => `M${line(points)}Z`).join('');
    // The light always comes from the same side of the home.
    const shade = Math.abs(inward[0]) > Math.abs(inward[1]) ? 'side-wall' : 'end-wall';
    /** @type {Record<string, string>} */
    const hit = house ? { 'data-hit': 'house', 'data-id': '' } : { 'data-hit': 'wall', 'data-id': JSON.stringify([shape.id, side]) }; // with the keyboard, a wall is reached from its room
    return [
      ...(wall.gate ? [] : [draw('path', { d, 'fill-rule': 'evenodd', class: `wall ${shade}${front ? ' front' : ''}`, ...(front ? {} : hit) })]),
      ...holes.map(({ opening, from, to, bottom, top }) => {
        const { id } = opening;
        const { kind, glazed, open } = STYLES[styleOf(opening)];
        const look = kind === 'gate' ? 'gate' : glazed ? 'glass' : open ? 'passage' : 'leaf';
        const first = !house && !told.has(id);
        told.add(id);
        const panel = draw('polygon', { points: line(face(from, to, bottom, top)), class: `${look}${selected?.hit === 'opening' && selected.id === id ? ' selected' : ''}`, ...(first ? touchable('opening', id, openingName(opening)) : !house ? { 'data-hit': 'opening', 'data-id': id } : front ? { 'pointer-events': 'none' } : hit) });
        const { wicket } = garageDoorOf(home, opening);
        if (!wicket) return panel;
        // Along the wall, which can go the other way.
        const way = Math.cos(((opening.angle - angle(edge)) * Math.PI) / 180) < 0 ? -1 : 1;
        const [start, end] = wicket.map((at) => (from + to) / 2 + way * at);
        return draw('g', {}, panel, draw('polygon', { points: line(face(start, end, bottom, top - 0.1)), class: look, 'pointer-events': 'none' }));
      }),
    ];
  };

  // What is at the same height is drawn together: a shed can be in front of the house, or behind it.
  /** @type {(storey: Storey) => Node[]} */
  const storeyNodes = (storey) => {
    const { z, reliefs, house, walls } = storey;
    const outline = (/** @type {Point[]} */ points, /** @type {number} */ high) => line(points.map((point) => view.at(point, z + high)));
    const look = (/** @type {Shape} */ { kind }) => `kind-${KINDS.includes(kind) ? kind : 'other'}`;
    const flat = (/** @type {Shape} */ shape, high = 0, attributes = {}) => draw('polygon', { points: outline(shape.points, high), class: look(shape), ...attributes });
    const touched = (/** @type {Shape} */ shape) => touchable('shape', shape.id, `${shapeName(shape)}, ${t('drawing.surface', formatNumber(surface(shape.points), 1))}`);
    /** @type {(shape: Shape, where: Relief) => Node} */
    const zone = (shape, { base, top }) => {
      if (Math.abs(top - base) < 0.001) return flat(shape, base, touched(shape));
      const { points } = shape;
      const dug = top < base;
      const sides = sidesSeen(points, camera, dug).flatMap(([from, to]) => ['', 'shade'].map((name) => draw('polygon', { points: line([view.at(from, z + base), view.at(to, z + base), view.at(to, z + top), view.at(from, z + top)]), class: name })));
      const end = draw('polygon', { points: outline(points, top) });
      if (!dug) return draw('g', { class: `relief ${look(shape)}`, ...touched(shape) }, ...sides, end);
      // Only what is seen through the hole. The water is a little under the edge.
      const id = `hole-${dugs++}`;
      return draw('g', { class: `relief ${look(shape)}`, ...touched(shape) },
        draw('clipPath', { id }, draw('polygon', { points: outline(points, base) })),
        draw('g', { 'clip-path': `url(#${id})` }, end, ...sides, shape.kind === 'pool' && base - top > WATER && draw('polygon', { points: outline(points, base - WATER), class: 'water' })),
        draw('polygon', { points: outline(points, base), class: 'edge' }));
    };
    const layers = [...reliefs.values()].map((relief) => ({ relief, ...layered(relief, view.near) }));
    const zones = (/** @type {'low' | 'high'} */ name) => layers.flatMap(({ relief, [name]: some }) => some.map((shape) => zone(shape, /** @type {Relief} */ (relief.get(shape)))));
    const floorsOf = (/** @type {boolean} */ high) => layers.flatMap(({ relief }) => [...relief].filter(([{ kind }, { base }]) => kind === 'room' && base > 0 === high).map(([shape, { base }]) => flat(shape, base, touched(shape))));
    return /** @type {Node[]} */ ([
      ...zones('low'), ...floorsOf(false),
      house.length > 0 && draw('g', touchable('house', '', t('drawing.house')), ...house.map((shape) => flat(shape))),
      ...zones('high'), ...floorsOf(true),
      ...ordered(walls, view).flatMap((wall) => wallNodes(wall, storey)),
    ].filter(Boolean));
  };

  const pins = floors.flatMap(({ level, pins: all, z }) => {
    const relief = storeys.find((storey) => storey.z === z)?.reliefs.get(level) ?? new Map();
    return all.map((record) => ({ record, at: view.at([record.spot.x, record.spot.y], z + standingAt(relief, [record.spot.x, record.spot.y])) }));
  });
  const isBig = (/** @type {Pin} */ record) => selected?.hit === hitOf(record) && selected.id === record.id;
  const isDot = (/** @type {Pin} */ record) => !('since' in record) && !isBig(record) && !states.get(record.id)?.length && !close;
  // The one that is selected stays apart, over the others.
  const others = pins.filter(({ record }) => !isBig(record));
  const found = [...clustered(others.map(({ record, at }) => ({ at, small: isDot(record) })), APART, DOTS_APART).map((all) => all.map((i) => others[i])), ...pins.filter(({ record }) => isBig(record)).map((one) => [one])]
    .map((some) => ({ some: some.map(({ record }) => record), x: some.reduce((sum, { at }) => sum + at[0], 0) / some.length, y: some.reduce((sum, { at }) => sum + at[1], 0) / some.length }));

  /** @type {(x: number, y: number, wide: number, high: number) => Box} around a point */
  const around = (x, y, wide, high) => ({ left: x - wide / 2, right: x + wide / 2, top: y - high / 2, bottom: y + high / 2 });
  const taken = found.map(({ x, y }) => around(x, y, 36, 36));
  // The names go where there is room for them.
  const names = storeys.flatMap(({ z, names: all }) => all.flatMap(({ shape, spot, text, high }) => {
    const seen = bounds(shape.points.map((point) => view.at(point, z + high)));
    if (seen.right - seen.left < text.length * 8 || seen.bottom - seen.top < 20) return [];
    const [x, y] = view.at(spot, z + high);
    const box = around(x, y, text.length * 8, 18);
    if (taken.some((other) => overlap(box, other))) return [];
    taken.push(box);
    return [draw('text', { x, y: y + 5, class: 'name' }, text)];
  }));

  canvas.replaceChildren(...storeys.flatMap(storeyNodes), ...names, ...found.map(({ some, x, y }) => {
    if (some.length > 1) return groupNode(some, states, only, x, y);
    const [record] = some;
    const big = isBig(record);
    const box = around(x, y + 29, record.name.length * 7.4 + 4, 17);
    const named = big || (close && !taken.some((other) => overlap(box, other)));
    if (named) taken.push(box);
    return pinNode(home, record, states, only, { x, y, big, dot: isDot(record), named: named ? [0, 34] : undefined });
  }));
}
