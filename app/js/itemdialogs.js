// The dialogs about the items.
import { addCare, careFields, openCare, suggested, suggestedRoom } from './caredialogs.js';
import { group, icon, iconButton, row, rowText } from './components.js';
import { areaName, attempt, formatDay, itemPlace, levelName, shapeName, store, ui } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';
import { openEntry } from './journaldialogs.js';
import { freeShapes, levels, linkRoom, shapeOf, spotOf } from './drawing.js';
import { change } from './edits.js';
import { GUIDE, ROOMS } from './guide.js';
import { deleteItem, saveItem } from './model.js';
import { localDay } from './days.js';
import { photoSection } from './photodialogs.js';
import { plan } from './planning.js';
import { problemRow, reportRow, showOnPlan, solvedRow } from './problemdialogs.js';
import { areas, iconOf, ITEM_ICONS, itemsInside, openProblems, past, roomOf, roomsIn, tasksAbout } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { openTaskForm, taskRow } from './taskdialogs.js';

// A room of the plan, with its level: "Ground floor › Kitchen".
/** @param {Shape} shape */
const shapeLabel = (shape) => [levels(store.state).find(({ id }) => id === shape.levelId)].flatMap((level) => (level ? [levelName(level)] : [])).concat(shapeName(shape)).join(' › ');

/** @param {Item} item */
export function openItem(item) {
  const groups = plan(store.state, localDay(), { itemId: item.id });
  const tasks = [...groups.late, ...groups.now, ...groups.coming, ...groups.later];
  const again = () => openItem(item);
  const problems = openProblems(store.state, { itemId: item.id });
  const over = past(store.state, { itemId: item.id });
  const spot = spotOf(store.state, item);
  const shape = shapeOf(store.state, item);
  showDialog(
    heading(item.name, itemPlace(item)),
    terms([[t('room.shape'), shape ? shapeLabel(shape) : ''], [t('item.place'), item.place], [t('common.notes'), item.notes]]),
    ...(problems.length ? [el('h3', { className: 'section problems', textContent: t('problem.title') }), group(...problems.map((problem) => problemRow(problem, '', again)))] : []),
    el('h3', { className: 'section', textContent: t('item.tasks') }),
    group(
      ...tasks.map((planned) => taskRow(planned, '', again)),
      el('button', { type: 'button', className: 'row', onclick: () => openTaskForm(null, { areaId: item.areaId, itemId: item.id }) }, icon('add'), rowText(t('task.add'))),
      el('button', { type: 'button', className: 'row', onclick: () => openCare(item) }, icon('journal'), rowText(t('care.propose'))),
      reportRow({ areaId: item.areaId, itemId: item.id })),
    ...(item.holds ? [
      el('h3', { className: 'section', textContent: t('room.content') }),
      group(
        ...itemsInside(store.state, item).map((one) => row(iconOf(store.state, one), one.name, () => openItem(one), one.place)),
        el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { areaId: item.areaId, insideId: item.id }) }, icon('add'), rowText(t('room.addInside')))),
    ] : []),
    ...(over.length ? [el('h3', { className: 'section', textContent: t('item.past') }), group(...over.flatMap(({ entry, problem }) => (problem ? [solvedRow(problem)] : entry ? [row('check', entry.name, () => openEntry(entry), [formatDay(entry.date), entry.comment].filter(Boolean).join(' · '))] : [])))] : []),
    ...photoSection(item, again),
    el('div', { className: 'tools' },
      store.state.plan && iconButton('pin', spot ? t('item.onPlan') : t('item.toPlan'), () => showOnPlan(item.id, spot && { id: item.id, spot })),
      iconButton('edit', t('common.edit'), () => openItemForm(item)),
      iconButton('remove', t('common.delete'), () => confirmDelete(item), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')),
  );
}

/** @type {(name: string, checked: boolean, shown: Node | string) => HTMLElement} */
const iconChoice = (name, checked, shown) => {
  const text = name ? t(`icon.${name}`) : t('item.sameIcon');
  return el('label', { className: 'chip', title: text }, el('input', { type: 'radio', name: 'icon', value: name, checked, ariaLabel: text }), shown);
};

// "start" is what is already chosen for a new one: a room, or something in a room.
/** @type {(item: Item | null, start?: { areaId?: string, insideId?: string, holds?: boolean, name?: string, shapeId?: string }) => void} null to add one */
export function openItemForm(item, start = {}) {
  const all = areas(store.state);
  const chosen = item?.areaId ?? start.areaId ?? ui.area ?? all[0].id;
  const icons = el('div', { className: 'choices' }, iconChoice('', !item?.icon, t('item.sameIcon')), ...ITEM_ICONS.map((name) => iconChoice(name, name === item?.icon, icon(name))));
  // The icon follows the entry of the guide or the usual room, which follow the name, until the person chooses another one.
  let [ownIcon, ownEntry, ownKind] = [false, false, Boolean(start.holds || start.insideId)]; // what is added in a room stays in it, whatever its name
  icons.addEventListener('change', () => { ownIcon = true; });
  const showIcon = (/** @type {string} */ name) => {
    const input = ownIcon ? null : /** @type {HTMLInputElement | null} */ (icons.querySelector(`[value="${name}"]`));
    if (input) input.checked = true;
  };
  const area = el('select', { name: 'areaId', onchange: () => { care?.fill(); fillRooms(); } }, ...all.map((one) => el('option', { value: one.id, textContent: areaName(one), selected: one.id === chosen })));
  /** @type {CareFields | null} */
  const care = item ? null : careFields('', null, () => area.value, (entry) => { ownEntry = true; showIcon(GUIDE[entry]?.icon ?? ''); });
  const name = el('input', { name: 'name', oninput: () => follow(), value: item?.name ?? start.name ?? '', placeholder: start.holds ? t('room.example') : t('item.example'), required: true, maxLength: 80, autocomplete: 'off' });
  const holds = el('input', { type: 'checkbox', name: 'holds', checked: item ? Boolean(item.holds) : Boolean(start.holds), onchange: () => { ownKind = true; follow(); } });
  // A room is not in another one. Without any room in the area, there is nothing to choose.
  const rooms = el('select', { name: 'insideId' });
  const roomField = field(t('room.inside'), rooms);
  // The room of the plan that it is, if there is a plan.
  const own = item && shapeOf(store.state, item);
  const free = freeShapes(store.state, item?.id ?? null);
  const shapes = own && !free.includes(own) ? [own, ...free] : free; // the one it is stays, even if it became a zone or is also another item
  const linked = (item ? own?.id : start.shapeId) ?? '';
  const shapeField = field(t('room.shape'), el('select', { name: 'shapeId' }, el('option', { value: '', textContent: t('room.noShape') }),
    ...shapes.map((shape) => el('option', { value: shape.id, textContent: shapeLabel(shape), selected: shape.id === linked }))));
  const fillRooms = () => {
    const kept = rooms.value;
    const known = roomsIn(store.state, area.value).filter(({ id }) => id !== item?.id);
    rooms.replaceChildren(el('option', { value: '', textContent: t('room.none') }), ...known.map((room) => el('option', { value: room.id, textContent: room.name, selected: room.id === kept })));
    roomField.hidden = holds.checked || !known.length;
    shapeField.hidden = !holds.checked || !shapes.length;
  };
  const follow = () => {
    const room = suggestedRoom(name.value);
    if (care && !ownKind) holds.checked = Boolean(room);
    fillRooms();
    if (!care || ownEntry) return;
    const entry = holds.checked ? '' : suggested(name.value);
    care.choose(entry);
    showIcon((holds.checked && room ? ROOMS[room] : GUIDE[entry]?.icon) ?? '');
  };
  fillRooms();
  rooms.value = (item ? roomOf(store.state, item)?.id : start.insideId) ?? '';
  if (start.name) follow();
  const usual = Object.keys(ROOMS).map((room) => button(t(`room.${room}`), () => { name.value = t(`room.${room}`); follow(); }, 'chip'));
  openForm(item ? t('item.edit') : start.holds ? t('room.add') : t('item.add'), [
    start.holds ? el('div', { className: 'choices usual' }, ...usual) : null,
    field(t('common.name'), name),
    el('label', { className: 'row holds' }, holds, rowText(t('room.holds'), t('room.help'))),
    field(t('item.area'), area),
    roomField,
    shapeField,
    ...(care?.nodes ?? []),
    field(t('item.place'), el('input', { name: 'place', value: item?.place ?? '', maxLength: 80, autocomplete: 'off' })),
    field(t('common.notes'), el('textarea', { name: 'notes', value: item?.notes ?? '', rows: 3, maxLength: 2000 })),
    el('fieldset', {}, el('legend', { textContent: t('item.icon') }), icons),
  ], (values) => change((home) => { // the link with the plan can be undone there
    const { areaId, place, notes, icon: glyph, guide, insideId } = values;
    const id = saveItem(home, item?.id ?? null, { name: values.name, areaId, place, notes, icon: glyph, guide, holds: Boolean(values.holds), insideId: values.holds ? '' : insideId });
    if (values.holds && (!item || values.shapeId !== linked)) linkRoom(home, id, values.shapeId || null);
    if (care) addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values, care.place);
  }));
}

/** @param {Item} item */
const confirmDelete = (item) => ask(t('item.confirmDelete', item.name, tasksAbout(store.state, item.id).length, openProblems(store.state, { itemId: item.id }).length, itemsInside(store.state, item).length), t('common.delete'), () => attempt((home) => deleteItem(home, item.id)));
