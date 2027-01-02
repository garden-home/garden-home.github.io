// The filter at the top of a screen: what is chosen, taken off with one touch, and the dialog to choose it.
import { cardName, cardOf } from './caredialogs.js';
import { chip, icon } from './components.js';
import { actionName, areaName, me, shownArea, store, ui } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el } from './dom.js';
import { isFiltered, matcher, NEEDS, noFilter, stillThere } from './filter.js';
import { t } from './i18n.js';
import { peopleOf } from './people.js';
import { ACTIONS, areas, roomOf, searchItems } from './records.js';
import { field, openForm } from './sheets.js';
import { compare, fold } from './text.js';

const needName = (/** @type {string} */ need) => (ACTIONS.includes(need) ? actionName(need) : need === 'late' ? t('plan.late') : t('plan.now'));

// What the filter has, and what it keeps. What is over is neither late nor to repair: the journal leaves the needs out.
/** @type {(needs?: boolean) => { filter: Filter, active: boolean, keeps: ReturnType<typeof matcher> }} */
export function filtered(needs = true) {
  ui.filter = stillThere(store.state, ui.filter);
  const filter = { ...ui.filter, area: shownArea() ?? '', needs: needs ? ui.filter.needs : [] };
  return { filter, active: isFiltered(filter), keeps: matcher(store.state, filter, localDay()) };
}

/** @param {Partial<Filter>} change */
function choose({ area, ...fields }) {
  if (area !== undefined) ui.area = area || null;
  Object.assign(ui.filter, fields);
  ui.refresh();
}

// What can be chosen in each field, in this home.
/** @type {(needs: boolean) => { key: 'area' | 'room' | 'group' | 'guide' | 'person', title: string, options: [string, string][] }[]} */
function fieldsOf(needs) {
  const { state } = store;
  const items = searchItems(state, null);
  const all = areas(state);
  const guides = [...new Set(items.map(({ guide }) => guide))].flatMap((id) => { const card = id && cardOf(id); return card ? [/** @type {[string, string]} */ ([card.id, cardName(card)])] : []; });
  /** @type {ReturnType<typeof fieldsOf>} */
  const fields = [
    { key: 'area', title: t('item.area'), options: all.length > 1 ? all.map((area) => [area.id, areaName(area)]) : [] },
    { key: 'room', title: t('filter.room'), options: items.filter(({ holds }) => holds).map(({ id, name }) => [id, name]) },
    { key: 'group', title: t('filter.group'), options: items.filter(({ gathers }) => gathers).map((item) => [item.id, [roomOf(state, item)?.name, item.name].filter(Boolean).join(' › ')]) },
    { key: 'guide', title: t('care.title'), options: guides.sort(([, x], [, y]) => compare(fold(x), fold(y))) },
    { key: 'person', title: needs ? t('person.assigned') : t('person.doneBy'), options: peopleOf(state).map(({ id, name }) => [id, name]) },
  ];
  return fields.filter(({ options }) => options.length);
}

/** @param {boolean} needs */
function openFilter(needs) {
  const { filter, active } = filtered(needs);
  openForm(t('filter.title'), [
    ...fieldsOf(needs).map(({ key, title, options }) => field(title, el('select', { name: key }, el('option', { value: '', textContent: t('filter.any') }),
      ...options.map(([value, textContent]) => el('option', { value, textContent, selected: value === filter[key] }))))),
    needs && el('fieldset', {}, el('legend', { textContent: t('filter.needs') }), el('div', { className: 'choices' },
      ...NEEDS.map((need) => el('label', { className: 'chip' }, el('input', { type: 'checkbox', name: `need-${need}`, checked: filter.needs.includes(need) }), needName(need))))),
    active && button(t('filter.clear'), () => { closeDialog(); choose(noFilter()); }, 'quiet wide'),
  ], (values) => choose({
    ...Object.fromEntries(fieldsOf(needs).map(({ key }) => [key, values[key] ?? ''])),
    ...(needs && { needs: NEEDS.filter((need) => values[`need-${need}`]) }),
  }), () => {}, t('filter.apply'));
}

// "needs" when the screen has what is still to do. "mine" adds a shortcut to what is for the person of this device.
/** @type {(needs?: boolean, mine?: boolean, ...others: Node[]) => Node[]} "others" come after the filter */
export function filterBar(needs = true, mine = false, ...others) {
  const fields = fieldsOf(needs);
  if (!fields.length && !needs) return [];
  const { filter } = filtered(needs);
  const person = mine ? me() : null;
  const active = (/** @type {string} */ key, /** @type {string} */ text, /** @type {Partial<Filter>} */ without) => {
    const node = chip(`filter-${key}`, true, () => choose(without), text, icon('close'));
    node.ariaLabel = t('filter.remove', text);
    return node;
  };
  const bar = el('div', { className: 'choices filter', ariaLabel: t('filter.title') },
    chip('filter', false, () => openFilter(needs), icon('filter'), t('filter.title')),
    ...others,
    ...(person ? [chip('mine', filter.person === person.id, () => choose({ person: filter.person === person.id ? '' : person.id }), t('person.mine'))] : []),
    ...fields.flatMap(({ key, options }) => {
      const found = options.find(([id]) => id === filter[key]);
      return found && !(key === 'person' && found[0] === person?.id) ? [active(key, found[1], { [key]: '' })] : [];
    }),
    ...filter.needs.map((need) => active(need, needName(need), { needs: filter.needs.filter((other) => other !== need) })));
  bar.setAttribute('role', 'group');
  return [bar];
}
