// The items as a list, beside the plan: by area, then by room, then by group.
import { chip, group, icon, lineEnd, row } from './components.js';
import { areaName, attempt, partName, store, ui } from './context.js';
import { localDay } from './days.js';
import { $, button, el } from './dom.js';
import { GROUND, levels, mountOf, startPlan } from './drawing.js';
import { isFiltered } from './filter.js';
import { filterBar, filtered } from './filterbar.js';
import { t } from './i18n.js';
import { openItem, openItemForm } from './itemdialogs.js';
import { plan as planOf } from './planning.js';
import { areas, arranged, contentsOf, groupOf, iconOf, openProblems, roomOf, searchItems } from './records.js';

export const hasPlan = () => levels(store.state).length > 0;

let narrowed = false; // whether a search or a filter leaves some items out: what is closed is then shown too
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

function planInvitation() {
  if (hasPlan()) return [];
  // The plan is under the drawing: leaving this one shows it.
  const start = () => { if (attempt(startPlan)) { ui.level = GROUND; ui.go('plan'); ui.go('draw'); } };
  return [button(t('drawing.start'), start, 'primary wide'), button(t('import.title'), () => { start(); $('main input[type=file]')?.click(); }, 'quiet wide')];
}

// The rooms first, then the groups, then the rest. Each of them keeps the order of the names.
/** @param {Item} item */
const rank = (item) => (item.holds ? 0 : item.gathers ? 1 : 2);
/** @param {Item} item */
const parentOf = (item) => groupOf(store.state, item) ?? roomOf(store.state, item);
/** @param {Item} item */
const isOpen = (item) => narrowed || (opened.get(item.id) ?? !item.gathers); // a search looks everywhere
/** @type {(item: Item) => boolean} */
const isHidden = (item) => { const parent = parentOf(item); return Boolean(parent && (!isOpen(parent) || isHidden(parent))); };

/** @type {(item: Item) => Item[]} all that is in a room or a group, each one once */
const within = (item) => [...new Set(contentsOf(store.state, item).flatMap((one) => [one, ...within(one)]))];

// How many late tasks and problems each item has, by its id. The task of a group is on the line of the group.
/** @returns {Map<string, { late: number, problems: number }>} */
function needs() {
  /** @type {ReturnType<typeof needs>} */
  const all = new Map();
  const add = (/** @type {string | null} */ id, /** @type {'late' | 'problems'} */ key) => { if (id) { const one = all.get(id) ?? { late: 0, problems: 0 }; one[key]++; all.set(id, one); } };
  for (const { task } of planOf(store.state, localDay()).late) add(task.itemId, 'late');
  for (const { itemId } of openProblems(store.state)) add(itemId, 'problems');
  return all;
}

// An item tells its group and its room, that a search can leave out, unless they are just above. What is closed needs what it contains needs.
/** @type {(item: Item, parent: Item | undefined, needing: ReturnType<typeof needs>) => HTMLElement} "parent" when its group or its room is just above */
function itemLine(item, parent, needing) {
  const { state } = store;
  const inside = contentsOf(state, item).length;
  const above = [parent?.id, parent && roomOf(state, parent)?.id];
  const around = [groupOf(state, item), roomOf(state, item)].map((one) => (above.includes(one?.id) ? '' : one?.name));
  const line = row(iconOf(state, item), item.name, () => openItem(item), [(item.gathers || (inside && !isOpen(item))) && t('group.count', inside), ...around, partName(mountOf(state, item) ?? undefined)].filter(Boolean).join(' · '));
  if (parent) line.classList.add('inside');
  const all = [item, ...(inside && !isOpen(item) ? within(item) : [])].flatMap(({ id }) => needing.get(id) ?? []);
  const [late, problems] = [all.reduce((sum, one) => sum + one.late, 0), all.reduce((sum, one) => sum + one.problems, 0)];
  const end = lineEnd([late ? { text: `${late} ${t('tasks.late')}`, look: 'pressing' } : null, problems ? { text: `${problems} ${t('tasks.problems', problems)}`, look: 'warning' } : null]);
  if (end) line.lastElementChild?.before(end);
  if (!inside || narrowed) return line;
  const open = isOpen(item);
  const fold = el('button', { type: 'button', className: 'fold', ariaLabel: t('list.inside', item.name), ariaExpanded: String(open), onclick: () => { opened.set(item.id, !open); ui.refresh(); } }, icon('down'));
  fold.dataset.key = `fold-${item.id}`;
  line.lastElementChild?.remove(); // two arrows would be confusing
  return el('div', { className: 'holder' }, line, fold);
}

export function renderItems() {
  const groups = button(t('group.add'), () => openItemForm(null, { gathers: true }), 'quiet wide');
  const rooms = button(t('room.add'), () => openItemForm(null, { holds: true }), 'quiet wide');
  if (!searchItems(store.state, null).length) return [el('div', { className: 'finder' }, ...viewChoice()), el('p', { className: 'empty', textContent: t('item.empty') }), groups, rooms, ...(hasPlan() ? [] : [el('p', { className: 'empty', textContent: t('drawing.empty') })]), ...planInvitation()];
  const list = el('div');
  const search = el('input', { type: 'search', className: 'search', value: ui.query, placeholder: t('item.find'), ariaLabel: t('item.search'), oninput: () => { ui.query = search.value; fill(); } });
  search.dataset.key = 'search';
  // Only the list is drawn again while typing, so that the search keeps the focus.
  const fill = () => {
    const { filter: { area: only, ...others }, active, keeps } = filtered();
    const needing = needs();
    narrowed = Boolean(ui.query.trim()) || isFiltered({ ...others, area: '' });
    const found = areas(store.state).filter(({ id }) => !only || id === only).map((area) => {
      const items = searchItems(store.state, area.id, ui.query).filter((item) => keeps.item(item) && !isHidden(item)).sort((x, y) => rank(x) - rank(y));
      return { area, rows: arranged(store.state, items).map(({ item, parent }) => itemLine(item, parent && items.includes(parent) ? parent : undefined, needing)) };
    }).filter(({ rows }) => rows.length);
    list.replaceChildren(...(found.length ? found.flatMap(({ area, rows }) => [el('h2', { className: 'section place' }, icon(area.icon), areaName(area)), group(...rows)]) : [el('p', { className: 'empty', textContent: active && !ui.query.trim() ? t('filter.none') : t('item.none') })]));
  };
  fill();
  return [el('div', { className: 'finder' }, search, ...viewChoice()), ...planInvitation(), ...filterBar(), list, groups, rooms];
}
