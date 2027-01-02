// The plan of the home: a screen to look at it, and one to draw it. Both share the canvas, moved and zoomed with the fingers.
import { chip, chipsNamed, group, icon, iconButton, row } from './components.js';
import { errorText, formatNumber, levelName, openingName, partName, pictures, shapeName, store, tried, ui } from './context.js';
import { localDay } from './days.js';
import { $, button, draw, el, toast } from './dom.js';
import { addBlock, addOpening, addRoof, addShape, besideOf, changeOpening, checkTurn, continuing, cornersOf, deletedLevels, deleteOpening, deleteShape, drawnOn, familyOf, fenceAt, firstSide, gapOf, gateAt, GROUND, isFree, isPipe, isRoof, joinFences, KINDS, laid, lengthOf, levels, lineOf, linkShapes, moveLevel, moveShape, openingsOn, OUTSIDE, PART, partKey, partOf, pinched, pipeAt, pivotOf, place, placedOf, reshape, roofAt, roofsOn, savedStyle, saveRoof, saveShape, scaledTo, shapesOn, spanned, spotOf, styleOf, STYLES, stylesOf, together, traced, turnShape, unlinkShape, wallAt, wallOf } from './drawing.js';
import { canRedo, canUndo, change, redo, undo } from './edits.js';
import { AppError } from './errors.js';
import { readPicture, readPlanFile } from './filedialogs.js';
import { along, angle, bounds, clearest, direction, distance, edges, inside, narrow, project, rectangle, ringOf, rounded, sideOf, spanOf, surface, turned } from './geometry.js';
import { t } from './i18n.js';
import { openItem } from './itemdialogs.js';
import { viewChoice } from './itemlist.js';
import { modelStage } from './modelstage.js';
import { contentOf, hitOf, houseOf, paint, paintPicture, partsOn, pinned, STATES } from './plancanvas.js';
import { openAdd, openBlockForm, openDistanceForm, openImport, openLevels, openNear, openOpeningForm, openPart, openPictureForm, openPin, openRoofForm, openShape, openShapeForm, openSideForm, openSpanForm, openUnplaced } from './plandialogs.js';
import { leftOf, plan } from './planning.js';
import { openProblem } from './problemdialogs.js';
import { iconOf, itemOf, openProblems, present, problemOf, searchItems } from './records.js';
import { roofOf } from './roofs.js';
import { ask } from './sheets.js';
import { stacked } from './solid.js';
import { across, aligned, between, pushed, pushedSpan, pushedTo, squared } from './snapping.js';

/** @type {Map<string, Camera>} What is seen of each level, as long as the app is open. */
const cameras = new Map();
/** @type {Set<string>} The levels that were moved or zoomed by hand. The others are shown as a whole, whatever the size of the screen, such as once the keyboard is gone. */
const byHand = new Set();
let size = { width: 0, height: 0 };
/** @type {Selected | null} */
let selected = null;
let tool = 'select';
let roofed = true; // whether the model of the whole house has its roof
const ADDED = ['room', 'zone', 'roof', 'door', 'window', 'gate', 'fence', 'gutter']; // the tools that add something, then give way to "select"
const OPENED = ['door', 'window', 'gate', 'fence', 'gutter'];
/** @type {string | null} The kind of the next zone, once one was chosen. */
let zoneKind = null;
/** @type {Record<string, string>} The precise door, window, gate and fence that was last chosen, by tool. */
const styles = {};
/** @type {State | null} */
let only = null;
let whole = false; // whether the model has all the levels
let listed = false; // whether the results of the search are listed
/** @type {{ block: Block, frame: Frame, guessed: boolean } | null} What was read in a file, until it is added to the plan. */
let imported = null;

/** @type {Map<string, { picture: Picture, image: ImageBitmap } | null>} The picture under each level, once it was looked for. */
const backgrounds = new Map();
/** @type {{ level: string, marks: Point[] | null } | null} The level whose picture is being put in its place, and the points to measure it by. */
let adjusting = null;
/** @type {string | null} The level that is moved as a whole, over the one below. */
let laying = null;

// The level shown. It can have been deleted since it was chosen.
function shownLevel() {
  const all = levels(store.state);
  if (!all.some(({ id }) => id === ui.level)) ui.level = all[0]?.id ?? null;
  return ui.level ?? '';
}

// What each pin of the plan tells: a task to do, the most urgent one, and a problem.
function statesOf() {
  const { late, now } = plan(store.state, localDay());
  /** @type {Map<string, State[]>} */
  const states = new Map();
  // What is about a part of the plan is told there only. The task of a group is also the one of the items it is still to do for.
  /** @type {(part: Part | undefined) => string | null} */
  const keyOf = (part) => (part && partOf(store.state, part) ? partKey(part) : null);
  for (const [state, lines] of /** @type {[State, PlannedTask[]][]} */ ([['now', now], ['late', late]])) {
    for (const { task } of lines) {
      const key = keyOf(task.part);
      for (const id of key ? [key] : [task.itemId, ...leftOf(store.state, task, localDay()).map((item) => item.id)]) if (id) states.set(id, [state]);
    }
  }
  for (const { id, itemId, part } of openProblems(store.state)) {
    states.set(id, ['problem']);
    const shown = keyOf(part) ?? itemId;
    if (shown) states.set(shown, [...(states.get(shown) ?? []).filter((state) => state !== 'problem'), 'problem']);
  }
  return states;
}

// Everything that has a pin on a level. A part of the plan that is looked for has one, even with nothing to do now.
/** @type {(level: string, states: Map<string, State[]>) => Pin[]} */
const shownOn = (level, states) => [...pinned(store.state, level), ...partsOn(store.state, level, sought ? new Map([[sought, []], ...states]) : states, partName)];
/** @type {string | null} */
let sought = null;
/** @type {Set<string> | null} What had a place on the plan when it was last touched. */
let known = null;
const onPlan = () => new Set([...present(store.state.items).filter((item) => spotOf(store.state, item)), ...openProblems(store.state).filter(({ spot, part }) => spot ?? part), ...present(store.state.tasks).filter(({ part }) => part)].map(({ id }) => id));
// The items that are searched, or null for all of them. The others, the problems and the walls are then left out.
const wanted = () => (ui.query.trim() ? new Set(searchItems(store.state, null, ui.query).map(({ id }) => id)) : null);
/** @type {(level: string, states: Map<string, State[]>) => Pin[]} */
const visibleOn = (level, states) => { const found = wanted(); return shownOn(level, states).filter(({ id }) => !found || found.has(id)); };

// An item or a problem.
/** @param {string} id */
const recordOf = (id) => itemOf(store.state, { itemId: id }) ?? problemOf(store.state, id);
const isPin = (/** @type {string | undefined} */ hit) => hit === 'item' || hit === 'problem';

const blockShown = () => imported && laid(imported.block, imported.frame);
/** @param {Block} block */
const pointsOf = (block) => block.shapes.flatMap(({ points }) => points);

/** @type {(level: string) => Shape[]} */
const besideRooms = (level) => { const beside = besideOf(store.state, level); return beside ? shapesOn(store.state, beside.id).filter(({ kind }) => kind === 'room') : []; };

/** @type {(home: Home, level: string) => void} */
function fit(home, level) {
  const block = blockShown();
  const points = [...contentOf(home, level), ...(block ? pointsOf(block) : [])];
  const under = adjusting && backgrounds.get(level);
  if (under) points.push(...cornersOf(under.picture));
  if (laying) points.push(...besideRooms(level).flatMap((shape) => shape.points));
  const box = points.length ? bounds(points) : { left: 0, top: 0, right: 12, bottom: 9 };
  const scale = Math.min(120, Math.max(4, Math.min((size.width - 48) / Math.max(1, box.right - box.left), (size.height - 72) / Math.max(1, box.bottom - box.top))));
  byHand.delete(level);
  cameras.set(level, { scale, x: (box.left + box.right - size.width / scale) / 2, y: (box.top + box.bottom - size.height / scale) / 2 });
}

/** @type {(states: Map<string, State[]> | null, all?: boolean) => HTMLButtonElement[]} "states" to count what has something to do, or what is found, "all" when no level is alone */
const levelChips = (states, all = false) => levels(store.state).map((level) => {
  const count = states ? visibleOn(level.id, states).filter(({ id }) => ui.query.trim() || states.has(id)).length : 0; // or how many results
  return chip(`level-${level.id}`, !all && level.id === shownLevel(), () => { ui.level = level.id; whole = false; selected = null; ui.refresh(); }, levelName(level), count > 0 && el('span', { className: 'count', textContent: String(count) }));
});

export function renderPlan() {
  tool = 'select';
  imported = null;
  adjusting = null;
  laying = null;
  ui.placing = null;
  if (ui.found && !wanted()?.has(ui.found)) ui.query = ''; // looked for from elsewhere
  // What was just added where the plan was touched has to be seen.
  if (ui.query && known && [...onPlan()].some((id) => !known?.has(id))) ui.query = '';
  if (!ui.query) known = null;
  if (!isPin(selected?.hit) && selected?.hit !== 'part') selected = null;
  sought = ui.found?.startsWith(PART) ? ui.found : selected?.hit === 'part' ? selected.id : null;
  const search = el('input', { type: 'search', className: 'search', value: ui.query, placeholder: t('item.find'), ariaLabel: t('item.search'),
    oninput: () => { known = null; ui.query = search.value; listed = true; selected = null; fill(); }, onfocus: () => { if (!listed && ui.query.trim()) { listed = true; fill(); } } });
  search.dataset.key = 'plan-search';
  // While typing, all but the search is drawn again: it keeps the focus, and the keyboard of the phone stays.
  let below = planBelow();
  const fill = () => { const next = planBelow(); below[0].before(...next); for (const node of below) node.remove(); below = next; };
  return [el('div', { className: 'finder' }, search, ...viewChoice()), ...below];
}

// The results of the search, those that are on the plan first. Touching one shows it, on its level.
/** @param {Map<string, State[]>} states */
function results(states) {
  if (!listed || !ui.query.trim()) return [];
  const all = levels(store.state);
  const found = searchItems(store.state, null, ui.query).map((item) => ({ item, spot: spotOf(store.state, item) }));
  const list = [...found.filter(({ spot }) => spot), ...found.filter(({ spot }) => !spot)].map(({ item, spot }) => {
    const level = spot && all.find(({ id }) => id === spot.levelId);
    const placed = placedOf(store.state, item).length;
    // On an iPhone, a button that is touched does not take the focus from the search: it would open the list again.
    const show = () => { $('[data-key="plan-search"]')?.blur(); listed = false; ui.level = spot?.levelId ?? null; ui.found = item.id; ui.refresh(); };
    return row(iconOf(store.state, item), item.name, level ? show : () => openItem(item), [level ? levelName(level) : placed ? t('group.placed', placed) : t('drawing.notPlaced'), toldOf(states)(item)].filter(Boolean).join(' · '));
  });
  const node = el('div', { className: 'results', ariaLabel: t('drawing.results') }, list.length ? group(...list) : el('p', { className: 'help', textContent: t('item.none') }));
  node.setAttribute('role', 'group');
  return [node];
}

// All that is under the search.
function planBelow() {
  const states = statesOf();
  const level = shownLevel();
  if (ui.found || levels(store.state).length < 2) whole = false; // what is looked for is on its level
  const all = ui.model && whole;
  const here = (all ? levels(store.state).map(({ id }) => id) : [level]).flatMap((id) => visibleOn(id, states)).map(({ id }) => states.get(id) ?? []);
  const filter = (/** @type {State} */ state, /** @type {string} */ text) => chip(`only-${state}`, only === state, () => { only = only === state ? null : state; ui.refresh(); },
    state === 'problem' ? icon('problem') : el('span', { className: `dot ${state}`, textContent: state === 'late' ? '!' : '•', ariaHidden: 'true' }), t('drawing.count', text, here.filter((found) => found.includes(state)).length));
  return [
    ...results(states),
    chipsNamed(t('drawing.shown'), ...(ui.model && levels(store.state).length > 1 ? [chip('level-whole', all, () => { whole = true; selected = null; ui.refresh(); }, t('drawing.whole'))] : []), ...levelChips(states, all)),
    ...(ui.query.trim() ? [] : [chipsNamed(t('drawing.only'), filter('late', t('plan.late')), filter('now', t('drawing.toDo')), filter('problem', t('problem.title')))]),
    (ui.model ? showModel : stageAbove)(states, el('button', { type: 'button', className: 'tonal edit', onclick: () => { selected = null; ui.go('draw'); } }, icon('edit'), t('common.edit'))),
  ];
}

/** @type {(states: Map<string, State[]>, over: Node) => HTMLElement} */
const stageAbove = (states, over) => stage(false, states, over);
/** @type {(states: Map<string, State[]>, over: Node) => HTMLElement} */
function showModel(states, over) {
  const shown = levels(store.state).filter(({ id }) => whole || id === shownLevel());
  const floors = stacked(shown).map(({ level, z }) => ({ level, z: whole ? z : 0, pins: visibleOn(level, states) }));
  const { found } = ui;
  ui.found = null;
  const pin = floors.flatMap(({ pins }) => pins).find(({ id }) => id === found);
  if (pin) selected = { hit: hitOf(pin), id: pin.id };
  return modelStage({ floors, states, only: ui.query.trim() ? null : only, selected, found, named: Boolean(wanted()), roofed: floors.length > 1 && roofed, toggleRoof: floors.some(({ level }) => floors.length > 1 && roofsOn(store.state, level).length) ? () => { roofed = !roofed; ui.refresh(); } : null }, (hit, id, pointOn, part) => {
    const level = shapesOn(store.state, shownLevel()).some((shape) => shape.id === id) ? shownLevel() : floors.find((floor) => shapesOn(store.state, floor.level).some((shape) => shape.id === id))?.level ?? shownLevel();
    look(hit, id, floors.map((floor) => floor.level), states, { levelId: level, point: pointOn(level) }, part);
  }, over);
}

const toldOf = (/** @type {Map<string, State[]>} */ states) => (/** @type {Item | Problem | PartPin} */ record) => (states.get(record.id) ?? []).map((name) => STATES[name]()).join(' · ');
// Opens what was touched while looking at the plan. "part" is the wall that was touched, if there is one.
/** @type {(hit: string | undefined, id: string, shown: string[], states: Map<string, State[]>, where: { levelId: string, point: Point }, part?: Part) => void} */
function look(hit, id, shown, states, { levelId, point: [x, y] }, part) {
  const { state } = store;
  known = onPlan();
  const pins = shown.flatMap((level) => visibleOn(level, states));
  const close = hit === 'group' ? pins.filter((record) => JSON.parse(id).includes(record.id)) : [];
  const item = hit === 'item' && itemOf(state, { itemId: id });
  const problem = hit === 'problem' && problemOf(state, id);
  const shape = hit === 'shape' && shapesOn(state, levelId).find((other) => other.id === id);
  const told = hit === 'opening' ? { id } : hit === 'part' ? pins.flatMap((record) => ('onPart' in record && record.id === id ? [record.onPart] : []))[0] : part;
  if (close.length) openNear(close, toldOf(states), openPin);
  else if (told) openPart(told);
  else if (item) openItem(item);
  else if (problem) openProblem(problem);
  else if (shape) openShape(shape, shownOn(levelId, states).filter((record) => ('onPart' in record ? partOf(state, record.onPart)?.rooms.includes(shape) : inside([record.spot.x, record.spot.y], shape.points))), toldOf(states), { levelId, x, y });
  else if (hit === 'house') { ui.level = GROUND; ui.refresh(); }
  else if (selected) select(null);
}

// Selecting something, or choosing a tool, draws the screen again.
/** @param {Selected | null} next */
function select(next) {
  selected = next;
  ui.refresh();
}

const levelBar = () => chipsNamed(t('drawing.shown'), ...levelChips(null), chip('levels', false, () => { const beside = besideOf(store.state, shownLevel()); openLevels(beside && !adjusting && !imported && shapesOn(store.state, shownLevel()).length ? { level: shownLevel(), beside, lay: startLaying } : null); }, icon('edit'), t('drawing.levels')));

// Nothing is added yet: the block is shown beside what is already there, to be put in its place.
/** @param {any} event the choice of a file */
async function importPlan({ target }) {
  const [file] = target.files;
  if (!file) return;
  const read = await readPlanFile(file);
  target.value = ''; // so that the same file can be chosen again
  if (!read || ui.view !== 'draw') return;
  const level = shownLevel();
  const box = bounds(pointsOf(read));
  const there = contentOf(store.state, level);
  const { right, top } = there.length ? bounds(there) : { right: -1, top: 0 };
  imported = { block: read, guessed: read.guessed, frame: { x: right + 1 - box.left, y: top - box.top, angle: 0, scale: 1 } };
  tool = 'select';
  ui.placing = null;
  cameras.delete(level); // to see it all
  select(null);
}

// Under the canvas, while a block is being put in its place: what it is, and what can be done with it.
/** @param {NonNullable<typeof imported>} current */
function importBars({ block, frame, guessed }) {
  const { left, top, right, bottom } = bounds(pointsOf(laid(block, frame)));
  const status = el('div', { className: 'status' }, el('p', {},
    el('strong', { textContent: t('import.found', block.shapes.length, block.openings.length) }),
    ` ${t('drawing.size', formatNumber(right - left, 2), formatNumber(bottom - top, 2))}. ${guessed ? t('import.guessed') : t('import.hint')}`));
  status.setAttribute('role', 'status');
  const update = (/** @type {Frame} */ next) => { imported = { block, guessed: false, frame: next }; };
  const action = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => {
    const node = iconButton(glyph, text, onclick);
    node.dataset.key = `import-${glyph}`;
    return node;
  };
  const bar = el('div', { className: 'toolbar', ariaLabel: t('import.title') },
    action('turn', t('import.quarter'), () => { update({ ...frame, angle: (frame.angle + 90) % 360 }); cameras.delete(shownLevel()); ui.refresh(); }),
    action('edit', t('import.size'), () => openBlockForm(laid(block, frame), frame, (next) => { update(next); cameras.delete(shownLevel()); ui.refresh(); })),
    action('remove', t('common.cancel'), stopImport),
    action('check', t('import.add'), () => {
      const before = imported;
      imported = null; // set at once: the screen is drawn again before the change returns
      if (!tried(() => change((home) => addBlock(home, shownLevel(), laid(block, frame))))) { imported = before; ui.refresh(); }
    }));
  bar.setAttribute('role', 'toolbar');
  return [status, bar];
}
function stopImport() {
  imported = null;
  ui.refresh();
}

// The picture of a level is only read when the level is drawn.
/** @param {string} level */
async function loadPicture(level) {
  if (backgrounds.has(level)) return;
  backgrounds.set(level, null);
  try {
    const picture = await pictures.get(level);
    if (!picture) return;
    backgrounds.set(level, { picture, image: await globalThis.createImageBitmap(picture.blob) });
    if (ui.view === 'draw' && !document.querySelector('dialog[open]')) ui.refresh();
  } catch (error) { // the plan can be drawn without it
    toast(errorText(error));
  }
}

// Those of the deleted levels. Only done when the app is opened: until then, the level can come back with "undo".
export async function forgetPictures() {
  try {
    for (const { id } of deletedLevels(store.state)) await pictures.remove(id);
  } catch { /* tried again the next time */ }
}

/** @param {any} event the choice of a file */
async function addPicture({ target }) {
  const [file] = target.files;
  if (!file) return;
  const read = await readPicture(file);
  target.value = '';
  if (!read || ui.view !== 'draw') return;
  const level = shownLevel();
  const there = contentOf(store.state, level);
  const { left, top, right, bottom } = there.length ? bounds(there) : { left: 0, top: 0, right: 12, bottom: 9 };
  // As large as what is there, and at least 40 m, until it is measured.
  const picture = { ...read, levelId: level, x: (left + right) / 2, y: (top + bottom) / 2, angle: 0, opacity: 0.8, scale: Math.max(40, right - left) / read.width };
  try {
    const image = await globalThis.createImageBitmap(read.blob);
    await pictures.put(picture);
    backgrounds.set(level, { picture, image });
    adjusting = { level, marks: [] };
    cameras.delete(level); // to see it all
    select(null);
  } catch (error) {
    toast(errorText(error));
  }
}

// Kept at once on screen, then on the device.
/** @type {(level: string, fields: Partial<Picture>) => void} */
function changePicture(level, fields) {
  const under = backgrounds.get(level);
  if (!under) return;
  under.picture = { ...under.picture, ...fields };
  pictures.put(under.picture).catch((error) => toast(errorText(error)));
}

// How far a level was moved between two states of the data.
/** @type {(former: Home, next: Home, level: string) => Point} */
const gapBetween = (former, next, level) => { const [[x, y], [u, v]] = [former, next].map((home) => shapesOn(home, level)[0].points[0]); return [u - x, v - y]; };

// Moves or turns the whole level. Its picture, which is only on this device, goes with it: undoing does not bring it back.
/** @type {(level: string, move: Point, degrees?: number) => void} */
function shiftLevel(level, move, degrees = 0) {
  const { left, top, right, bottom } = bounds(shapesOn(store.state, level).flatMap(({ points }) => points));
  if (!tried(() => change((home) => moveLevel(home, level, move, degrees)))) return;
  const picture = backgrounds.get(level)?.picture;
  if (!picture) return;
  const [[x, y]] = turned([[picture.x, picture.y]], degrees, [(left + right) / 2, (top + bottom) / 2]);
  changePicture(level, { x: x + move[0], y: y + move[1], angle: (picture.angle + degrees) % 360 });
}
function startLaying() {
  laying = shownLevel();
  tool = 'select';
  ui.placing = null;
  cameras.delete(laying); // to see both
  select(null);
}

// Under the canvas, while a level is being put over the one below.
/** @type {(level: string, beside: Level) => HTMLElement[]} */
function layBars(level, beside) {
  const status = el('div', { className: 'status' }, el('p', { textContent: t('drawing.layHint', levelName(beside)) }));
  status.setAttribute('role', 'status');
  const action = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => {
    const node = iconButton(glyph, text, onclick);
    node.dataset.key = `lay-${glyph}`;
    return node;
  };
  const seen = (/** @type {() => void} */ work) => () => { work(); cameras.delete(level); ui.refresh(); };
  const bar = el('div', { className: 'toolbar', ariaLabel: t('drawing.lay', levelName(beside)) },
    action('fit', t('drawing.layCorner'), seen(() => shiftLevel(level, gapOf(store.state, level)))),
    action('turn', t('import.quarter'), seen(() => shiftLevel(level, [0, 0], 90))),
    action('check', t('picture.done'), () => { laying = null; ui.refresh(); }));
  bar.setAttribute('role', 'toolbar');
  return [status, bar];
}

// Under the canvas, while a picture is being put in its place.
/** @type {(level: string, picture: Picture) => HTMLElement[]} */
function pictureBars(level, picture) {
  const measuring = Boolean(adjusting?.marks);
  const status = el('div', { className: 'status' }, el('p', { textContent: measuring ? t('picture.measureHint') : t('picture.hint') }));
  status.setAttribute('role', 'status');
  const action = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => {
    const node = iconButton(glyph, text, onclick);
    node.dataset.key = `picture-${glyph}`;
    return node;
  };
  const measure = action('ruler', t('picture.measure'), () => { adjusting = { level, marks: measuring ? null : [] }; ui.refresh(); });
  measure.setAttribute('aria-pressed', String(measuring));
  const bar = el('div', { className: 'toolbar', ariaLabel: t('picture.adjust') },
    measure,
    action('turn', t('import.quarter'), () => { changePicture(level, { angle: (picture.angle + 90) % 360 }); ui.refresh(); }),
    action('edit', t('picture.look'), () => openPictureForm(picture, ({ turn, opacity }) => {
      checkTurn(turn);
      changePicture(level, { angle: (picture.angle + turn) % 360, opacity });
      ui.refresh();
    })),
    action('remove', t('common.delete'), () => ask(t('picture.delete'), t('common.delete'), () => {
      pictures.remove(level).then(() => { backgrounds.set(level, null); adjusting = null; ui.refresh(); }, (error) => toast(errorText(error)));
    })),
    action('check', t('picture.done'), () => { adjusting = null; ui.refresh(); }));
  bar.setAttribute('role', 'toolbar');
  return [status, bar];
}

export function renderDraw() {
  if (!levels(store.state).length) return renderPlan();
  const placing = ui.placing ? recordOf(ui.placing) : undefined;
  const choose = (/** @type {string} */ name) => { tool = name; ui.placing = null; select(null); };
  const toolButton = (/** @type {string} */ name, /** @type {string} */ glyph, /** @type {string} */ text, /** @type {boolean} */ pressed, onclick = () => choose(name)) => {
    const node = iconButton(glyph, text, onclick);
    node.setAttribute('aria-pressed', String(pressed));
    node.dataset.key = `tool-${name}`;
    return node;
  };
  const level = shownLevel();
  void loadPicture(level);
  const under = backgrounds.get(level);
  const adjust = () => { adjusting = { level, marks: null }; tool = 'select'; ui.placing = null; select(null); };
  const photo = el('input', { type: 'file', hidden: true, accept: 'image/jpeg,image/png,image/webp', onchange: addPicture });
  const file = el('input', { type: 'file', hidden: true, onchange: importPlan }); // of any type: a phone may not know this one, and would refuse it
  const step = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ work, /** @type {boolean} */ possible) => {
    const node = el('button', { type: 'button', ariaLabel: text, disabled: !possible, onclick: () => tried(work) }, icon(glyph));
    node.dataset.key = `tool-${glyph}`;
    return node;
  };
  if (tool === 'link' && !chosenOne()?.shape) tool = 'select';
  if (adjusting && (adjusting.level !== level || !under)) adjusting = null;
  if (adjusting && under) return [levelBar(), stage(true, statesOf()), ...pictureBars(level, under.picture)];
  if (imported) return [levelBar(), stage(true, statesOf()), ...importBars(imported)];
  const beside = laying === level ? besideOf(store.state, level) : null;
  if (!beside || !shapesOn(store.state, level).length) laying = null;
  const tools = el('div', { className: 'toolbar', ariaLabel: t('drawing.tools') },
    
    toolButton('select', 'select', t('drawing.select'), Boolean(!placing && tool === 'select')),
    toolButton('add', 'add', t('drawing.add'), Boolean(placing) || ADDED.includes(tool), () => openAdd(choose, () => { choose('select'); openUnplaced((id) => { ui.placing = id; ui.refresh(); }); })),
    toolButton('import', 'import', t('import.tool'), false, () => openImport({ plan: () => file.click(), picture: () => photo.click(), adjust: under ? adjust : null })), file, photo);
  tools.setAttribute('role', 'toolbar');
  const steps = group(step('undo', t('common.undo'), undo, canUndo()), step('redo', t('drawing.redo'), redo, canRedo()));
  steps.classList.add('steps');
  if (laying && beside) return [levelBar(), stage(true, statesOf(), steps), ...layBars(level, beside)];
  return [levelBar(), stage(true, statesOf(), steps, ...shapeActions()), statusBar(placing), tools];
}

// Over the canvas, for the selected shape: turning it, and linking it to another one or not any more.
function shapeActions() {
  const shape = chosenOne()?.shape;
  if (!shape || tool !== 'select' || ui.placing || selected?.corner !== undefined || selected?.side !== undefined) return [];
  const action = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => {
    const node = el('button', { type: 'button', className: 'tonal', onclick }, icon(glyph), text);
    node.dataset.key = `shape-${glyph}`;
    return node;
  };
  if (isRoof(shape)) return ['gable', 'shed'].includes(roofOf(shape).form) ? [el('div', { className: 'over' }, action('turn', t('drawing.turnRoof'), () => tried(() => change((home) => saveRoof(home, shape.id, { side: (roofOf(shape).side + 1) % 4 })))))] : [];
  const linked = together(store.state, shape).length > 1;
  return [el('div', { className: 'over' },
    action('turn', t('import.quarter'), () => tried(() => change((home) => turnShape(home, shape.id, 90)))),
    linked && action('unlink', t('drawing.unlink'), () => tried(() => change((home) => unlinkShape(home, shape.id)))),
    !linked && shapesOn(store.state, shape.levelId).length > 1 && action('link', t('drawing.link'), () => { tool = 'link'; ui.refresh(); }))];
}

// Under the canvas: what is selected and what can be done with it, or what the chosen tool does.
/** @param {Item | Problem | undefined} placing */
function statusBar(placing) {
  /** @type {(text: string, detail: string, ...actions: Node[]) => HTMLElement} */
  const bar = (text, detail, ...actions) => {
    const node = el('div', { className: 'status' }, el('p', {}, el('strong', { textContent: text }), detail && ` ${detail}`), ...actions);
    node.setAttribute('role', 'status');
    return node;
  };
  const hint = (/** @type {string} */ text) => bar('', text);
  if (placing) return hint(t('drawing.hint.place', placing.name));
  const chosen = chosenOne();
  if (tool === 'zone') return chipsNamed(t('drawing.hint.zone'), ...KINDS.filter((kind) => kind !== 'room')
    .map((kind) => chip(`kind-${kind}`, kind === kindOfZone(), () => { zoneKind = kind; ui.refresh(); }, el('span', { className: `swatch kind-${kind}`, ariaHidden: 'true' }), shapeName({ kind, name: '' }))));
  if (OPENED.includes(tool)) {
    const text = tool === 'door' ? t('drawing.hint.door') : tool === 'window' ? t('drawing.hint.window') : tool === 'fence' ? t('drawing.hint.fence') : tool === 'gutter' ? (styles[tool] === 'downpipe' ? t('drawing.hint.downpipe') : t('drawing.hint.gutter')) : t('drawing.hint.gate');
    return el('div', {}, bar(t(`drawing.${styles[tool] ?? tool}`), text), chipsNamed(t('drawing.kind'), ...stylesOf([tool])
      .map((style) => chip(`style-${style}`, style === (styles[tool] ?? tool), () => { styles[tool] = style; ui.refresh(); }, t(`drawing.${style}`)))));
  }
  const remove = button(t('common.delete'), removeSelected, 'danger-text');
  if (chosen?.shape) {
    const { shape } = chosen;
    const isPlain = selected?.corner === undefined && selected?.side === undefined;
    if (isRoof(shape) && isPlain) return bar(t('drawing.roof'), t('drawing.surface', formatNumber(surface(shape.points), 1)), button(t('common.edit'), () => openRoofForm(shape, (form) => firstSide(store.state, shape.levelId, shape.points, form), (fields) => change((home) => saveRoof(home, shape.id, fields))), 'quiet'), remove);
    if (tool === 'link') return bar('', t('drawing.hint.link', shapeName(shape)), button(t('common.cancel'), () => { tool = 'select'; ui.refresh(); }, 'quiet'));
    if (selected?.corner !== undefined && shape.points.length > 3) return bar(t('drawing.corner', selected.corner + 1), '', button(t('drawing.removeCorner'), removeSelected, 'danger-text'));
    if (selected?.side !== undefined && shape.points[selected.side]) {
      const { side } = selected;
      return bar(t('drawing.side', side + 1), t('drawing.length', formatNumber(sideOf(shape.points, side).length, 2)),
        button(t('common.edit'), () => openSideForm(shape, side), 'quiet'), button(t('drawing.addCorner'), () => addCorner(shape, side), 'quiet'));
    }
    return bar(shapeName(shape), t('drawing.surface', formatNumber(surface(shape.points), 1)),
      button(t('common.edit'), () => openShapeForm(shape, (fields) => change((home) => saveShape(home, shape.id, fields))), 'quiet'), button(t('drawing.copy'), () => copy(shape), 'quiet'), remove);
  }
  if (chosen?.opening) {
    const { opening } = chosen;
    const line = opening.kind === 'fence' && !isPipe(opening) ? lineOf(opening) : [];
    if (selected?.corner !== undefined && line[selected.corner]) return bar(t('drawing.corner', selected.corner), '', button(t('drawing.removeCorner'), removeSelected, 'danger-text'));
    if (selected?.side !== undefined && line[selected.side + 1]) {
      const { side } = selected;
      return bar(t('drawing.side', side + 1), t('drawing.length', formatNumber(distance(line[side], line[side + 1]), 2)),
        button(t('common.edit'), () => openSpanForm(opening, side), 'quiet'), button(t('drawing.addCorner'), () => addBend(opening, side), 'quiet'));
    }
    const joined = opening.kind === 'fence' && continuing(store.state, opening).others.length > 0 && button(t('drawing.join'), () => tried(() => change((home) => joinFences(home, opening.id))), 'quiet');
    return bar(openingName(opening), isPipe(opening) ? '' : t('drawing.length', formatNumber(lengthOf(opening), 2)), ...(joined ? [joined] : []), button(t('common.edit'), () => openOpeningForm(opening), 'quiet'), remove);
  }
  if (chosen?.item) return bar(chosen.item.name, '', button(t('drawing.takeOff'), removeSelected, 'danger-text'));
  if (tool === 'room') return bar(t('drawing.kind.room'), t('drawing.hint.room'));
  if (tool === 'roof') return bar(t('drawing.roof'), t('drawing.hint.roof'));
  return hint(t('drawing.hint.select'));
}

const kindOfZone = () => zoneKind ?? (shownLevel() === OUTSIDE ? 'lawn' : 'other');

// In the exact middle of a side: the wall stays straight.
/** @type {(shape: Shape, side: number) => void} */
const addCorner = ({ id, points }, side) => tried(() => change((home) => {
  reshape(home, id, [...points.slice(0, side + 1), along(edges(points)[side], 0.5), ...points.slice(side + 1)]);
  selected = { hit: 'shape', id, corner: side + 1 };
}));

// The same for a side of a fence.
/** @type {(fence: Opening, side: number) => void} */
const addBend = (fence, side) => tried(() => change((home) => {
  const line = lineOf(fence);
  changeOpening(home, fence.id, traced([...line.slice(0, side + 1), along([line[side], line[side + 1]], 0.5), ...line.slice(side + 1)]));
  selected = { hit: 'opening', id: fence.id, corner: side + 1 };
}));

// What is selected, if it is still there.
function chosenOne() {
  if (!selected) return null;
  const { hit, id } = selected;
  const level = shownLevel();
  if (hit === 'shape') { const shape = drawnOn(store.state, level).find((other) => other.id === id); return shape ? { shape } : null; }
  if (hit === 'opening') { const opening = openingsOn(store.state, level).find((other) => other.id === id); return opening ? { opening } : null; }
  const item = pinned(store.state, level).find((other) => other.id === id);
  return item ? { item } : null;
}

/** @param {Shape} shape */
const copy = ({ levelId, kind, name, points, height }) => tried(() => change((home) => {
  selected = { hit: 'shape', id: addShape(home, { levelId, kind, name, height, points: points.map(([x, y]) => [x + 1, y + 1]) }) };
}));

function removeSelected() {
  const chosen = chosenOne();
  if (!chosen) return;
  const corner = selected?.corner;
  if (selected?.side !== undefined) return; // a side is not something that can be taken away
  tried(() => change((home) => {
    if (chosen.item) place(home, chosen.item.id, null);
    else if (chosen.opening && corner !== undefined) {
      changeOpening(home, chosen.opening.id, traced(lineOf(chosen.opening).filter((_, i) => i !== corner)));
      selected = { hit: 'opening', id: chosen.opening.id };
      return;
    } else if (chosen.opening) deleteOpening(home, chosen.opening.id);
    else if (corner === undefined) deleteShape(home, chosen.shape.id);
    else if (chosen.shape.points.length > 3) reshape(home, chosen.shape.id, chosen.shape.points.filter((_, i) => i !== corner));
    selected = chosen.shape && corner !== undefined ? { hit: 'shape', id: chosen.shape.id } : null;
  }));
}

// Whether something new can be put over what is touched, instead of selecting it: a gate in a fence, a downpipe on a gutter, or a gutter over a door.
/** @type {(style: string, under: Opening) => boolean} */
const goesOver = (style, under) => (STYLES[style]?.kind === 'gate' && familyOf(under) === 'fence') || (style === 'downpipe' && styleOf(under) === 'gutter') || (style === 'gutter' && familyOf(under) !== 'gutter');

/** @type {(editing: boolean, states: Map<string, State[]>, ...over: Node[]) => HTMLElement} */
function stage(editing, states, ...over) {
  const level = shownLevel();
  const canvas = /** @type {SVGSVGElement} */ (draw('svg', { class: 'canvas', tabindex: 0, role: 'group', 'aria-label': t('drawing.canvas'), 'data-key': 'canvas' }));
  const under = editing ? backgrounds.get(level) : null;
  const backdrop = under && el('canvas', { className: 'picture', ariaHidden: 'true' });
  const scaleBar = el('div', { className: 'scale', ariaHidden: 'true' }, el('i'), el('span'));
  /** @type {[number, number][]} */
  let guides = [];
  /** @type {[Point, Point][]} */
  let rays = [];
  /** @type {Scene['measure']} */
  let measure = null;
  /** @type {Point[] | null} */
  let sketch = null;
  /** @type {[Point, Point] | null} The fence that is being drawn. */
  let line = null;
  /** @type {Home | null} The data as it would be if the finger was lifted now. */
  let trial = null;
  /** @type {Selected | null} The item or the problem that a finger moves: it stays apart from the others. */
  let carried = null;

  const camera = () => /** @type {Camera} */ (cameras.get(level));
  const beside = editing ? besideRooms(level) : [];
  const searched = editing ? null : wanted(); // the stage is built again when the search changes
  function show() {
    if (!size.width || !size.height) return; // not on screen yet: see the observer below
    if (!cameras.has(level)) fit(store.state, level);
    const found = ui.found ? shownOn(level, states).find(({ id }) => id === ui.found) : undefined;
    if (found) {
      const scale = Math.max(35, camera().scale);
      byHand.add(level);
      cameras.set(level, { scale, x: found.spot.x - size.width / 2 / scale, y: found.spot.y - size.height / 2 / scale });
      selected = { hit: hitOf(found), id: found.id };
    }
    ui.found = null;
    const { activeElement } = document;
    const focused = activeElement instanceof SVGElement && canvas.contains(activeElement) ? activeElement.dataset.key : undefined;
    paint(canvas, { home: trial ?? store.state, wanted: searched, beside, parts: editing ? [] : partsOn(store.state, level, sought ? new Map([[sought, []], ...states]) : states, partName), level, camera: camera(), ...size, editing, selected: carried ?? selected, states, only: editing || ui.query.trim() ? null : only, guides, rays, measure, sketch, block: blockShown(), linking: tool === 'link', over: Boolean(under?.picture.opacity), marks: adjusting?.marks ?? [] });
    if (under && backdrop) paintPicture(backdrop, under, { camera: camera(), ...size });
    if (focused) /** @type {SVGElement | null} */ (canvas.parentElement?.querySelector(`[data-key="${CSS.escape(focused)}"]`))?.focus({ preventScroll: true });
    const { scale } = camera();
    const unit = [0.5, 1, 2, 5, 10, 20, 50].find((meters) => meters * scale >= 50) ?? 100;
    /** @type {HTMLElement} */ (scaleBar.firstChild).style.width = `${unit * scale}px`;
    /** @type {HTMLElement} */ (scaleBar.lastChild).textContent = t('drawing.length', formatNumber(unit, 1));
  }

  /** @type {(factor: number, x?: number, y?: number) => void} the point of the canvas that stays in place */
  const zoom = (factor, x = size.width / 2, y = size.height / 2) => {
    const before = camera();
    const scale = Math.min(400, Math.max(3, before.scale * factor));
    byHand.add(level);
    cameras.set(level, { scale, x: before.x + x / before.scale - x / scale, y: before.y + y / before.scale - y / scale });
    show();
  };
  /** @type {(right: number, down: number) => void} in pixels */
  const pan = (right, down) => {
    const { scale, x, y } = camera();
    byHand.add(level);
    cameras.set(level, { scale, x: x - right / scale, y: y - down / scale });
  };
  /** @type {(event: { clientX: number, clientY: number }) => Point} */
  const pointOf = ({ clientX, clientY }) => {
    const { left, top } = canvas.getBoundingClientRect();
    const { scale, x, y } = camera();
    return [(clientX - left) / scale + x, (clientY - top) / scale + y];
  };

  // A coordinate, put in line with a corner that is close, or else to the nearest 10 cm.
  const reach = () => 9 / camera().scale;
  const othersThan = (/** @type {string[]} */ except) => [...shapesOn(store.state, level).filter(({ id }) => !except.includes(id)), ...(level === OUTSIDE ? houseOf(store.state) : []), ...beside];
  /** @type {(value: number, axis: 0 | 1, except?: string[], more?: Point[]) => number} */
  const snap = (value, axis, except = [], more = []) => {
    const near = [...othersThan(except).flatMap(({ points }) => points), ...more].map((point) => point[axis]).sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    if (near === undefined || Math.abs(near - value) * camera().scale > 9) return Math.round(value * 10) / 10;
    guides.push([axis, near]);
    return near;
  };
  /** @type {(point: Point, except?: string[]) => Point} */
  const snapped = ([x, y], except) => [snap(x, 0, except), snap(y, 1, except)];
  // An end or a corner of a fence: in line with the corners, the other fences, and those beside it.
  /** @type {(point: Point, more?: Point[], except?: string) => Point} */
  const snappedEnd = ([x, y], more = [], except = undefined) => {
    const all = [...more, ...openingsOn(store.state, level).filter(({ id, kind }) => kind === 'fence' && id !== except).flatMap(lineOf), ...roofsOn(store.state, level).flatMap(({ points }) => points)];
    return [snap(x, 0, [], all), snap(y, 1, [], all)];
  };
  /** @param {ReturnType<typeof spanned>} where */
  const addOne = (where) => tried(() => change((home) => {
    selected = { hit: 'opening', id: addOpening(home, { levelId: level, ...savedStyle(styles[tool] ?? tool), ...where }) };
    tool = 'select';
  }));

  /** @type {(points: Point[], roof?: { form?: string, side?: number, slope?: number }) => void} "roof" is what suits a new one there */
  const addDrawn = (points, roof = {}) => {
    const kind = tool === 'room' ? 'room' : kindOfZone();
    // It is only added once its name, its kind and its exact size are saved.
    if (tool === 'roof') {
      openRoofForm(null, (form) => (form === roof.form ? roof.side : undefined) ?? firstSide(store.state, level, points, form), (fields) => change((home) => {
        selected = { hit: 'shape', id: addRoof(home, { levelId: level, points, ...fields }) };
        tool = 'select';
      }), roof);
    } else openShapeForm({ kind, name: '', points }, (fields) => change((home) => {
      const id = addShape(home, { levelId: level, kind, points });
      saveShape(home, id, fields);
      selected = { hit: 'shape', id };
      tool = 'select';
    }));
    // Seen behind the form meanwhile.
    sketch = points;
    show();
    const dialog = $('dialog');
    const closed = () => {
      if (dialog.open) return; // told late: it is the list the tool was chosen from
      dialog.removeEventListener('close', closed);
      sketch = null;
      show();
    };
    dialog.addEventListener('close', closed);
  };

  // A tap, or the Enter key.
  /** @type {(hit: string | undefined, id: string, point: Point) => void} */
  function touch(hit, id, point) {
    const { state } = store;
    if (imported || laying) return;
    if (adjusting) {
      if (!adjusting.marks || !under) return;
      const [first] = adjusting.marks;
      if (first && distance(first, point) * camera().scale < 20) return; // too close to be measured, or touched twice
      adjusting.marks = [...adjusting.marks.slice(0, 1), point];
      show();
      if (first) {
        openDistanceForm((meters) => {
          changePicture(level, scaledTo(under.picture, first, point, meters));
          adjusting = { level, marks: null };
          cameras.delete(level); // its size can be very different
          ui.refresh();
        });
        $('dialog').addEventListener('close', () => { if (adjusting?.marks) { adjusting.marks = []; show(); } }, { once: true });
      }
      return;
    }
    const close = hit === 'group' ? pinned(state, level).filter((record) => JSON.parse(id).includes(record.id)) : [];
    if (!editing) {
      const shape = hit === 'shape' && shapesOn(state, level).find((other) => other.id === id);
      const wall = shape && shape.kind === 'room' ? wallOf(shape, point) : null;
      const near = wall && wall.away * camera().scale < Math.min(12, narrow(/** @type {Shape} */ (shape).points) * camera().scale / 5);
      look(hit, id, [level], states, { levelId: level, point }, near ? wall.part : undefined);
      return;
    }
    if (ui.placing) {
      const placing = ui.placing;
      const kind = itemOf(state, { itemId: placing }) ? 'item' : 'problem';
      tried(() => change((home) => {
        place(home, placing, { levelId: level, x: point[0], y: point[1] });
        ui.placing = null;
        tool = 'select';
        selected = { hit: kind, id: placing };
      }));
    } else if (tool === 'roof') {
      const found = roofAt(state, level, point);
      if (found) addDrawn(found.points, found);
      else toast(t('drawing.noRoom'));
    } else if (tool === 'room' || tool === 'zone') {
      const [x, y] = snapped([point[0] - 2, point[1] - 1.5]);
      guides = [];
      addDrawn(rectangle(x, y, 4, 3));
    } else if (OPENED.includes(tool) && hit === 'opening' && !openingsOn(state, level).some((one) => one.id === id && goesOver(styles[tool] ?? tool, one))) { // not a second one over it, but a gate goes in a fence, and a downpipe on a gutter
      tool = 'select';
      select({ hit, id });
    } else if (OPENED.includes(tool)) {
      const style = styles[tool] ?? tool;
      const { width } = STYLES[style];
      const near = 40 / camera().scale;
      const wall = style === 'downpipe' ? pipeAt(state, level, point, Math.min(1, near)) : tool === 'fence' || tool === 'gutter' ? fenceAt(state, level, point, Math.min(1, near), width, tool === 'gutter') : tool === 'gate' ? gateAt(state, level, point, Math.min(1, near), { width, angle: 0 }, true) : wallAt(state, level, point, near, width);
      if (wall) addOne(wall);
      else toast(t('drawing.noWall'));
    } else if (tool === 'link') {
      const shape = chosenOne()?.shape;
      tool = 'select';
      if (shape && hit === 'shape' && id !== shape.id) tried(() => change((home) => linkShapes(home, shape.id, id)));
      else ui.refresh();
    } else if (hit === 'turn' && selected) {
      const { id: turning } = selected;
      tried(() => change((home) => turnShape(home, turning, 90)));
    } else if (hit === 'corner' && selected) select({ hit: 'shape', id: selected.id, corner: Number(id) });
    else if (hit === 'middle' && selected) select({ hit: 'shape', id: selected.id, side: Number(id) });
    else if (hit === 'side') { const { shape, opening } = chosenOne() ?? {}; if (shape) openSideForm(shape, Number(id)); else if (opening) openSpanForm(opening, Number(id)); }
    else if (hit === 'end' && selected) { // an end is only dragged, and a corner can be removed
      const fence = chosenOne()?.opening;
      if (fence && Number(id) && Number(id) < lineOf(fence).length - 1) select({ hit: 'opening', id: selected.id, corner: Number(id) });
    } else if (hit === 'span' && selected) select({ hit: 'opening', id: selected.id, side: Number(id) });
    else if (close.length) openNear(close, toldOf(states), (record) => select({ hit: hitOf(record), id: record.id }));
    else select(hit && (hit === 'shape' || hit === 'opening' || isPin(hit)) ? { hit, id } : null);
  }
  const meters = (/** @type {number} */ value) => t('drawing.length', formatNumber(value, 2));
  const degreesOf = (/** @type {number} */ value) => t('drawing.degrees', formatNumber(value, 1));
  // The sides beside a corner, and its angle.
  /** @type {(points: Point[], i: number) => string} */
  const cornerText = (points, i) => { const { length, corner } = sideOf(points, i); return [meters(sideOf(points, (i || points.length) - 1).length), degreesOf(corner), meters(length)].join(' · '); };

  // Where a door, a window, a gate or a fence goes when it is moved to a point.
  /** @type {(opening: Opening, point: Point, within: number) => { x: number, y: number, angle: number, width: number } | null} */
  const whereTo = (opening, point, within) => (isPipe(opening) ? pipeAt(store.state, level, point, Math.min(0.5, within)) : isFree(opening) ? gateAt(store.state, level, point, Math.min(0.5, within), opening) : wallAt(store.state, level, point, within, opening.width));

  // What moving a finger over something would change. Without an answer, it moves the view.
  /** @type {(hit: string | undefined, id: string, from: Point, to: Point) => ((home: Home) => void) | null} */
  function drag(hit, id, from, to) {
    if (!editing || tool !== 'select' || ui.placing || imported || adjusting) return null;
    if (laying) {
      const found = aligned(shapesOn(store.state, level).flatMap(({ points }) => points), [to[0] - from[0], to[1] - from[1]], beside.map(({ points }) => points), reach());
      guides = found.guides;
      measure = { at: to, text: meters(Math.hypot(...found.move)) };
      return (home) => moveLevel(home, level, found.move);
    }
    if (isPin(hit)) return (home) => place(home, id, { levelId: level, x: to[0], y: to[1] });
    if (hit === 'opening') {
      const opening = openingsOn(store.state, level).find((other) => other.id === id);
      if (opening?.bends) { // it follows the finger from where it was touched: its middle can be far from it
        const points = lineOf(opening);
        const [x, y] = snappedEnd([points[0][0] + to[0] - from[0], points[0][1] + to[1] - from[1]], [], id);
        return (home) => changeOpening(home, id, { x: rounded(opening.x + x - points[0][0]), y: rounded(opening.y + y - points[0][1]) });
      }
      const wall = opening && whereTo(opening, to, 1);
      if (wall && !isFree(opening)) { // how far it is from both corners
        const at = /** @type {Point} */ ([wall.x, wall.y]);
        const [{ edge }] = shapesOn(store.state, level).filter(({ kind }) => kind === 'room').flatMap(({ points }) => edges(points))
          .map((side) => ({ edge: side, ...project(at, side) })).sort((a, b) => a.away - b.away);
        measure = { at: to, text: edge.map((corner) => meters(Math.max(0, distance(corner, at) - wall.width / 2))).join(' · ') };
      }
      return (home) => { if (wall) changeOpening(home, id, wall); };
    }
    if (hit === 'end') {
      const fence = chosenOne()?.opening;
      if (!fence) return null;
      const points = lineOf(fence);
      const i = Number(id);
      const last = points.length - 1;
      const inner = i > 0 && i < last;
      const more = [points[i - 1], points[i + 1], ...(last > 2 ? [points[0], points[last]].filter((end) => end !== points[i]) : [])].filter(Boolean);
      const snapTo = (/** @type {Point} */ point) => snappedEnd(point, more, fence.id);
      const other = !inner && last > 2 ? points[i ? 0 : last] : null; // it can go all around
      const found = other && distance(other, to) < reach() ? { point: other, rays: [] } : squared((inner && ringOf(points)) || points, i, to, reach(), snapTo, !(inner && ringOf(points)));
      const moved = points.map((point, j) => (j === i ? found.point : point));
      const next = moved.filter((point, j) => !j || distance(point, moved[j - 1]) > 0.01); // put on the next corner, they become one
      if (next.length < 2) return null;
      rays = found.rays;
      const corner = inner ? spanOf(moved, i).corner : undefined;
      measure = { at: to, text: [i ? meters(distance(moved[i - 1], moved[i])) : '', corner === undefined ? '' : degreesOf(corner), i < last ? meters(distance(moved[i], moved[i + 1])) : ''].filter(Boolean).join(' · ') };
      return (home) => changeOpening(home, fence.id, traced(next));
    }
    if (hit === 'span') { // like the wall of a room
      const fence = chosenOne()?.opening;
      if (!fence) return null;
      const points = lineOf(fence);
      const i = Number(id);
      const edge = /** @type {[Point, Point]} */ ([points[i], points[i + 1]]);
      const [x, y] = across(edge);
      const found = pushedTo(edge, (to[0] - from[0]) * x + (to[1] - from[1]) * y, [...othersThan([]).map((other) => other.points), ...openingsOn(store.state, level).filter((one) => one.kind === 'fence' && one.id !== fence.id).map(lineOf)], reach());
      const next = pushedSpan(points, i, found.by);
      guides = found.guides;
      const ring = ringOf(next);
      const nextTo = ring ? [(i || ring.length) - 1, (i + 1) % ring.length] : [i - 1, i + 1].filter((j) => j >= 0 && j < next.length - 1);
      measure = { at: to, text: nextTo.length ? [...new Set(nextTo.map((j) => meters(distance(next[j], next[j + 1]))))].join(' · ') : meters(Math.abs(found.by)) };
      return (home) => changeOpening(home, fence.id, traced(next));
    }
    const shape = chosenOne()?.shape;
    if (!shape) return null;
    const { points } = shape;
    const others = othersThan([shape.id]).map((other) => other.points);
    if (hit === 'corner') {
      const i = Number(id);
      const found = squared(points, i, to, reach(), (point) => snapped(point, [shape.id]));
      const next = points.map((other, j) => (j === i ? found.point : other));
      rays = found.rays;
      measure = { at: to, text: cornerText(next, i) };
      return (home) => { reshape(home, shape.id, next); };
    }
    if (hit === 'middle') {
      const i = Number(id);
      const edge = edges(points)[i];
      const [x, y] = across(edge);
      const found = pushedTo(edge, (to[0] - from[0]) * x + (to[1] - from[1]) * y, others, reach());
      const next = pushed(points, i, found.by);
      guides = found.guides;
      const sides = [(i || points.length) - 1, (i + 1) % points.length].map((side) => meters(sideOf(next, side).length));
      measure = { at: to, text: [...new Set(sides)].join(' · ') };
      return (home) => { reshape(home, shape.id, next); };
    }
    if (hit === 'turn') { // by steps of 5 degrees, so that it is easily put upright again
      const pivot = pivotOf(store.state, shape);
      const now = direction(points);
      const degrees = Math.round((now + angle([pivot, to]) - angle([pivot, from])) / 5) * 5 - now;
      measure = { at: to, text: degreesOf(degrees) };
      return (home) => turnShape(home, shape.id, degrees);
    }
    if (hit !== 'shape' || id !== shape.id) return null;
    const all = together(store.state, shape);
    const around = othersThan(all.map((one) => one.id));
    const found = aligned([...points, ...all.filter((one) => one !== shape).flatMap((one) => one.points)], [to[0] - from[0], to[1] - from[1]], around.map((other) => other.points), reach());
    const [right, down] = found.move;
    guides = found.guides;
    // How far the closest shape is, or how far this one went if they touch.
    const [near] = around.map((other) => ({ other, gap: Math.min(...all.map((one) => between(one.points.map(([a, b]) => [a + right, b + down]), other.points))) })).sort((a, b) => a.gap - b.gap);
    measure = { at: to, text: near?.gap ? t('drawing.gap', shapeName(near.other), formatNumber(near.gap, 2)) : meters(Math.hypot(right, down)) };
    return (home) => moveShape(home, shape.id, right, down);
  }

  // The block follows the finger, with its top left corner put in line with what is there.
  /** @type {(frame: Frame, right: number, down: number) => void} */
  function moveBlock(frame, right, down) {
    if (!imported) return;
    const { left, top } = bounds(pointsOf(laid(imported.block, frame)));
    const [x, y] = snapped([left + right, top + down]);
    imported.frame = { ...frame, x: frame.x + x - left, y: frame.y + y - top };
  }

  /** @type {Map<number, PointerEvent>} */
  const fingers = new Map();
  /** @type {{ hit?: string, id: string, start: PointerEvent, last: PointerEvent, from: Point, moved: boolean, action: ((home: Home) => void) | null, frame?: Frame, picture?: Picture } | null} */
  let gesture = null;
  /** @type {{ ids: number[], from: [Point, Point], picture?: Picture, frame?: Frame, marks: Point[] | null } | null} Two fingers on the picture that is adjusted, or on the imported plan. */
  let pinch = null;
  let resizing = false; // whether the size told under the canvas is no longer the one of the imported plan
  const pinchedAt = () => /** @type {[Point, Point]} */ ((pinch?.ids ?? [...fingers.keys()]).map((id) => pointOf(/** @type {PointerEvent} */ (fingers.get(id)))));
  // Once a finger is lifted, or a third one comes.
  const endPinch = () => {
    if (pinch?.picture && under && under.picture !== pinch.picture) changePicture(level, {});
    pinch = null;
    measure = null;
  };
  // The size is told again once no finger is left: the canvas is then replaced.
  /** @param {PointerEvent} event */
  const resizedBy = ({ pointerId }) => {
    if (!resizing || fingers.size > 1 || !fingers.has(pointerId)) return false;
    ui.refresh();
    return true;
  };
  const forget = () => {
    if (gesture?.frame && imported && fingers.size) imported.frame = gesture.frame; // dropped by a second finger
    if (gesture?.picture && under && fingers.size) under.picture = gesture.picture;
    gesture = null; trial = null; carried = null; sketch = null; line = null; guides = []; rays = []; measure = null;
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, event);
    if (fingers.size > 1) { // the second finger zooms: what the first one had begun is dropped
      forget();
      endPinch();
      if (adjusting && under && fingers.size === 2) pinch = { ids: [...fingers.keys()], from: pinchedAt(), picture: under.picture, marks: adjusting.marks };
      else if (imported && fingers.size === 2) pinch = { ids: [...fingers.keys()], from: pinchedAt(), frame: imported.frame, marks: null };
      show();
      return;
    }
    const target = /** @type {SVGElement | null} */ (/** @type {Element} */ (event.target).closest('[data-hit]'));
    gesture = { hit: target?.dataset.hit, id: target?.dataset.id ?? '', start: event, last: event, from: pointOf(event), moved: false, action: null, frame: target?.dataset.hit === 'block' ? imported?.frame : undefined, picture: adjusting && !adjusting.marks ? under?.picture : undefined };
  });
  canvas.addEventListener('pointermove', (event) => {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    if (pinch?.picture && adjusting && under) {
      fingers.set(event.pointerId, event);
      const { place: placed, marks } = pinched(pinch.picture, pinch.marks ?? [], pinch.from, pinchedAt());
      under.picture = { ...pinch.picture, ...placed };
      adjusting.marks = pinch.marks && marks;
      show();
      return;
    }
    if (pinch?.frame && imported) {
      fingers.set(event.pointerId, event);
      const { block } = imported;
      const drawn = bounds(pointsOf(block));
      const at = pinchedAt();
      imported.frame = pinched({ ...pinch.frame, width: drawn.right - drawn.left }, [], pinch.from, at, 1000).place;
      const { left, top, right, bottom } = bounds(pointsOf(laid(block, imported.frame)));
      measure = { at: along(at, 0.5), text: t('drawing.size', formatNumber(right - left, 2), formatNumber(bottom - top, 2)) };
      resizing = true;
      show();
      return;
    }
    if (fingers.size === 2) {
      const [other] = [...fingers.values()].filter(({ pointerId }) => pointerId !== event.pointerId);
      const apart = (/** @type {PointerEvent} */ finger) => Math.hypot(finger.clientX - other.clientX, finger.clientY - other.clientY);
      const { left, top } = canvas.getBoundingClientRect();
      pan((event.clientX - before.clientX) / 2, (event.clientY - before.clientY) / 2);
      zoom(apart(event) / Math.max(1, apart(before)), (event.clientX + other.clientX) / 2 - left, (event.clientY + other.clientY) / 2 - top);
    }
    fingers.set(event.pointerId, event);
    if (!gesture || fingers.size > 1) return;
    if (!gesture.moved && Math.hypot(event.clientX - gesture.start.clientX, event.clientY - gesture.start.clientY) < 7) return;
    gesture.moved = true;
    guides = [];
    rays = [];
    measure = null;
    if (editing && !ui.placing && (tool === 'room' || tool === 'zone' || tool === 'roof')) {
      const [[x, y], [u, v]] = [snapped(gesture.from), snapped(pointOf(event))];
      sketch = rectangle(Math.min(x, u), Math.min(y, v), Math.abs(u - x), Math.abs(v - y));
    } else if (editing && !ui.placing && (tool === 'fence' || (tool === 'gutter' && styles[tool] !== 'downpipe'))) {
      const from = snappedEnd(gesture.from);
      line = [from, snappedEnd(pointOf(event), [from])];
      rays = [line];
      measure = { at: pointOf(event), text: meters(distance(...line)) };
    } else if (gesture.picture && under) {
      const [x, y] = pointOf(event);
      under.picture = { ...gesture.picture, x: gesture.picture.x + x - gesture.from[0], y: gesture.picture.y + y - gesture.from[1] };
    } else if (gesture.frame) {
      const [x, y] = pointOf(event);
      moveBlock(gesture.frame, x - gesture.from[0], y - gesture.from[1]);
    } else {
      const action = drag(gesture.hit, gesture.id, gesture.from, pointOf(event));
      if (action) {
        // What is about a wall can move to another one: the tasks and what was done are copied too, one by one as only that changes.
        const next = { ...store.state, tasks: store.state.tasks.map((task) => ({ ...task })), entries: store.state.entries.map((entry) => ({ ...entry })), items: structuredClone(store.state.items), problems: structuredClone(store.state.problems), plan: structuredClone(store.state.plan) };
        try {
          action(next);
          trial = next;
          gesture.action = action;
          if (isPin(gesture.hit)) carried = { hit: gesture.hit ?? '', id: gesture.id };
        } catch (error) { // such as a triangle that would lose a corner: it stays as it was just before
          if (!(error instanceof AppError)) throw error;
        }
      } else pan(event.clientX - gesture.last.clientX, event.clientY - gesture.last.clientY);
    }
    gesture.last = event;
    show();
  });
  canvas.addEventListener('pointerup', (event) => {
    endPinch();
    if (resizedBy(event)) return;
    if (!fingers.delete(event.pointerId) || !gesture) return;
    const { hit, id, from, moved, action, picture } = gesture;
    const [drawn, fenced] = [sketch, line];
    const to = laying && trial ? gapBetween(store.state, trial, level) : null;
    forget();
    if (to) { shiftLevel(level, to); show(); }
    else if (!moved) touch(hit, id, from);
    else if (picture && under) { changePicture(level, {}); show(); }
    else if (drawn) {
      if (surface(drawn) > 0.2) addDrawn(drawn);
      else show();
    } else if (fenced) {
      if (distance(...fenced) >= 0.3) addOne(spanned(...fenced));
      else show();
    } else if (action) {
      tried(() => change((home) => {
        action(home);
        if (hit === 'end' || hit === 'span') { selected = { hit: 'opening', id: selected?.id ?? '' }; return; } // the fence stays selected
        if (hit === 'corner' || hit === 'middle' || hit === 'turn') selected = { hit: 'shape', id: selected?.id ?? '' };
        else if (hit) selected = { hit, id };
      }));
    } else show(); // without the lines it was put on
  });
  canvas.addEventListener('pointercancel', (event) => {
    forget(); // before the finger is: what it moved goes back
    if (pinch?.picture && adjusting && under) {
      under.picture = pinch.picture;
      adjusting.marks = pinch.marks;
    }
    if (pinch?.frame && imported) imported.frame = pinch.frame;
    pinch = null;
    if (resizedBy(event)) return;
    fingers.delete(event.pointerId);
    show();
  });
  // The browser must do nothing of its own with a finger here. After a quick stroke, it would ignore the next tap, such as on "Save".
  // After a tap, it would also click on what has just opened under the finger.
  canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const { left, top } = canvas.getBoundingClientRect();
    zoom(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0015)), event.clientX - left, event.clientY - top);
  }, { passive: false });

  /** @type {Record<string, Point>} */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  canvas.addEventListener('keydown', (event) => {
    const { hit, id = '' } = /** @type {SVGElement} */ (event.target).dataset;
    const arrow = ARROWS[event.key];
    const middle = /** @type {Point} */ ([camera().x + size.width / 2 / camera().scale, camera().y + size.height / 2 / camera().scale]);
    if (laying && event.key === 'Escape') { laying = null; ui.refresh(); }
    else if (laying && arrow) shiftLevel(level, [arrow[0] / 10, arrow[1] / 10]);
    else if (laying) return;
    else if (adjusting && event.key === 'Escape') { adjusting = null; ui.refresh(); }
    else if (adjusting && under && arrow && !adjusting.marks) {
      changePicture(level, { x: under.picture.x + arrow[0] / 10, y: under.picture.y + arrow[1] / 10 });
      show();
    } else if (adjusting && !arrow && event.key !== 'Enter') return;
    else if (imported && event.key === 'Escape') stopImport();
    else if (imported && arrow && hit === 'block') {
      const { frame } = imported;
      imported.frame = { ...frame, x: frame.x + arrow[0] / 10, y: frame.y + arrow[1] / 10 };
      show();
    } else if (imported && !arrow) return;
    else if (event.key === 'Enter' || event.key === ' ') {
      // What is reported or put in a shape that has the focus is inside it.
      const shape = hit === 'shape' && (!editing || ui.placing) && shapesOn(store.state, level).find((other) => other.id === id);
      touch(hit, id, (shape && clearest(shape.points, [], pinned(store.state, level).map(({ spot }) => [spot.x, spot.y]))) || middle);
    } else if (arrow && editing && tool === 'select' && hit && hit !== 'side' && hit !== 'house' && hit !== 'group') nudge(hit, id, arrow);
    else if (arrow) { pan(-arrow[0] * 40, -arrow[1] * 40); show(); }
    else if (event.key === 'Escape' && editing) { tool = 'select'; ui.placing = null; select(null); }
    else if (editing && (event.key === 'Delete' || event.key === 'Backspace')) {
      // What has the focus, which is not always what is selected.
      if (hit === 'corner' && selected) selected = { hit: 'shape', id: selected.id, corner: Number(id) };
      else if (hit === 'end' && selected && chosenOne()?.opening?.bends) selected = { hit: 'opening', id: selected.id, corner: Number(id) };
      else if (hit && (hit === 'shape' || hit === 'opening' || isPin(hit))) selected = { hit, id };
      else if (hit) return;
      removeSelected();
    }
    else if (editing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { if (event.shiftKey ? canRedo() : canUndo()) tried(event.shiftKey ? redo : undo); }
    else return;
    event.preventDefault();
  });
  // By 10 cm, with the arrow keys.
  /** @type {(hit: string, id: string, arrow: Point) => void} */
  function nudge(hit, id, arrow) {
    const { state } = store;
    /** @type {(point: Point) => Point} */
    const next = ([x, y]) => [x + arrow[0] / 10, y + arrow[1] / 10];
    const shape = hit === 'corner' || hit === 'turn' || hit === 'middle' ? chosenOne()?.shape : drawnOn(state, level).find((other) => other.id === id);
    const item = pinned(state, level).find((other) => other.id === id);
    const opening = hit === 'end' || hit === 'span' ? chosenOne()?.opening : openingsOn(state, level).find((other) => other.id === id);
    tried(() => change((home) => {
      if (hit === 'corner' && shape) reshape(home, shape.id, shape.points.map((point, i) => (i === Number(id) ? next(point) : point)));
      else if (hit === 'middle' && shape) {
        const [x, y] = across(edges(shape.points)[Number(id)]);
        reshape(home, shape.id, pushed(shape.points, Number(id), (arrow[0] * x + arrow[1] * y) / 10));
      } else if (hit === 'turn' && shape) turnShape(home, shape.id, arrow[0] + arrow[1]);
      else if (shape) moveShape(home, id, arrow[0] / 10, arrow[1] / 10);
      else if (item) { const [x, y] = next([item.spot.x, item.spot.y]); place(home, id, { levelId: level, x, y }, 0.35); } // 5 cm more than where it is beside a wall: going away from it leaves it
      else if (hit === 'end' && opening) {
        changeOpening(home, opening.id, traced(lineOf(opening).map((point, i) => (i === Number(id) ? next(point) : point))));
      } else if (hit === 'span' && opening) {
        const points = lineOf(opening);
        const [x, y] = across([points[Number(id)], points[Number(id) + 1]]);
        changeOpening(home, opening.id, traced(pushedSpan(points, Number(id), (arrow[0] * x + arrow[1] * y) / 10)));
      } else if (opening?.bends) { const [x, y] = next([opening.x, opening.y]); changeOpening(home, id, { x: rounded(x), y: rounded(y) }); }
      else if (opening) { const [x, y] = next([opening.x, opening.y]); const wall = whereTo(opening, [x, y], isFree(opening) ? 0.05 : 1); if (wall) changeOpening(home, id, wall); }
      if (hit !== 'corner' && hit !== 'turn' && hit !== 'middle' && hit !== 'end' && hit !== 'span') selected = { hit, id };
    }));
  }

  // The middle of the view stays in the middle when the size of the screen changes.
  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height || (width === size.width && height === size.height && canvas.firstChild)) return;
    for (const id of editing ? [] : [...cameras.keys()].filter((one) => !byHand.has(one))) cameras.delete(id);
    for (const [id, { x, y, scale }] of cameras) cameras.set(id, { scale, x: x - (width - size.width) / 2 / scale, y: y - (height - size.height) / 2 / scale });
    size = { width, height };
    show();
  }).observe(canvas);
  show();

  const control = (/** @type {string} */ glyph, /** @type {string} */ text, /** @type {() => void} */ onclick) => el('button', { type: 'button', ariaLabel: text, onclick }, icon(glyph));
  return el('div', { className: 'stage' }, backdrop, canvas,
    group(control('add', t('drawing.zoomIn'), () => zoom(1.35)), control('minus', t('drawing.zoomOut'), () => zoom(1 / 1.35)), control('fit', t('drawing.fit'), () => { fit(store.state, level); show(); })),
    scaleBar, ...over);
}
