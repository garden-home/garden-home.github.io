// The dialogs about the plan: its rooms, its doors, its levels and the items to put on it.
import { group, icon, row, rowText } from './components.js';
import { areaName, formatNumber, levelName, shapeName, store, tried } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { changeOpening, deleteLevel, KINDS, levels, saveLevel, saveShape, spotOf } from './drawing.js';
import { change } from './edits.js';
import { bounds, rounded, surface } from './geometry.js';
import { t } from './i18n.js';
import { openItem, openItemForm } from './itemdialogs.js';
import { areaOf, searchItems } from './records.js';
import { ask, field, heading, openForm } from './sheets.js';

/** @type {(name: string, value: number, max: number) => HTMLElement} */
const meters = (name, value, max) => el('input', { type: 'number', name, value: String(rounded(value)), min: '0.1', max: String(max), step: 'any', inputMode: 'decimal', required: true });

/** @param {Shape} shape */
export function openShapeForm(shape) {
  const { left, top, right, bottom } = bounds(shape.points);
  const kinds = KINDS.includes(shape.kind) ? KINDS : [...KINDS, shape.kind]; // the one of a newer version stays
  openForm(t('drawing.editShape'), [
    field(t('common.name'), el('input', { name: 'name', value: shape.name, placeholder: shapeName({ ...shape, name: '' }), maxLength: 80, autocomplete: 'off' })),
    field(t('drawing.kind'), el('select', { name: 'kind' }, ...kinds.map((kind) => el('option', { value: kind, textContent: shapeName({ ...shape, name: '', kind }), selected: kind === shape.kind })))),
    el('div', { className: 'pair' }, field(t('drawing.width'), meters('width', right - left, 1000)), field(t('drawing.height'), meters('height', bottom - top, 1000))),
  ], ({ name, kind, width, height }) => change((home) => saveShape(home, shape.id, { name, kind, width: Number(width), height: Number(height) })));
}

/** @param {Opening} opening */
export const openOpeningForm = (opening) => openForm(t(opening.kind === 'window' ? 'drawing.window' : 'drawing.door'), [
  field(t('drawing.width'), meters('width', opening.width, 20)),
], ({ width }) => change((home) => changeOpening(home, opening.id, { width: Number(width) })));

export function openLevels() {
  showDialog(
    heading(t('drawing.levels')),
    group(...levels(store.state).map((level) => row('edit', levelName(level), () => openLevel(level)))),
    button(t('drawing.addLevel'), () => openLevel(null), 'tonal wide'),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

/** @param {Level | null} level null to add one */
const openLevel = (level) => openForm(level ? t('drawing.editLevel') : t('drawing.addLevel'), [
  field(t('common.name'), el('input', { name: 'name', value: level ? levelName(level) : '', placeholder: t('drawing.levelExample'), required: true, maxLength: 40, autocomplete: 'off' })),
  !level && field(t('drawing.where'), el('select', { name: 'where' }, ...['above', 'below'].map((value) => el('option', { value, textContent: value === 'above' ? t('drawing.above') : t('drawing.below') })))),
  level && levels(store.state).length > 1 && button(t('drawing.deleteLevel'), () => ask(t('drawing.confirmDeleteLevel', levelName(level)), t('common.delete'), () => tried(() => change((home) => deleteLevel(home, level.id)))), 'danger-text'),
], ({ name, where }) => change((home) => { saveLevel(home, level?.id ?? null, { name, below: where === 'below' }); }));

// The items that are not on the plan yet.
/** @param {(item: Item) => void} choose */
export function openUnplaced(choose) {
  const left = searchItems(store.state, null).filter((item) => !spotOf(store.state, item));
  showDialog(
    heading(t('drawing.place'), left.length ? '' : t('drawing.allPlaced')),
    group(
      ...left.map((item) => row(areaOf(store.state, item).icon, item.name, () => { closeDialog(); choose(item); }, areaName(areaOf(store.state, item)))),
      el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null) }, icon('add'), rowText(t('item.add')))),
    el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet')));
}

// What is in a room.
/** @type {(shape: Shape, items: Item[], states: Map<string, string>) => void} */
export function openShape(shape, items, states) {
  const state = (/** @type {Item} */ { id }) => (states.has(id) ? t(states.get(id) === 'late' ? 'plan.late' : 'plan.now') : '');
  showDialog(
    heading(shapeName(shape), t('drawing.surface', formatNumber(surface(shape.points), 1))),
    items.length ? group(...items.map((item) => row(areaOf(store.state, item).icon, item.name, () => openItem(item), state(item)))) : el('p', { className: 'help', textContent: t('drawing.nothingHere') }),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}
