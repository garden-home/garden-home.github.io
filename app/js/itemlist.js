// The items as a list, beside the plan: put together by area, room or group, as the person chooses.
import { chip, chipsNamed, group, icon, row } from './components.js';
import { areaName, attempt, shownArea, store, ui } from './context.js';
import { $, button, el } from './dom.js';
import { GROUND, levels, startPlan } from './drawing.js';
import { t } from './i18n.js';
import { openItem, openItemForm } from './itemdialogs.js';
import { areaOf, areas, arranged, contentsOf, groupOf, iconOf, roomOf, searchItems } from './records.js';

export const hasPlan = () => levels(store.state).length > 0;

const by = { area: true, room: true, group: true };
/** @type {Map<string, boolean>} The rooms and the groups that were opened or closed. */
const opened = new Map();

// The same tab shows the items as a list, or on the plan, seen from above or as a model.
export function viewChoice() {
  if (!hasPlan()) return [];
  /** @type {(key: string, pressed: boolean, text: string, label: string, show: () => void) => HTMLElement} */
  const choice = (key, pressed, text, label, show) => {
    const node = chip(`view-${key}`, pressed, show, text);
    node.ariaLabel = label;
    return node;
  };
  const list = ui.view === 'items';
  const plan = (/** @type {boolean} */ model) => () => { ui.model = model; ui.go('plan'); };
  const node = el('div', { className: 'views', ariaLabel: t('agenda.view') },
    choice('items', list, t('drawing.list'), t('drawing.list'), () => ui.go('items')),
    choice('flat', !list && !ui.model, '2D', t('drawing.flat'), plan(false)),
    choice('model', !list && ui.model, '3D', t('drawing.model'), plan(true)));
  node.setAttribute('role', 'group');
  return [node];
}

// The choice of an area. Useless with a single one.
export function areaChips() {
  const all = areas(store.state);
  const shown = shownArea();
  if (all.length === 1) return [];
  const choice = (/** @type {string | null} */ id, /** @type {string} */ text) => chip(`area-${id}`, id === shown, () => { ui.area = id; ui.refresh(); }, text);
  const chips = chipsNamed(t('area.filter'), choice(null, t('area.all')), ...all.map((area) => choice(area.id, areaName(area))));
  chips.className = 'choices filter';
  return [chips];
}

function planInvitation() {
  if (hasPlan()) return [];
  // The plan is under the drawing: leaving this one shows it.
  const start = () => { if (attempt(startPlan)) { ui.level = GROUND; ui.go('plan'); ui.go('draw'); } };
  return [button(t('drawing.start'), start, 'primary wide'), button(t('import.title'), () => { start(); $('main input[type=file]')?.click(); }, 'quiet wide')];
}

// Only what the home has can be chosen.
function groupingChips() {
  const { state } = store;
  const all = searchItems(state, shownArea());
  const kinds = /** @type {['area' | 'room' | 'group', string, boolean][]} */ ([
    ['area', t('list.area'), !shownArea() && areas(state).length > 1],
    ['room', t('list.room'), all.some((item) => item.holds)],
    ['group', t('list.group'), all.some((item) => item.gathers)],
  ]).filter(([, , useful]) => useful);
  if (!kinds.length) return [];
  const chips = chipsNamed(t('list.by'), ...kinds.map(([kind, text]) => chip(`by-${kind}`, by[kind], () => { by[kind] = !by[kind]; ui.refresh(); }, text)));
  chips.className = 'choices filter grouping';
  chips.prepend(el('span', { textContent: t('list.put'), ariaHidden: 'true' }));
  return [chips];
}

/** @param {Item} item */
const parentOf = (item) => (by.group && groupOf(store.state, item)) || (by.room && roomOf(store.state, item)) || undefined;
/** @param {Item} item */
const isOpen = (item) => Boolean(ui.query.trim()) || (opened.get(item.id) ?? !item.gathers); // a search looks everywhere
/** @type {(item: Item) => boolean} */
const isHidden = (item) => { const parent = parentOf(item); return Boolean(parent && (!isOpen(parent) || isHidden(parent))); };

// An item always tells its group and its room, that a search can leave out. It only tells its area when it is not under it.
/** @type {(item: Item, under?: boolean) => HTMLElement} "under" when its group or its room is just above */
function itemLine(item, under) {
  const { state } = store;
  const holds = (item.gathers && by.group) || (item.holds && by.room);
  const inside = contentsOf(state, item).length;
  const around = [groupOf(state, item), roomOf(state, item)].map((one) => one?.name);
  const area = !by.area && !shownArea() && areas(state).length > 1 && areaOf(state, item);
  const line = row(iconOf(state, item), item.name, () => openItem(item), [(item.gathers || (inside && !(holds && isOpen(item)))) && t('group.count', inside), ...around, item.place, area && areaName(area)].filter(Boolean).join(' · '));
  if (under) line.classList.add('inside');
  if (!holds || !inside || ui.query.trim()) return line;
  const open = isOpen(item);
  const fold = el('button', { type: 'button', className: 'fold', ariaLabel: t('list.inside', item.name), ariaExpanded: String(open), onclick: () => { opened.set(item.id, !open); ui.refresh(); } }, icon('down'));
  fold.dataset.key = `fold-${item.id}`;
  line.lastElementChild?.remove(); // two arrows would be confusing
  return el('div', { className: 'holder' }, line, fold);
}

export function renderItems() {
  const shown = shownArea();
  const rooms = button(t('room.add'), () => openItemForm(null, { holds: true }), 'quiet wide');
  if (!searchItems(store.state, null).length) return [el('div', { className: 'finder' }, ...viewChoice()), el('p', { className: 'empty', textContent: t('item.empty') }), rooms, ...(hasPlan() ? [] : [el('p', { className: 'empty', textContent: t('drawing.empty') })]), ...planInvitation()];
  const list = el('div');
  const search = el('input', { type: 'search', className: 'search', value: ui.query, placeholder: t('item.find'), ariaLabel: t('item.search'), oninput: () => { ui.query = search.value; fill(); } });
  search.dataset.key = 'search';
  // Only the list is drawn again while typing, so that the search keeps the focus.
  const fill = () => {
    const lines = (/** @type {string | null} */ areaId) => {
      const items = searchItems(store.state, areaId, ui.query).filter((item) => !isHidden(item));
      return arranged(store.state, items, parentOf).map(({ item, parent }) => itemLine(item, parent && items.includes(parent)));
    };
    const parts = by.area || shown ? areas(store.state).filter(({ id }) => !shown || id === shown).map((area) => ({ title: [el('h2', { className: 'section', textContent: areaName(area) })], rows: lines(area.id) })) : [{ title: [], rows: lines(null) }];
    const found = parts.filter(({ rows }) => rows.length);
    list.replaceChildren(...(found.length ? found.flatMap(({ title, rows }) => [...title, group(...rows)]) : [el('p', { className: 'empty', textContent: t('item.none') })]));
  };
  fill();
  return [el('div', { className: 'finder' }, search, ...viewChoice()), ...planInvitation(), ...areaChips(), ...groupingChips(), list, button(t('group.add'), () => openItemForm(null, { gathers: true }), 'quiet wide'), rooms];
}
