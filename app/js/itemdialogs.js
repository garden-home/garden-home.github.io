// The dialogs about the items.
import { addCare, cardOf, careFields, openCare, suggested, suggestedGroup, suggestedRoom } from './caredialogs.js';
import { group, icon, iconButton, row, rowText } from './components.js';
import { areaName, attempt, formatRepeat, levelName, partName, shapeName, store, ui } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';
import { entryRow } from './journaldialogs.js';
import { freeShapes, isToPlace, levels, linkRoom, mount, mountOf, partOf, place, shapeOf, spotOf } from './drawing.js';
import { change } from './edits.js';
import { FITTINGS, GROUPS, groupWith, partsOfGroup, ROOMS } from './guide.js';
import { deleteItem, groupNamed, joinTasks, saveItem, saveMembers, sharedTasks } from './model.js';
import { localDay } from './days.js';
import { photoSection } from './photodialogs.js';
import { leftOf, plan } from './planning.js';
import { openProblemForm, problemRow, showOnPlan, solvedRow } from './problemdialogs.js';
import { areaOf, areas, contentsOf, groupOf, groupsIn, iconOf, ITEM_ICONS, itemsInside, membersOf, openProblems, past, roomOf, roomsIn, searchItems, tasksAbout } from './records.js';
import { ask, field, openForm, terms } from './sheets.js';
import { openTaskForm, taskRow, taskSections } from './taskdialogs.js';
import { fold } from './text.js';

const NEW = 'new'; // in the list of the groups, and never an id

// A room of the plan, with its level: "Ground floor › Kitchen".
/** @param {Shape} shape */
const shapeLabel = (shape) => [levels(store.state).find(({ id }) => id === shape.levelId)].flatMap((level) => (level ? [levelName(level)] : [])).concat(shapeName(shape)).join(' › ');

const LATEST = 3; // what was done, shown at first

// The name of an item with its icon, and what it is in: its group and its room can be opened from there.
/** @param {Item} item */
function itemHeading(item) {
  const around = [groupOf(store.state, item), roomOf(store.state, item)].flatMap((one) => (one ? [el('button', { type: 'button', className: 'link', textContent: one.name, onclick: () => openItem(one) })] : []));
  return el('hgroup', { className: 'titled' }, icon(iconOf(store.state, item)), el('h2', { textContent: item.name }),
    el('p', {}, ...around.flatMap((node) => [node, ' · ']), areaName(areaOf(store.state, item))));
}

/** @param {Item} item */
export function openItem(item) {
  const groups = plan(store.state, localDay(), { itemId: item.id });
  const tasks = [...groups.late, ...groups.now, ...groups.coming, ...groups.later];
  const again = () => openItem(item);
  // Those of its group that are still to do for it.
  const around = groupOf(store.state, item);
  const common = around ? plan(store.state, localDay(), { itemId: around.id }) : null;
  const shared = common ? [...common.late, ...common.now, ...common.coming, ...common.later].filter(({ task }) => leftOf(store.state, task, localDay()).some(({ id }) => id === item.id)) : [];
  const problems = openProblems(store.state, { itemId: item.id });
  const over = past(store.state, { itemId: item.id });
  const spot = spotOf(store.state, item);
  const shape = shapeOf(store.state, item);
  const mounted = mountOf(store.state, item);
  const about = { areaId: item.areaId, itemId: item.id };
  const camera = iconButton('camera', t('photo.add'), () => {});
  const pictures = photoSection(item, again, camera);
  const done = over.flatMap(({ entry, problem }) => (problem ? [solvedRow(problem)] : entry ? [entryRow(entry)] : []));
  const rest = done.slice(LATEST);
  /** @type {HTMLElement} */
  const all = el('button', { type: 'button', className: 'row', onclick: () => { all.replaceWith(...rest); rest[0].focus(); } }, icon('down'), rowText(t('item.allPast', done.length)));
  showDialog(
    itemHeading(item),
    el('div', { className: 'tools top' },
      iconButton('add', t('task.add'), () => openTaskForm(null, about)),
      iconButton('problem', t('problem.add'), () => openProblemForm(null, about)),
      camera,
      store.state.plan && (spot || isToPlace(store.state, item)) && iconButton('pin', spot ? t('item.onPlan') : t('item.toPlan'), () => showOnPlan(item.id, spot && { id: item.id, spot }))),
    terms([[t('room.shape'), shape ? shapeLabel(shape) : ''], [t('common.notes'), item.notes]]),
    ...(mounted ? [group(row(partOf(store.state, mounted)?.kind ?? 'wall', partName(mounted), () => ui.showPart(mounted), t('part.title')))] : []),
    ...(problems.length ? [el('h3', { className: 'section problems', textContent: t('problem.title') }), group(...problems.map((problem) => problemRow(problem, {}, again)))] : []),
    ...taskSections([...tasks, ...shared], (planned) => (shared.includes(planned) ? taskRow(planned, { text: around?.name }, again, item.id) : taskRow(planned, {}, again)),
      el('button', { type: 'button', className: 'row', onclick: () => openCare(item) }, icon('journal'), rowText(t('care.propose')))),
    ...(item.holds ? [
      el('h3', { className: 'section', textContent: t('room.content') }),
      group(
        ...itemsInside(store.state, item).map((one) => row(iconOf(store.state, one), one.name, () => openItem(one))),
        el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { areaId: item.areaId, insideId: item.id }) }, icon('add'), rowText(t('room.addInside')))),
    ] : []),
    ...(item.gathers ? [
      el('h3', { className: 'section', textContent: t('group.content') }),
      group(
        ...membersOf(store.state, item).map((one) => row(iconOf(store.state, one), one.name, () => openItem(one))),
        el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { areaId: item.areaId, groupId: item.id }) }, icon('add'), rowText(t('room.addInside'))),
        ...(sharedTasks(store.state, item.id).length ? [el('button', { type: 'button', className: 'row', onclick: () => openJoin(item.id, again) }, icon('link'), rowText(t('group.join')))] : [])),
    ] : []),
    ...pictures,
    ...(done.length ? [el('h3', { className: 'section', textContent: t('item.past') }), group(...done.slice(0, LATEST), ...(rest.length ? [all] : []))] : []),
    button(t('common.delete'), () => confirmDelete(item), 'danger-text wide'),
    el('div', { className: 'actions stay' }, button(t('common.edit'), () => openItemForm(item), 'tonal'), button(t('common.close'), closeDialog, 'primary')),
  );
}

/** @type {(name: string, checked: boolean, shown: Node | string) => HTMLElement} */
export const iconChoice = (name, checked, shown) => {
  const text = name ? t(`icon.${name}`) : t('item.sameIcon');
  return el('label', { className: 'chip', title: text }, el('input', { type: 'radio', name: 'icon', value: name, checked, ariaLabel: text }), shown);
};

// The tasks that several items of a group have. Nothing is changed without asking.
/** @type {(groupId: string, after?: () => void, fresh?: string[]) => void} */
function openJoin(groupId, after = () => {}, fresh = []) {
  const shared = sharedTasks(store.state, groupId);
  if (!shared.length) return;
  openForm(t('group.join'), [
    el('p', { className: 'help', textContent: t('group.joinHelp') }),
    group(...shared.map(({ task, count }, i) => el('label', { className: 'row' }, el('input', { type: 'checkbox', name: `task-${i}`, checked: true }), rowText(task.name, [formatRepeat(task), t('group.count', count)].filter(Boolean).join(' · '))))),
  ], (values) => store.change((home) => joinTasks(home, groupId, shared.filter((_, i) => values[`task-${i}`]).map(({ key }) => key), localDay(), fresh)), after);
}

// "start" is what is already chosen for a new one: an entry of the guide, a room, a group, or something in one of them, and its place on the plan. "added" is told its id.
/** @type {(item: Item | null, start?: { areaId?: string, insideId?: string, groupId?: string, holds?: boolean, gathers?: boolean, name?: string, guide?: string, shapeId?: string, spot?: Spot, part?: Part }, added?: (id: string) => void) => void} null to add one */
export function openItemForm(item, start = {}, added = undefined) {
  const all = areas(store.state);
  const [gathersBefore, holdsBefore] = [Boolean(item?.gathers), Boolean(item?.holds)];
  const gathers = Boolean(item ? item.gathers : start.gathers);
  const chosen = item?.areaId ?? start.areaId ?? ui.area ?? all[0].id;
  const icons = el('div', { className: 'choices' }, iconChoice('', !item?.icon, t('item.sameIcon')), ...ITEM_ICONS.map((name) => iconChoice(name, name === item?.icon, icon(name))));
  // The icon follows the entry of the guide or the usual room, which follow the name, until the person chooses another one.
  let ownGroup = Boolean(start.holds || start.part || start.groupId || gathers); // whether it is a group was chosen
  let [ownIcon, ownEntry, ownKind] = [false, Boolean(start.guide), Boolean(start.guide || start.holds || start.insideId || start.part || start.groupId || gathers)]; // what is added in a room or a group stays in it, whatever its name
  // Folded: the chosen one is enough most of the time.
  const shownIcon = el('span', { className: 'name' });
  const tellIcon = () => {
    const chosenIcon = /** @type {HTMLInputElement | null} */ (icons.querySelector(':checked'))?.value ?? '';
    shownIcon.replaceChildren(...(chosenIcon ? [icon(chosenIcon)] : []), chosenIcon ? t(`icon.${chosenIcon}`) : t('item.sameIcon'));
  };
  icons.addEventListener('change', () => { ownIcon = true; tellIcon(); });
  tellIcon();
  const showIcon = (/** @type {string} */ name) => {
    const input = ownIcon ? null : /** @type {HTMLInputElement | null} */ (icons.querySelector(`[value="${name}"]`));
    if (input) input.checked = true;
    tellIcon();
  };
  const area = el('select', { name: 'areaId', onchange: () => { fillRooms(); care?.fill(); fillMembers(); } }, ...all.map((one) => el('option', { value: one.id, textContent: areaName(one), selected: one.id === chosen })));
  const groups = el('select', { name: 'groupId', onchange: () => { if (groups.value) ownGroup = true; care?.fill(); nameGroup(true); } }); // what is put in a group is not one, whatever its name
  // A new group only needs a name. The usual one of what is added is proposed, such as the pool filtration for its pump.
  const groupName = el('input', { name: 'groupName', placeholder: t('group.example'), maxLength: 80, autocomplete: 'off' });
  const groupNameField = field(t('group.name'), groupName);
  const nameGroup = (chosenNow = false) => {
    const isNew = groups.value === NEW && !groupField.hidden;
    groupNameField.hidden = !isNew;
    groupName.required = isNew;
    if (!isNew || !chosenNow) return;
    const usualGroup = groupWith(item?.guide ?? (care?.entry() || suggested(name.value)));
    if (!groupName.value && usualGroup) groupName.value = t(`guide.${usualGroup}`);
    groupName.focus();
  };
  const groupField = field(t('group.inside'), groups);
  /** @type {CareFields | null} */
  const care = item ? null : careFields('', null, () => area.value, (entry) => { ownEntry = true; showIcon(cardOf(entry)?.icon ?? ''); fillMembers(); }, () => (groupField.hidden ? '' : groups.value));
  const name = el('input', { name: 'name', oninput: () => follow(), value: item?.name ?? start.name ?? '', placeholder: gathers ? t('group.example') : start.holds ? t('room.example') : t('item.example'), required: true, maxLength: 80, autocomplete: 'off' });
  const holds = el('input', { type: 'checkbox', name: 'holds', checked: item ? Boolean(item.holds) : Boolean(start.holds), onchange: () => { ownKind = true; if (holds.checked) { ownGroup = true; isGroup.checked = false; } follow(); care?.fill(); } });
  // An item that contains others without being a room, such as the automatic watering. It is never both.
  const isGroup = el('input', { type: 'checkbox', name: 'gathers', checked: gathers, onchange: () => { ownGroup = true; if (isGroup.checked) { ownKind = true; holds.checked = false; } follow(); care?.fill(); } });
  const groupRow = el('label', { className: 'chip' }, isGroup, icon('items'), t('group.gathers'));
  const holdsRow = el('label', { className: 'chip' }, holds, icon('room'), t('room.holds'));
  const kindHelp = el('p', { className: 'help' });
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
  // What the group contains: the items like it are ticked, until the person ticks or not. One that is in another group stays there.
  /** @type {Map<string, boolean>} */
  const ticked = new Map(item ? membersOf(store.state, item).map(({ id }) => [id, true]) : []);
  // As it was when the form opened: the group can be moved, and the data changed by another device, before it is saved.
  const [former, formerGroup] = [item ? membersOf(store.state, item) : [], item ? groupOf(store.state, item)?.id : undefined];
  /** @type {string[]} */
  let shown = [];
  const members = el('div', { className: 'group members' });
  const nobody = el('p', { className: 'help', textContent: t('group.nobody') });
  const membersPart = el('div', {}, el('h3', { className: 'section', textContent: t('group.members') }), members, nobody);
  // An item that has the same entry as the group, or the one of its usual parts.
  const isLike = (/** @type {string} */ entry, /** @type {string} */ other) => Boolean(entry && other) && [entry, ...partsOfGroup(entry)].includes(other);
  const fillMembers = () => {
    membersPart.hidden = nobody.hidden = !isGroup.checked;
    if (!isGroup.checked) return;
    const entry = care ? care.entry() : gathers ? '' : item?.guide ?? suggested(name.value);
    const found = [...former, ...searchItems(store.state, area.value).filter((one) => one.id !== item?.id && !one.holds && !one.gathers && !groupOf(store.state, one))];
    shown = found.map(({ id }) => id);
    members.replaceChildren(...found.map((one) => {
      const box = el('input', { type: 'checkbox', name: `member-${one.id}`, checked: ticked.get(one.id) ?? isLike(entry, one.guide ?? suggested(one.name)), onchange: () => ticked.set(one.id, box.checked) });
      return el('label', { className: 'row' }, box, icon(iconOf(store.state, one)), rowText(one.name));
    }));
    members.hidden = !found.length;
    nobody.hidden = Boolean(found.length);
  };
  const fillRooms = () => {
    const kept = rooms.value;
    const gathering = groupsIn(store.state, area.value).filter(({ id }) => id !== item?.id);
    groups.replaceChildren(el('option', { value: '', textContent: t('room.none') }), ...gathering.map((one) => el('option', { value: one.id, textContent: one.name, selected: one.id === groups.value })), el('option', { value: NEW, textContent: t('group.new'), selected: groups.value === NEW }));
    groupField.hidden = isGroup.checked || holds.checked;
    kindHelp.textContent = holds.checked ? t('room.help') : isGroup.checked ? t('group.help') : '';
    kindHelp.hidden = !kindHelp.textContent;
    // Both stay: ticking one unticks the other.
    holdsRow.hidden = Boolean(start.part || start.gathers);
    groupRow.hidden = Boolean(start.part || start.groupId || start.holds || start.gathers);
    nameGroup();
    const known = roomsIn(store.state, area.value).filter(({ id }) => id !== item?.id);
    rooms.replaceChildren(el('option', { value: '', textContent: t('room.none') }), ...known.map((room) => el('option', { value: room.id, textContent: room.name, selected: room.id === kept })));
    roomField.hidden = holds.checked || !known.length;
    shapeField.hidden = !holds.checked || !shapes.length;
  };
  const follow = () => {
    const room = isGroup.checked && ownGroup ? null : suggestedRoom(name.value);
    if (care && !ownKind) holds.checked = Boolean(room);
    if (care && !ownGroup) isGroup.checked = !holds.checked && Boolean(suggestedGroup(name.value));
    fillRooms();
    fillMembers();
    if (!care || ownEntry) return;
    const entry = holds.checked ? '' : suggested(name.value);
    care.choose(entry);
    showIcon((holds.checked && room ? ROOMS[room] : cardOf(entry)?.icon) ?? '');
    fillMembers();
  };
  fillRooms();
  groups.value = (item ? groupOf(store.state, item)?.id : start.groupId) ?? '';
  fillMembers();
  rooms.value = (item ? roomOf(store.state, item)?.id : start.insideId) ?? '';
  if (care && start.guide) {
    care.choose(start.guide);
    showIcon(cardOf(start.guide)?.icon ?? '');
  }
  if (start.name) follow();
  const usual = Object.keys(ROOMS).map((room) => button(t(`room.${room}`), () => { name.value = t(`room.${room}`); follow(); }, 'chip'));
  // The usual groups, or the usual parts of the group in which something is added: several sprinklers are told apart by a number.
  const around = item ? undefined : searchItems(store.state, null).find(({ id }) => id === start.groupId);
  const taken = around ? membersOf(store.state, around).map((one) => fold(one.name)) : [];
  const numbered = (/** @type {string} */ text) => { let [n, next] = [1, text]; while (taken.includes(fold(next))) next = `${text} ${n += 1}`; return next; };
  const parts = (gathers && !item ? Object.keys(GROUPS) : around ? partsOfGroup(around.guide ?? suggested(around.name)) : [])
    .map((entry) => button(t(`guide.${entry}`), () => { name.value = gathers ? t(`guide.${entry}`) : numbered(t(`guide.${entry}`)); follow(); }, 'chip'));
  // The wall, the door or the window it is on: it can only be taken off here.
  const part = item ? mountOf(store.state, item) : start.part;
  const partField = part ? field(t('part.title'), el('select', { name: 'part' }, el('option', { value: 'kept', textContent: partName(part) }), el('option', { value: '', textContent: t('part.none') }))) : null;
  const fittings = Object.entries((!item && part && FITTINGS[partOf(store.state, part)?.kind ?? '']) || {}).map(([fitting, glyph]) => button(t(`fitting.${fitting}`), () => {
    name.value = t(`fitting.${fitting}`);
    follow();
    if (!care?.entry() && glyph) showIcon(glyph);
  }, 'chip'));
  let [saved, itemId] = ['', ''];
  /** @type {string[]} */
  let fresh = [];
  openForm(gathers ? (item ? t('group.edit') : t('group.add')) : item ? t('item.edit') : start.holds ? t('room.add') : t('item.add'), [
    start.holds ? el('div', { className: 'choices usual' }, ...usual) : null,
    parts.length ? el('div', { className: 'choices usual' }, ...parts) : null,
    fittings.length ? el('div', { className: 'choices usual' }, ...fittings) : null,
    field(t('common.name'), name),
    el('div', { className: 'choices kind' }, holdsRow, groupRow),
    kindHelp,
    field(t('item.area'), area),
    membersPart,
    roomField,
    groupField,
    groupNameField,
    shapeField,
    partField,
    ...(care?.nodes ?? []),
    field(t('common.notes'), el('textarea', { name: 'notes', value: item?.notes ?? '', rows: 3, maxLength: 2000 })),
    el('details', { className: 'folded' }, el('summary', {}, el('span', { className: 'text' }, el('small', { textContent: t('item.icon') }), shownIcon), icon('down')), icons),
  ], (values) => change((home) => { // the link with the plan can be undone there
    const { areaId, notes, icon: glyph, guide, insideId } = values;
    const nowGathers = Boolean(values.gathers) && !values.holds;
    const groupId = values.holds || nowGathers ? '' : values.groupId === NEW ? groupNamed(home, areaId, values.groupName, item?.id) : values.groupId;
    // What was neither before nor now is not told: another device can have made it a room or a group since the form was opened.
    const told = (/** @type {boolean} */ now, /** @type {boolean} */ before) => (item && !now && !before ? undefined : now);
    const id = saveItem(home, item?.id ?? null, { name: values.name, areaId, notes, icon: glyph, guide, holds: told(Boolean(values.holds), holdsBefore), insideId: values.holds ? '' : insideId, gathers: told(nowGathers, gathersBefore), groupId });
    // The identical tasks are only looked for when something is added to a group: a refusal is not asked again at each change.
    if (nowGathers) {
      // Another device can have deleted or moved one of them meanwhile.
      const still = searchItems(home, areaId).filter((one) => !one.holds && !one.gathers && shown.includes(one.id) && values[`member-${one.id}`]).map((one) => one.id);
      saveMembers(home, id, still, shown);
      saved = still.some((one) => !former.some((other) => other.id === one)) ? id : '';
    } else saved = !values.holds && groupId !== formerGroup ? groupId : '';
    if (values.holds && (!item || values.shapeId !== linked)) linkRoom(home, id, values.shapeId || null);
    if (start.spot) place(home, id, start.spot);
    if (part && (values.holds || !values.part)) { if (item) mount(home, id, null); } else if (part && !item) mount(home, id, part, false);
    itemId = id;
    if (care) addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values, care.place);
    fresh = nowGathers && !item ? tasksAbout(home, id).map((task) => task.id) : [];
  }), () => {
    if (!item) added?.(itemId);
    if (saved) openJoin(saved, undefined, fresh);
    // A new group is empty at first: its page proposes what it is usually made of.
    const made = searchItems(store.state, null).find(({ id }) => id === itemId);
    if (made?.gathers && !gathersBefore && !added && !start.spot && !membersOf(store.state, made).length) openItem(made);
  });
}

/** @param {Item} item */
const confirmDelete = (item) => ask(t('item.confirmDelete', item.name, tasksAbout(store.state, item.id).length, openProblems(store.state, { itemId: item.id }).length, contentsOf(store.state, item).length), t('common.delete'), () => attempt((home) => deleteItem(home, item.id)));
