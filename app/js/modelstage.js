// The plan as a model: turned with a finger, moved and zoomed with two. It is only looked at: the plan is drawn from above.
import { group, icon } from './components.js';
import { store } from './context.js';
import { draw, el } from './dom.js';
import { OUTSIDE, roofsOn, shapesOn } from './drawing.js';
import { bounds, clearest, edges } from './geometry.js';
import { t } from './i18n.js';
import { paintModel, storeysOf } from './modelcanvas.js';
import { contentOf, houseOf } from './plancanvas.js';
import { heightAt, slopesOf } from './roofs.js';
import { alongAt, fitted, lens, shifted, swung, WALL_HEIGHT, zoomed } from './solid.js';

/** @type {Map<string, ModelCamera>} From where each level is seen, and the whole home, as long as the app is open. */
const cameras = new Map();
/** @type {Set<string>} Those that were moved or zoomed by hand. The others show it all, whatever the size of the screen. */
const byHand = new Set();
/** @type {Map<string, string>} What each of them was made to see: once the plan is larger or smaller, it is seen as a whole again. */
const contents = new Map();
const FIRST = { turn: 330, tilt: 45 }; // degrees
let size = { width: 0, height: 0 };

/**
 * @param {{ floors: Floor[], states: Map<string, State[]>, only: State | null, selected: Selected | null, found: string | null, named: boolean, roofed: boolean, toggleRoof: (() => void) | null }} shown "found" is the id of a pin to come close to
 * @param {(hit: string | undefined, id: string, pointOn: (level: string) => Point, part?: Part) => void} touch "part" is the wall that was touched
 * @param {...Node} over
 */
export function modelStage({ floors, states, only, selected, found, named, roofed, toggleRoof }, touch, ...over) {
  const key = floors.length > 1 ? 'whole' : floors[0].level;
  const canvas = /** @type {SVGSVGElement} */ (draw('svg', { class: 'canvas model', tabindex: 0, role: 'group', 'aria-label': t('drawing.modelCanvas'), 'data-key': 'canvas' }));
  const storeys = storeysOf(store.state, floors, roofed); // the stage is built again when the plan changes
  let sought = found;
  let checked = false;

  const reliefOn = (/** @type {string} */ level) => storeys.flatMap(({ reliefs }) => reliefs.get(level) ?? [])[0] ?? new Map();
  const camera = () => /** @type {ModelCamera} */ (cameras.get(key));
  const content = () => {
    const { state } = store;
    return floors.flatMap(({ level, z }) => [
      ...contentOf(state, level).map((point) => /** @type {[Point, number]} */ ([point, z])),
      ...(floors.length > 1 ? roofsOn(state, level) : []).flatMap((shape) => slopesOf(shape).flat().map((point) => /** @type {[Point, number]} */ ([point, z + WALL_HEIGHT + heightAt(shape, point)]))), // even hidden: showing it moves nothing
      ...[...reliefOn(level)].flatMap(([{ points }, { ground }]) => (ground ? points.map((point) => /** @type {[Point, number]} */ ([point, z + ground])) : [])),
      ...[...shapesOn(state, level).filter(({ kind }) => kind === 'room'), ...(level === OUTSIDE ? houseOf(state) : [])].flatMap(({ points }) => points.map((point) => /** @type {[Point, number]} */ ([point, z + WALL_HEIGHT]))),
    ]);
  };
  const fit = () => { byHand.delete(key); cameras.set(key, fitted(cameras.get(key) ?? FIRST, size, content())); };
  function show() {
    if (!size.width || !size.height) return; // not on screen yet: see the observer below
    if (!checked) {
      checked = true;
      const all = content();
      const now = JSON.stringify([bounds(all.map(([point]) => point)), Math.max(0, ...all.map(([, high]) => high))]);
      if (contents.get(key) !== now) fit();
      contents.set(key, now);
    }
    for (const { pins, z } of floors) {
      const pin = pins.find(({ id }) => id === sought);
      if (!pin) continue;
      byHand.add(key);
      cameras.set(key, { ...camera(), scale: Math.max(35, camera().scale), x: pin.spot.x, y: pin.spot.y, z });
    }
    sought = null;
    const { activeElement } = document;
    const focused = activeElement instanceof SVGElement && canvas.contains(activeElement) ? activeElement.dataset : null;
    const { key: focusedKey, hit = '', id = '' } = focused ?? {};
    paintModel(canvas, { home: store.state, floors, storeys, camera: camera(), ...size, selected, states, only, named });
    if (!focusedKey) return;
    // Pins that come close to each other are put together, and the other way round: the focus follows the first of them.
    const idsOf = (/** @type {string} */ kind, /** @type {string} */ text) => /** @type {string[]} */ (kind === 'group' ? JSON.parse(text) : [text]);
    const [first] = idsOf(hit, id);
    const pin = [...canvas.querySelectorAll('.pin')].map((node) => /** @type {SVGElement} */ (node)).find(({ dataset }) => idsOf(dataset.hit ?? '', dataset.id ?? '').includes(first));
    /** @type {SVGElement} */ (canvas.querySelector(`[data-key="${CSS.escape(focusedKey)}"]`) ?? (first ? pin : null) ?? canvas).focus({ preventScroll: true });
  }
  /** @param {ModelCamera} next */
  const see = (next) => {
    const { x, y, scale } = camera();
    if (next.x !== x || next.y !== y || next.scale !== scale) byHand.add(key); // and not only turned
    cameras.set(key, next);
    show();
  };
  const middle = () => /** @type {Point} */ ([size.width / 2, size.height / 2]);
  /** @type {(event: { clientX: number, clientY: number }) => Point} */
  const placeOf = ({ clientX, clientY }) => { const { left, top } = canvas.getBoundingClientRect(); return [clientX - left, clientY - top]; };
  /** @type {(hit: string | undefined, id: string, place: Point, point?: Point | null) => void} "point" replaces the one that is at this place */
  const touched = (hit, id, place, point = null) => {
    const view = lens(camera(), size);
    const pointOn = (/** @type {string} */ level) => point ?? view.ground(place, (floors.find((floor) => floor.level === level)?.z ?? 0) + ([...reliefOn(level)].find(([shape]) => hit === 'shape' && shape.id === id)?.[1].ground ?? 0));
    if (hit !== 'wall') { touch(hit, id, pointOn); return; }
    const [shapeId, side] = JSON.parse(id);
    const shape = floors.flatMap(({ level }) => shapesOn(store.state, level)).find((other) => other.id === shapeId);
    if (shape) touch(hit, shapeId, pointOn, { id: shapeId, side, at: alongAt(edges(shape.points)[side], view, place) });
  };

  /** @type {Map<number, PointerEvent>} */
  const fingers = new Map();
  /** @type {{ hit?: string, id: string, start: PointerEvent, moved: boolean } | null} */
  let gesture = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, event);
    const target = /** @type {SVGElement | null} */ (/** @type {Element} */ (event.target).closest('[data-hit]'));
    gesture = fingers.size > 1 ? null : { hit: target?.dataset.hit, id: target?.dataset.id ?? '', start: event, moved: false };
  });
  canvas.addEventListener('pointermove', (event) => {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    if (fingers.size === 1) {
      if (!gesture) { fingers.set(event.pointerId, event); return; } // one of two fingers was lifted
      if (!gesture.moved && Math.hypot(event.clientX - gesture.start.clientX, event.clientY - gesture.start.clientY) < 7) return;
      gesture.moved = true;
    }
    fingers.set(event.pointerId, event);
    const [right, down] = [event.clientX - before.clientX, event.clientY - before.clientY];
    if (fingers.size === 1) {
      see(event.shiftKey ? shifted(camera(), size, placeOf(before), placeOf(event)) : swung(camera(), -right * 0.4, down * 0.3));
    } else if (fingers.size === 2) {
      const [other] = [...fingers.values()].filter(({ pointerId }) => pointerId !== event.pointerId);
      const [[x, y], [u, v], [a, b]] = [other, before, event].map(placeOf);
      const [was, is] = [Math.hypot(u - x, v - y), Math.hypot(a - x, b - y)];
      const [from, to] = /** @type {[Point, Point]} */ ([[(x + u) / 2, (y + v) / 2], [(x + a) / 2, (y + b) / 2]]);
      see(zoomed(shifted(camera(), size, from, to), size, is / Math.max(1, was), to));
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!fingers.delete(event.pointerId) || !gesture) return;
    const { hit, id, start, moved } = gesture;
    gesture = null;
    if (!moved) touched(hit, id, placeOf(start));
  });
  canvas.addEventListener('pointercancel', (event) => { fingers.delete(event.pointerId); gesture = null; });
  // As on the plan seen from above, the browser does nothing of its own with a finger here.
  canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    see(zoomed(camera(), size, Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0015)), placeOf(event)));
  }, { passive: false });

  /** @type {Record<string, Point>} */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  canvas.addEventListener('keydown', (event) => {
    const { hit, id = '' } = /** @type {SVGElement} */ (event.target).dataset;
    const arrow = ARROWS[event.key];
    const [x, y] = middle();
    if (arrow) see(event.shiftKey ? shifted(camera(), size, [x, y], [x - arrow[0] * 40, y - arrow[1] * 40]) : swung(camera(), -arrow[0] * 10, arrow[1] * 10));
    else if (event.key === 'Enter' || event.key === ' ') {
      // What is reported in a shape that has the focus is inside it.
      const [inside] = hit === 'shape' ? floors.flatMap(({ level, pins }) => shapesOn(store.state, level).filter((shape) => shape.id === id).map((shape) => clearest(shape.points, [], pins.map(({ spot }) => [spot.x, spot.y])))) : [];
      touched(hit, id, [x, y], inside);
    }
    else return;
    event.preventDefault();
  });

  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height || (width === size.width && height === size.height && canvas.firstChild)) return;
    size = { width, height };
    if (cameras.has(key) && !byHand.has(key)) fit();
    show();
  }).observe(canvas);
  show();

  const control = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => el('button', { type: 'button', ariaLabel: text, onclick }, icon(glyph));
  const roofs = toggleRoof ? [control('roof', t('drawing.roofs'), toggleRoof)] : [];
  for (const node of roofs) { node.setAttribute('aria-pressed', String(roofed)); node.dataset.key = 'roofs'; }
  return el('div', { className: 'stage' }, canvas, group(...roofs,
    control('add', t('drawing.zoomIn'), () => see(zoomed(camera(), size, 1.35, middle()))),
    control('minus', t('drawing.zoomOut'), () => see(zoomed(camera(), size, 1 / 1.35, middle()))),
    control('fit', t('drawing.fit'), () => { fit(); show(); })), ...over);
}
