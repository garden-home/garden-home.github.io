// The maintenance guide: the entry of an item, and the tasks it proposes.
import { monthsAt, seasonAt } from './climate.js';
import { formatRepeat, me, store, weather } from './context.js';
import { addTo, localDay } from './days.js';
import { el } from './dom.js';
import { group, icon } from './components.js';
import { entryFor, groupFor, roomFor, SECTIONS } from './guide.js';
import { cardsOf, OTHER } from './guides.js';
import { inEveryLanguage, t } from './i18n.js';
import { addTasks, saveItem } from './model.js';
import { tasksAbout, tasksIn } from './records.js';
import { openForm } from './sheets.js';
import { compare, fold } from './text.js';
import { frostText } from './weatherdialogs.js';

/** @type {(name: string) => string} the entry a name is about, or an empty text */
export const suggested = (name) => {
  const cards = new Map(cardsOf(store.state).reverse().map((card) => [card.id, card])); // what the person added comes first
  return entryFor(name, (entry) => cardWords(/** @type {Card} */ (cards.get(entry))), [...cards.keys()]) ?? '';
};

/** @type {(name: string) => string | null} the usual room that has this name */
export const suggestedRoom = (name) => roomFor(name, (room) => t(`room.${room}.words`));

/** @type {(name: string) => string | null} the usual group that has this name */
export const suggestedGroup = (name) => groupFor(name, (entry) => t(`guide.${entry}.words`));

/** @param {string} entry */
export const cardOf = (entry) => cardsOf(store.state).find(({ id }) => id === entry);
const known = (/** @type {string} */ entry) => Boolean(cardOf(entry));
/** @param {Card} card */
export const cardName = (card) => card.name || t(`guide.${card.id}`);
/** @type {(card: Card) => string} the names it is found by */
const cardWords = (card) => (card.own ? `${card.name},${card.words}` : t(`guide.${card.id}.words`));
/** @param {Card} card */
export const cardNote = (card) => card.note ?? (card.noted ? t(`guide.${card.id}.note`) : '');
/** @param {CardTask} task */
export const cardTaskName = (task) => task.name || t(`care.${task.id}`);
/** @param {string} section */
export const sectionName = (section) => (section === OTHER ? t('care.section.other') : t(`care.section.${section}`));
/** @type {(task: CardTask) => string[]} the names it can have on an item, those of older versions included */
const taskNames = (task) => (task.name ? [task.name] : [...inEveryLanguage(`care.${task.id}`), ...inEveryLanguage(`care.${task.id}.former`)]);
// The dates of a task where the person lives. Those that the person chose stay.
/** @type {(task: CardTask, place: Place | null) => { season: Season | null, months?: Season, useless: boolean }} */
export const datesOf = (task, place) => ({ months: task.ownMonths ? task.months : monthsAt(task.months, place), ...(task.fixed ? { season: task.season, useless: false } : seasonAt({ id: task.id, ...(task.season && { season: task.season }), ...(task.frost && { frost: task.frost }) }, place)) });

/** @type {(query: string, text: string) => boolean} whether each word of a search is in a text */
export const isIn = (query, text) => { const among = fold(text); return fold(query).split(/\s+/).every((word) => among.includes(word)); };

const isNamed = (/** @type {string} */ query, /** @type {Card} */ card) => isIn(query, [cardName(card), cardWords(card).replace(/![^,]*/g, ''), sectionName(card.section)].join(' '));
/** @type {(query: string, card: Card) => string[]} the tasks for which an entry is found, when its own names are not enough */
export const tasksNamed = (query, card) => (isNamed(query, card) ? [] : card.tasks.map(cardTaskName).filter((name) => isIn(query, name)));

// The entries by section. Every word of the search is in the name of the entry, in one of its other names or in the one of its section. Or else in one of
// its tasks, if they are searched too.
/** @type {(query: string, tasks?: boolean) => { section: string, cards: Card[] }[]} */
export function cardsFor(query, tasks = false) {
  const all = cardsOf(store.state).filter((card) => isNamed(query, card) || (tasks && tasksNamed(query, card).length));
  return [...Object.keys(SECTIONS), OTHER].map((section) => ({
    section,
    cards: all.filter((card) => card.section === section)
      .sort((a, b) => compare(fold(cardName(a)), fold(cardName(b)))),
  })).filter(({ cards }) => cards.length);
}

// The choice of an entry in a list with a search and sections, which opens inside the form: what was typed there stays. "input" has the entry.
/** @type {(changed: () => void) => { node: HTMLElement, input: HTMLInputElement, show: () => void }} */
function picker(changed) {
  const input = el('input', { type: 'hidden', name: 'guide', onchange: () => { show(); changed(); } });
  const shown = el('span', { className: 'name' });
  const opener = el('button', { type: 'button', className: 'opener', onclick: () => open(Boolean(panel.hidden)) }, el('span', { className: 'text' }, el('small', { textContent: t('care.title') }), shown), icon('down'));
  const found = el('div', { className: 'found' });
  const search = el('input', { type: 'search', className: 'search', placeholder: t('care.search'), ariaLabel: t('care.search'), autocomplete: 'off', oninput: () => fill(), onkeydown: (/** @type {KeyboardEvent} */ e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // it would save the form
    const [first] = search.value.trim() ? matching() : [];
    if (first) choose(first.cards[0].id);
  } });
  const panel = el('div', { className: 'panel', hidden: true }, search, found);
  const choose = (/** @type {string} */ entry) => {
    input.value = entry;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    open(false);
    opener.focus();
  };
  const matching = () => cardsFor(search.value);
  const line = (/** @type {Card | null} */ card) => {
    const node = el('button', { type: 'button', className: 'row', onclick: () => choose(card?.id ?? '') }, icon(card?.icon ?? 'other'), el('span', { className: 'text' }, el('span', { className: 'name', textContent: card ? cardName(card) : t('care.none') })));
    node.setAttribute('aria-pressed', String((card?.id ?? '') === input.value));
    return node;
  };
  const fill = () => {
    const sections = matching();
    found.replaceChildren(
      ...(search.value.trim() ? [] : [group(line(null))]),
      ...sections.flatMap(({ section, cards }) => [el('h3', { className: 'section', textContent: sectionName(section) }), group(...cards.map(line))]),
      ...(sections.length ? [] : [el('p', { className: 'help', textContent: t('care.nothing') })]));
  };
  // The list is only made when it is seen.
  const open = (/** @type {boolean} */ wanted) => {
    panel.hidden = !wanted;
    opener.setAttribute('aria-expanded', String(wanted));
    search.value = '';
    if (wanted) fill();
    else found.replaceChildren();
  };
  const show = () => { const card = cardOf(input.value); shown.textContent = card ? cardName(card) : t('care.none'); };
  open(false);
  return { node: el('div', { className: 'picker' }, input, opener, panel), input, show };
}

// The choice of an entry, with its tasks to tick. "changed" is told of each choice, and "areaId" gives the area chosen so far, and "groupId" the group. One that a newer
// version added is not shown, and stays: "values" then says nothing about it, unless the person chose another one.
/** @type {(chosen: string, item: Item | null, areaId: () => string, changed?: (entry: string) => void, groupId?: () => string | undefined) => CareFields} */
export function careFields(chosen, item, areaId, changed = () => {}, groupId = () => item?.groupId) {
  const has = new Set(item ? tasksAbout(store.state, item.id).map(({ name }) => fold(name)) : []);
  const list = el('div', { className: 'group' });
  const note = el('p', { className: 'help' });
  const help = el('p', { className: 'help', textContent: t('care.help') });
  const { place } = weather; // the months shown are those saved, whatever arrives meanwhile
  const climate = el('p', { className: 'help' });
  /** @type {Map<string, boolean>} what the person ticked or not, by id of the task */
  const ticked = new Map();
  let touched = false;
  const { node: choice, input, show } = picker(() => { touched = true; fill(); changed(input.value); });
  const fill = () => {
    const entry = cardOf(input.value);
    note.textContent = entry ? cardNote(entry) : '';
    for (const node of [list, help]) node.hidden = !entry;
    note.hidden = !note.textContent;
    climate.hidden = !place?.frosts || !entry?.tasks.some(({ frost }) => frost);
    if (place?.frosts) climate.textContent = t('care.climate', frostText(place.frosts));
    // A task of the whole area, such as a usual one added before the guide, can be enough. So can one of the group.
    const around = new Set([...tasksIn(store.state, areaId()).filter(({ itemId }) => !itemId), ...tasksAbout(store.state, groupId() || '-')].map(({ name }) => fold(name)));
    list.replaceChildren(...(entry?.tasks ?? []).map((task) => {
      const { id, repeat } = task;
      const { season, months, useless } = datesOf(task, place);
      const name = cardTaskName(task);
      const names = [name, ...taskNames(task)].map(fold);
      const done = names.some((one) => has.has(one));
      const shared = names.some((one) => around.has(one));
      const box = el('input', { type: 'checkbox', name: `care-${id}`, checked: done || (ticked.get(id) ?? !(useless || shared)), disabled: done, onchange: () => ticked.set(id, box.checked) });
      const detail = done || shared ? t('template.known') : useless ? t('care.useless') : formatRepeat({ repeat, season, months }) || t('task.once');
      return el('label', { className: 'row' }, box, el('span', { className: 'text' }, el('span', { className: 'name', textContent: name }), el('small', { textContent: detail })));
    }));
  };
  const choose = (/** @type {string} */ entry) => { input.value = known(entry) ? entry : ''; show(); fill(); };
  choose(chosen);
  return { nodes: [choice, note, list, climate, help], entry: () => input.value, choose, fill, place, kept: () => Boolean(chosen) && !known(chosen) && !touched };
}

// A task of an entry as an item gets it.
/** @type {(card: Card, task: CardTask, place: Place | null) => PlainTask} */
export const plainTask = (card, task, place) => ({
  id: task.id, name: cardTaskName(task), ...(!task.name && { names: taskNames(task) }), notes: task.noted ? cardNote(card) : '', repeat: task.repeat, season: datesOf(task, place).season, months: datesOf(task, place).months,
  due: task.later && task.repeat ? addTo(localDay(), task.repeat.every, task.repeat.unit) : null, forId: me()?.id,
});

// Adds the tasks that were ticked to an item, in the same change as the item itself.
/** @type {(home: Home, item: Item, values: Record<string, string>, place: Place | null) => void} */
export function addCare(home, item, values, place) {
  const card = cardOf(values.guide);
  const chosen = (card?.tasks ?? []).filter(({ id }) => values[`care-${id}`]);
  if (!card || !chosen.length) return;
  addTasks(home, item.areaId, chosen.map((task) => ({ ...plainTask(card, task, place), itemId: item.id })), localDay());
}

// For an item that already exists.
/** @param {Item} item */
export function openCare(item) {
  const care = careFields(item.guide ?? (item.holds ? '' : suggested(item.name)), item, () => item.areaId);
  openForm(t('care.propose'), care.nodes, (values) => store.change((home) => {
    // Another device can have changed the rest since the page was opened.
    const { areaId, name, notes } = home.items.find(({ id }) => id === item.id) ?? item;
    const id = saveItem(home, item.id, { areaId, name, notes, guide: care.kept() ? undefined : values.guide });
    addCare(home, /** @type {Item} */ (home.items.find((one) => one.id === id)), values, care.place);
  }));
}
