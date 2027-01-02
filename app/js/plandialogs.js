// The dialogs about the plan: its rooms, its doors, its levels and the items to put on it.
import { suggested } from './caredialogs.js';
import { group, icon, row, rowText } from './components.js';
import { formatNumber, itemPlace, levelName, openingName, partName, shapeName, store, tradeName, tried, ui } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { bulkOf, changeOpening, checkTurn, deleteLevel, familyOf, isFree, isPipe, isToPlace, KINDS, lengthened, levels, lineOf, mount, mountOf, partKey, partOf, place, resized, roomAt, savedStyle, saveLevel, saveSide, saveSpan, spotOf, styleOf, STYLES, stylesOf } from './drawing.js';
import { change } from './edits.js';
import { bounds, distance, edges, measured, rounded, sideOf, spanOf, surface } from './geometry.js';
import { t } from './i18n.js';
import { openItem, openItemForm } from './itemdialogs.js';
import { entryRow } from './journaldialogs.js';
import { glyphOf } from './plancanvas.js';
import { leftOf, plan as planOf } from './planning.js';
import { openProblem, problemRow, reportRow, solvedRow } from './problemdialogs.js';
import { areas, groupOf, iconOf, itemOf, itemsInside, openProblems, past, searchItems } from './records.js';
import { FORMS, roofOf, SLOPE } from './roofs.js';
import { ask, field, heading, openForm } from './sheets.js';
import { aboutPart } from './subject.js';
import { openTaskForm, taskRow, taskSections } from './taskdialogs.js';

// To the millimeter, except for the few that come from rounding a turned outline: 6.002 is shown as 6.
/** @param {number} value */
const shownLength = (value) => { const whole = Math.round(value * 100) / 100; return Math.abs(whole - value) < 0.0035 ? whole : rounded(value); };

/** @param {number} value */
const lengthText = (value) => String(shownLength(value)).replace('.', formatNumber(0.5, 1)[1]);
// A text field rather than a number one, which can refuse the comma or the point depending on the browser: both are accepted here.
/** @type {(name: string, value: number) => HTMLElement} */
const meters = (name, value) => el('input', { name, value: lengthText(value), inputMode: 'decimal', autocomplete: 'off', required: true });
const turnField = () => field(t('import.turn'), el('input', { name: 'angle', value: '0', inputMode: 'text', autocomplete: 'off', required: true }));
const numberOf = (/** @type {string} */ text) => Number(text.trim().replace(',', '.'));

// A length that was left as it was shown keeps its exact value.
/** @type {(text: string, value: number) => number} */
const typed = (text, value) => (numberOf(text) === shownLength(value) ? value : numberOf(text));

// "save" changes the shape, or adds it if it is new: until then, nothing is saved.
/** @type {(shape: Pick<Shape, 'kind' | 'name' | 'points' | 'height'>, save: (fields: { name: string, kind: string, width: number, height: number, turn: number, rise: number }) => void) => void} */
export function openShapeForm(shape, save) {
  const size = measured(shape.points);
  const kinds = KINDS.includes(shape.kind) ? KINDS : [...KINDS, shape.kind]; // the one of a newer version stays
  // Only for a zone. The keyboard of some phones for numbers has no minus sign.
  const rise = el('div', {}, field(t('drawing.fenceHeight'), el('input', { name: 'rise', value: lengthText(shape.height ?? 0), inputMode: 'text', autocomplete: 'off', required: true })),
    el('p', { className: 'help', textContent: t('drawing.riseHelp') }));
  rise.hidden = shape.kind === 'room';
  const follow = (/** @type {Event} */ { target }) => { rise.hidden = /** @type {HTMLSelectElement} */ (target).value === 'room'; };
  openForm(t('drawing.editShape'), [
    field(t('common.name'), el('input', { name: 'name', value: shape.name, placeholder: shapeName({ ...shape, name: '' }), maxLength: 80, autocomplete: 'off' })),
    field(t('drawing.kind'), el('select', { name: 'kind', onchange: follow }, ...kinds.map((kind) => el('option', { value: kind, textContent: shapeName({ ...shape, name: '', kind }), selected: kind === shape.kind })))),
    el('div', { className: 'pair' }, field(t('drawing.width'), meters('width', size.width)), field(t('drawing.height'), meters('height', size.height))),
    turnField(),
    el('p', { className: 'help', textContent: t('drawing.sizeHelp') }),
    rise,
  ], ({ name, kind, width, height, angle, rise: high }) => save({ name, kind, width: typed(width, size.width), height: typed(height, size.height), turn: numberOf(angle), rise: kind === 'room' ? 0 : typed(high, shape.height ?? 0) }));
}

// The form, the slope and the direction of a roof. Its size is the one of its sides. "sideFor" is the side to start with for each form, when none was chosen.
/** @type {(shape: Shape | null, sideFor: (form: string) => number, save: (fields: { form: string, slope: number, side?: number }) => void, first?: { form?: string, slope?: number }) => void} null for a new one, which starts like "first" */
export function openRoofForm(shape, sideFor, save, { form: first = FORMS[0], slope: usual = SLOPE } = {}) {
  const { form: shown, slope, side: now } = shape ? roofOf(shape) : { form: first, slope: usual, side: -1 };
  const known = shape?.roof?.form ?? shown;
  const steep = field(t('drawing.slope'), el('input', { name: 'slope', value: formatNumber(shown === 'flat' ? SLOPE : slope, 1), inputMode: 'decimal', autocomplete: 'off', required: true }));
  const ways = el('select', { name: 'side' });
  const way = field(t('drawing.roofSide'), ways);
  const follow = (/** @type {string} */ form) => {
    steep.hidden = form === 'flat';
    const all = form === 'shed' ? [t('drawing.roofSide.top'), t('drawing.roofSide.right'), t('drawing.roofSide.bottom'), t('drawing.roofSide.left')] : form === 'gable' ? [t('drawing.roofSide.upright'), t('drawing.roofSide.across')] : [];
    way.hidden = !all.length;
    const side = form === shown && now >= 0 ? now : sideFor(form);
    ways.replaceChildren(...all.map((textContent, i) => el('option', { value: String(i), textContent, selected: i === side % all.length })));
  };
  follow(shown);
  openForm(t('drawing.roof'), [
    field(t('drawing.roofForm'), el('select', { name: 'form', onchange: (/** @type {any} */ { target }) => follow(target.value) }, ...FORMS.map((form) => el('option', { value: form, textContent: t(`drawing.roof.${form}`), selected: form === shown })))),
    way,
    steep,
    !shape && el('p', { className: 'help', textContent: t('drawing.roofHelp') }),
  ], ({ form, slope: typedSlope, side }) => save({ form: form === shown ? known : form, slope: numberOf(typedSlope), ...(side && { side: Number(side) }) })); // the one of a newer version stays
}

// A side of a shape or of a fence. Only what was typed changes: the values shown are rounded. The first side of a fence has no angle.
/** @type {(side: number, now: { length: number, corner?: number }, help: string, save: (home: Home, changed: { length?: number, corner?: number }) => void) => void} */
function openSide(side, { length, corner }, help, save) {
  const shown = { length: meters('length', length), corner: corner === undefined ? null : el('input', { name: 'corner', value: formatNumber(corner, 1), inputMode: 'decimal', autocomplete: 'off', required: true }) };
  const before = { length: /** @type {HTMLInputElement} */ (shown.length).value, corner: shown.corner?.value };
  openForm(t('drawing.side', side + 1), [
    shown.corner ? el('div', { className: 'pair' }, field(t('drawing.sideLength'), shown.length), field(t('drawing.sideCorner'), shown.corner)) : field(t('drawing.sideLength'), shown.length),
    el('p', { className: 'help', textContent: help }),
  ], (fields) => {
    const changed = {
      ...(fields.length === before.length ? {} : { length: numberOf(fields.length) }),
      ...(fields.corner === before.corner ? {} : { corner: numberOf(fields.corner) }),
    };
    if (Object.keys(changed).length) change((home) => save(home, changed));
  });
}
/** @type {(shape: Shape, side: number) => void} */
export const openSideForm = (shape, side) => openSide(side, sideOf(shape.points, side), t('drawing.sideHelp'), (home, changed) => saveSide(home, shape.id, side, changed));
/** @type {(fence: Opening, side: number) => void} */
export const openSpanForm = (fence, side) => openSide(side, spanOf(lineOf(fence), side), t('drawing.spanHelp'), (home, changed) => saveSpan(home, fence.id, side, changed));

/** @param {Opening} opening */
export function openOpeningForm(opening) {
  const free = isFree(opening);
  const isFence = opening.kind === 'fence';
  const [isGutter, upright] = [familyOf(opening) === 'gutter', isPipe(opening)];
  const shown = styleOf(opening);
  const bulk = bulkOf(opening);
  const [high, deep] = [meters('height', bulk.height), meters('depth', bulk.depth || 0.2)].map((node) => /** @type {HTMLInputElement} */ (node));
  const depthField = field(t('drawing.fenceDepth'), deep);
  depthField.hidden = !bulk.depth || isGutter;
  // The usual sizes of the kind that is chosen, unless others were typed or saved.
  let usual = STYLES[shown];
  const typedIn = { height: opening.height !== undefined, depth: opening.depth !== undefined };
  high.addEventListener('input', () => { typedIn.height = true; });
  deep.addEventListener('input', () => { typedIn.depth = true; });
  const follow = (/** @type {Event} */ { target }) => {
    usual = STYLES[/** @type {HTMLSelectElement} */ (target).value];
    if (!typedIn.height && usual.height) high.value = lengthText(usual.height);
    if (!typedIn.depth && usual.depth) deep.value = lengthText(usual.depth);
    depthField.hidden = !usual.depth;
  };
  openForm(openingName(opening), [
    // A French door can have been drawn as a window, by hand or in a file. A gate or a fence is never one of them.
    !isGutter && field(t('drawing.kind'), el('select', { name: 'style', onchange: isFence ? follow : undefined }, ...stylesOf(free ? [opening.kind] : ['door', 'window']).map((style) => el('option', { value: style, textContent: t(`drawing.${style}`), selected: style === shown })))),
    !opening.bends && !upright && field(isFence ? t('drawing.sideLength') : t('drawing.width'), meters('width', opening.width)), // each side of one that turns has its own
    isFence && el('div', { className: 'pair' }, field(t('drawing.fenceHeight'), high), depthField),
    free && !upright && turnField(),
  ], ({ style = shown, width, angle = '0', height, depth }) => change((home) => {
    const turn = free ? numberOf(angle) : 0;
    checkTurn(turn);
    const long = opening.bends || upright ? opening.width : typed(width, opening.width);
    changeOpening(home, opening.id, { ...(!opening.bends && { width: long }), ...(isFence && long !== opening.width && lengthened(home, opening, long)), ...(isFence && { height: typed(height, bulk.height) }), ...(isFence && usual.depth && !isGutter && { depth: typed(depth, bulk.depth) }), ...(style !== shown && savedStyle(style)), ...(turn && { angle: rounded((opening.angle + turn) % 360) }) }); // the one of a newer version stays
  }));
}

// The size is the one of the whole, as it is seen: only one of them is needed, the other one follows.
/** @type {(block: Block, frame: Frame, save: (frame: Frame) => void) => void} */
export function openBlockForm(block, frame, save) {
  const { left, right } = bounds(block.shapes.flatMap(({ points }) => points));
  openForm(t('import.edit'), [
    field(t('import.width'), meters('width', right - left)),
    turnField(),
    el('p', { className: 'help', textContent: t('import.editHelp') }),
  ], ({ width, angle }) => save(resized(frame, right - left, numberOf(width), numberOf(angle))));
}

/** @type {(over: { level: string, beside: Level, lay: () => void } | null) => void} "over" when the level that is shown can be put over another one */
export function openLevels(over) {
  showDialog(
    heading(t('drawing.levels')),
    group(...levels(store.state).map((level) => row('edit', levelName(level), () => openLevel(level)))),
    button(t('drawing.addLevel'), () => openLevel(null), 'tonal wide'),
    ...(over ? [button(t('drawing.lay', levelName(over.beside)), () => { closeDialog(); over.lay(); }, 'tonal wide')] : []),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

/** @param {Level | null} level null to add one */
const openLevel = (level) => openForm(level ? t('drawing.editLevel') : t('drawing.addLevel'), [
  field(t('common.name'), el('input', { name: 'name', value: level ? levelName(level) : '', placeholder: t('drawing.levelExample'), required: true, maxLength: 40, autocomplete: 'off' })),
  !level && field(t('drawing.where'), el('select', { name: 'where' }, ...['above', 'below'].map((value) => el('option', { value, textContent: value === 'above' ? t('drawing.above') : t('drawing.below') })))),
  level && levels(store.state).length > 1 && button(t('drawing.deleteLevel'), () => ask(t('drawing.confirmDeleteLevel', levelName(level)), t('common.delete'), () => tried(() => change((home) => deleteLevel(home, level.id)))), 'danger-text'),
], ({ name, where }) => change((home) => { saveLevel(home, level?.id ?? null, { name, below: where === 'below' }); }));

// Without a place on the plan yet. A room is not on a wall.
/** @param {Part} [part] */
const unplaced = (part) => searchItems(store.state, null).filter((item) => isToPlace(store.state, item) && !(part && item.holds));

// The items that are not on the plan yet.
/** @type {(choose: (id: string) => void, start?: { spot?: Spot, part?: Part, areaId?: string, insideId?: string, shapeId?: string }) => void} "start" is for a new one: with its spot or its part, it needs no other place */
export function openUnplaced(choose, start = {}) {
  // A room of the plan was perhaps chosen in the form: it is then already there.
  const added = (/** @type {string} */ id) => { const item = searchItems(store.state, null).find((one) => one.id === id); if (item && !spotOf(store.state, item)) choose(id); };
  const left = unplaced(start.part);
  showDialog(
    heading(t('drawing.place'), left.length ? '' : t('drawing.allPlaced')),
    group(
      el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, start, start.spot || start.part ? undefined : added) }, icon('add'), rowText(t('item.add'))),
      ...left.map((item) => row(iconOf(store.state, item), item.name, () => { closeDialog(); choose(item.id); }, itemPlace(item)))),
    el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet')));
}

// At a spot that was touched: something new, or an item that is not on the plan yet if there is one.
/** @type {(shape: Shape, spot: Spot) => void} */
function addHere(shape, spot) {
  const room = roomAt(store.state, shape.id);
  const areaId = room?.areaId ?? ui.area ?? (shape.kind === 'room' ? areas(store.state).find((area) => area.icon === 'house')?.id : undefined);
  const start = { spot, areaId, ...(room ? { insideId: room.id } : shape.kind === 'room' && { shapeId: shape.id }) }; // it can also be the room itself, such as the garage
  if (unplaced().length) openUnplaced((id) => tried(() => change((home) => place(home, id, spot))), start);
  else openItemForm(null, start);
}

// What is in a room, on the plan or not. It can be declared as one that contains items. A problem can be reported at the spot that was touched.
/** @type {(shape: Shape, content: Pin[], tell: (record: Item | Problem | PartPin) => string, spot: Spot) => void} */
export function openShape(shape, content, tell, spot) {
  const room = roomAt(store.state, shape.id);
  const more = room ? itemsInside(store.state, room).filter(({ id }) => !content.some((record) => record.id === id)) : [];
  showDialog(
    heading(shapeName(shape), t('drawing.surface', formatNumber(surface(shape.points), 1))),
    ...(content.length ? [] : [el('p', { className: 'help', textContent: t('drawing.nothingHere') })]),
    group(
      ...[...content, ...more].map((record) => row(glyphOf(store.state, record), record.name, () => openPin(record), tell(record))),
      el('button', { type: 'button', className: 'row', onclick: () => addHere(shape, spot) }, icon('add'), rowText(t('room.addInside'))),
      ...(shape.kind === 'room' ? [row('wall', t('part.choose'), () => openWalls(shape), t('part.chooseDetail'))] : []),
      ...(shape.kind === 'room' && !room ? [el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { holds: true, name: shape.name, shapeId: shape.id }) }, icon('add'), rowText(t('room.declare')))] : []),
      reportRow(undefined, spot)),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

/** @param {Item | Problem | PartPin} record */
export function openPin(record) {
  if ('onPart' in record) openPart(record.onPart);
  else if ('since' in record) openProblem(record);
  else openItem(itemOf(store.state, { itemId: record.id }) ?? record); // a pin has the place where it is shown, and not only the one that was saved
}

// The walls of a room, for those who do not touch them on the plan.
/** @param {Shape} shape */
function openWalls(shape) {
  showDialog(
    heading(t('part.choose'), shapeName(shape)),
    group(...edges(shape.points).map((edge, side) => row('wall', t('part.wall', side + 1), () => openPart({ id: shape.id, side, at: 0.5 }), t('drawing.length', formatNumber(distance(...edge), 2))))),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'quiet')));
}

// Something new on a door, a window or a wall, or an item that is not on the plan yet if there is one.
/** @param {Part} part */
function addOnPart(part) {
  const { about: { areaId, itemId } } = aboutPart(part);
  const start = { part, areaId, ...(itemId && { insideId: itemId }) };
  if (unplaced(part).length) openUnplaced((id) => tried(() => change((home) => mount(home, id, part))), start);
  else openItemForm(null, start);
}

// A door, a window or a wall: the items it has, its problems, its tasks and what was done. What its items need is told here too.
/** @param {Part} part */
export function openPart(part) {
  const found = partOf(store.state, part);
  if (!found) return;
  const again = () => openPart(part);
  const items = searchItems(store.state, null).filter((item) => { const on = mountOf(store.state, item); return on && partKey(on) === partKey(part); });
  const itemHere = (/** @type {{ itemId?: string | null }} */ { itemId }) => items.find(({ id }) => id === itemId);
  // Those that a task is still to do for, by themselves or with their group.
  const concerned = (/** @type {Task} */ task) => {
    const item = itemHere(task);
    if (item || !task.itemId || !items.some((one) => groupOf(store.state, one)?.id === task.itemId)) return item ? [item] : [];
    const left = leftOf(store.state, task, localDay());
    return items.filter((one) => left.some(({ id }) => id === one.id));
  };
  const isHere = (/** @type {Located} */ record) => Boolean(record.part) && partKey(/** @type {Part} */ (record.part)) === partKey(part);
  const told = (/** @type {Located} */ record, /** @type {(Item | undefined)[]} */ about) => ({ glyph: about.length === 1 && about[0] ? iconOf(store.state, about[0]) : '', text: [about.map((item) => item?.name).filter(Boolean).join(', '), tradeName(record.kind)].filter(Boolean).join(' · ') });
  const { late, now, coming, later } = planOf(store.state, localDay());
  const tasks = [...late, ...now, ...coming, ...later].filter(({ task }) => isHere(task) || concerned(task).length);
  const problems = openProblems(store.state).filter((problem) => isHere(problem) || itemHere(problem));
  const over = past(store.state).filter(({ entry, problem }) => isHere(entry ?? problem ?? {}));
  const { about: house, located } = aboutPart(part);
  // The part itself can be looked after, as an item that has its entry of the guide.
  // The one of the windows is about all those of the home: it is not proposed for each of them.
  const guided = found.kind === 'wall' || found.style === 'window' ? '' : suggested(t(`drawing.${found.style}`));
  const looked = guided && !items.some((item) => (item.guide ?? suggested(item.name)) === guided);
  showDialog(
    heading(partName(part), found.roof ? t('drawing.surface', formatNumber(surface(found.roof.points), 1)) : t('drawing.length', formatNumber(found.length, 2))),
    el('h3', { className: 'section', textContent: t('part.items') }),
    group(
      ...items.map((item) => row(iconOf(store.state, item), item.name, () => openItem(item))),
      ...(looked ? [el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { part, areaId: house.areaId, ...(house.itemId && { insideId: house.itemId }), name: t(`drawing.${found.style}`) }) }, icon('journal'), rowText(t('part.care'), t('part.careDetail')))] : []),
      el('button', { type: 'button', className: 'row', onclick: () => addOnPart(part) }, icon('add'), rowText(t('room.addInside')))),
    ...(problems.length ? [el('h3', { className: 'section problems', textContent: t('problem.title') }), group(...problems.map((problem) => problemRow(problem, told(problem, [itemHere(problem)]), again)))] : []),
    ...taskSections(tasks, (planned) => { const here = concerned(planned.task); return taskRow(planned, told(planned.task, here), again, here.length === 1 && here[0].id !== planned.task.itemId ? here[0].id : undefined); },
      el('button', { type: 'button', className: 'row', onclick: () => openTaskForm(null, house, '', located) }, icon('add'), rowText(t('task.add'))),
      reportRow(house, undefined, located)),
    ...(over.length ? [el('h3', { className: 'section', textContent: t('item.past') }), group(...over.flatMap(({ entry, problem }) => (problem ? [solvedRow(problem)] : entry ? [entryRow(entry)] : [])))] : []),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

// Those that are too close to be shown apart.
/** @type {(content: Pin[], tell: (record: Item | Problem | PartPin) => string, choose: (record: Item | Problem | PartPin) => void) => void} */
export function openNear(content, tell, choose) {
  showDialog(
    heading(t('drawing.near', content.length)),
    group(...content.map((record) => row(glyphOf(store.state, record), record.name, () => { closeDialog(); choose(record); }, tell(record)))),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

// What can be added to the plan by hand.
/** @type {(choose: (tool: string) => void, item: () => void) => void} */
export function openAdd(choose, item) {
  const line = (/** @type {string} */ name, /** @type {string} */ glyph, /** @type {string} */ text, /** @type {string} */ detail, work = () => choose(name)) => {
    const node = row(glyph, text, () => { closeDialog(); work(); }, detail);
    node.dataset.key = `add-${name}`;
    return node;
  };
  showDialog(
    heading(t('drawing.add')),
    group(line('room', 'room', t('drawing.kind.room'), t('drawing.roomDetail')), line('zone', 'zone', t('drawing.zone'), t('drawing.zoneDetail')),
      line('door', 'door', t('drawing.door'), t('drawing.doorDetail')), line('window', 'window', t('drawing.window'), t('drawing.windowDetail')),
      line('gate', 'gate', t('drawing.gate'), t('drawing.gateDetail')),
      line('roof', 'roof', t('drawing.roof'), t('drawing.roofDetail')),
      line('fence', 'fence', t('drawing.fences'), t('drawing.fenceDetail')),
      line('gutter', 'gutter', t('drawing.gutters'), t('drawing.gutterDetail')),
      line('item', 'pin', t('drawing.item'), t('drawing.itemDetail'), item)),
    el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet')));
}

// What can be put on the plan from a file.
/** @type {(actions: { plan: () => void, picture: () => void, adjust: (() => void) | null }) => void} */
export function openImport({ plan, picture, adjust }) {
  const then = (/** @type {() => void} */ work) => () => { closeDialog(); work(); };
  showDialog(
    heading(t('import.tool')),
    group(...[row('import', t('import.plan'), then(plan), t('import.planDetail')),
      row('picture', adjust ? t('picture.replace') : t('picture.add'), then(picture), t('picture.detail')),
      adjust && row('edit', t('picture.adjust'), then(adjust))].filter((line) => line !== null)),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

// The distance between two points of a picture, which gives its size.
/** @param {(meters: number) => void} save */
export const openDistanceForm = (save) => openForm(t('picture.measure'), [
  field(t('picture.distance'), el('input', { name: 'distance', inputMode: 'decimal', autocomplete: 'off', required: true })),
], (values) => save(numberOf(values.distance)));

/** @type {(picture: Picture, save: (fields: { turn: number, opacity: number }) => void) => void} */
export const openPictureForm = ({ opacity }, save) => openForm(t('picture.adjust'), [
  turnField(),
  field(t('picture.opacity'), el('input', { type: 'range', name: 'opacity', min: 0, max: 100, step: 5, value: Math.round(opacity * 100) })),
  el('p', { className: 'help', textContent: t('picture.opacityHelp') }),
], ({ angle, opacity: chosen }) => save({ turn: numberOf(angle), opacity: Number(chosen) / 100 }));
