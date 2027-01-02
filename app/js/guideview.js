// The entries of the maintenance guide: the list, the page of each one, and its form.
import { cardName, cardNote, cardOf, cardsFor, cardTaskName, datesOf, isIn, plainTask, sectionName, tasksNamed } from './caredialogs.js';
import { group, icon, iconButton, row, rowText } from './components.js';
import { attempt, formatRepeat, itemPlace, monthName, store, weather } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { SECTIONS } from './guide.js';
import { OTHER, removeCard, saveCard, usesOf } from './guides.js';
import { t } from './i18n.js';
import { iconChoice, openItem, openItemForm } from './itemdialogs.js';
import { followEntry, followsEntry, stepsToFollow } from './model.js';
import { iconOf, ITEM_ICONS, present, UNITS } from './records.js';
import { ask, field, heading, openForm } from './sheets.js';
import { updateRow } from './updatedialogs.js';
import { areasWithTemplates, openTemplates, templateNames } from './templatedialog.js';

let query = '';

/** @param {Card} card */
const stateOf = (card) => (card.own ? t('card.own') : card.changed ? t('card.changed') : '');
/** @param {CardTask} task */
const whenOf = (task) => formatRepeat({ repeat: task.repeat, ...datesOf(task, weather.place) }) || t('task.once');

export function renderGuide() {
  const uses = usesOf(store.state);
  const list = el('div');
  const search = el('input', { type: 'search', className: 'search', value: query, placeholder: t('care.search'), ariaLabel: t('care.search'), oninput: () => { query = search.value; fill(); } });
  search.dataset.key = 'guide-search';
  // Only the list is drawn again while typing, so that the search keeps the focus.
  const fill = () => {
    const found = cardsFor(query, true);
    const usual = areasWithTemplates().length ? [...templateNames(), t('template.title')].filter((name) => isIn(query, name)) : [];
    list.replaceChildren(...(found.length || usual.length
      ? found.flatMap(({ section, cards }) => [el('h2', { className: 'section', textContent: sectionName(section) }), group(...cards.map((card) => {
        const line = row(card.icon, cardName(card), () => openCard(card.id), [...tasksNamed(query, card), stateOf(card), t('card.tasks', card.tasks.length), uses.has(card.id) && t('group.count', uses.get(card.id))].filter(Boolean).join(' · '));
        if (stateOf(card)) line.classList.add('changed');
        return line;
      }))]).concat(usual.length ? [el('h2', { className: 'section', textContent: t('template.garden') }), group(row('tasks', t('template.title'), openTemplates, query.trim() ? usual.filter((name) => name !== t('template.title')).join(' · ') : ''))] : [])
      : [el('p', { className: 'empty', textContent: t('care.nothing') })]));
  };
  fill();
  return [search, ...updateRow(), list];
}

const itemsWith = (/** @type {string} */ id) => present(store.state.items).filter(({ guide }) => guide === id);
/** @type {(id: string) => PlainTask[]} */
const plainTasks = (id) => { const card = cardOf(id); return card ? card.tasks.map((task) => plainTask(card, task, weather.place)) : []; };
// Once an entry is changed, asks which of its items follow. The others keep their tasks as they were. "before" are its former tasks.
/** @type {(id: string, before: PlainTask[]) => void} */
function openFollow(id, before) {
  const after = plainTasks(id);
  const items = itemsWith(id).filter((item) => stepsToFollow(store.state, item.id, before, after).length);
  if (!items.length) {
    openCard(id);
    return;
  }
  const steps = (/** @type {Item} */ item) => stepsToFollow(store.state, item.id, before, after)
    .map(({ task, next }) => (!next ? t('card.willRemove', task?.name ?? '') : `${next.name}\u00a0: ${formatRepeat(next) || t('task.once')}`)).join(' · ');
  const boxes = items.map((item) => el('input', { type: 'checkbox', name: `item-${item.id}`, checked: true }));
  openForm(t('card.follow'), [
    el('p', { className: 'help', textContent: t('card.followHelp') }),
    ...(items.length > 1 ? [button(t('group.tickAll'), () => { const all = boxes.every(({ checked }) => checked); for (const box of boxes) box.checked = !all; }, 'quiet wide')] : []),
    group(...items.map((item, i) => el('label', { className: 'row' }, boxes[i], icon(iconOf(store.state, item)), rowText(item.name, steps(item))))),
  ], (values) => store.change((home) => followEntry(home, items.map((item) => item.id).filter((one) => values[`item-${one}`]), before, after, localDay())), () => openCard(id));
}

/** @param {string} id */
export function openCard(id) {
  const card = cardOf(id);
  if (!card) return;
  const items = itemsWith(id);
  const plain = plainTasks(id);
  const states = { changed: t('card.taskChanged'), added: t('card.taskAdded') };
  const note = cardNote(card);
  const reset = () => ask(t('card.confirmReset', cardName(card)), t('card.reset'), () => { if (attempt((home) => removeCard(home, id))) openFollow(id, plain); });
  showDialog(
    heading(cardName(card), [sectionName(card.section), stateOf(card)].filter(Boolean).join(' · ')),
    ...(note ? [el('p', { textContent: note })] : []),
    ...(card.tender || card.thirsty ? [el('p', { className: 'help', textContent: [card.tender && t('card.tender'), card.thirsty && t('card.thirsty')].filter(Boolean).join(' · ') })] : []),
    el('h3', { className: 'section', textContent: t('item.tasks') }),
    group(...card.tasks.map((task) => el('div', { className: 'row' }, rowText(cardTaskName(task), [whenOf(task), task.state && !card.own ? states[task.state] : ''].filter(Boolean).join(' · '))))),
    el('p', { className: 'help', textContent: t('care.help') }),
    el('h3', { className: 'section', textContent: t('card.items') }), group(...items.map((item) => row(iconOf(store.state, item), item.name, () => openItem(item), [followsEntry(store.state, item.id, plain) ? t('card.follows') : t('card.differs'), itemPlace(item)].filter(Boolean).join(' · '))),
      el('button', { type: 'button', className: 'row', onclick: () => openItemForm(null, { name: cardName(card), guide: card.id }) }, icon('add'), rowText(t('item.add')))),
    ...updateRow(id, () => openCard(id)),
    ...(card.changed ? [button(t('card.reset'), reset, 'tonal wide')] : []),
    el('div', { className: 'tools' },
      iconButton('edit', t('common.edit'), () => openCardForm(card)),
      ...(card.own ? [iconButton('remove', t('common.delete'), () => ask(t('card.confirmDelete', cardName(card)), t('common.delete'), () => attempt((home) => removeCard(home, id))), 'danger-text')] : [])),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

// A task in the form: its name, and how often or when. "key" makes the names of its fields.
/** @type {(task: CardTask | null, key: number, remove: (node: HTMLElement) => void) => HTMLElement} */
function taskFields(task, key, remove) {
  const { season = null, months: limits = undefined } = task ? datesOf(task, weather.place) : {};
  const shown = season ?? limits;
  const chosen = season ? 'season' : task?.repeat?.unit ?? (task ? '' : 'year');
  const unit = el('select', { name: `unit-${key}`, onchange: () => show() }, ...['', ...UNITS, 'season'].map((value) => el('option', { value, textContent: value ? t(`unit.${value}`) : t('task.once'), selected: value === chosen })));
  const every = field(t('task.interval'), el('input', { type: 'number', name: `every-${key}`, value: String(task?.repeat?.every ?? 1), min: '1', max: '999', step: '1', inputMode: 'numeric', required: true }));
  const month = (/** @type {string} */ name, /** @type {number} */ value) => el('select', { name: `${name}-${key}` }, ...Array.from({ length: 12 }, (_, i) => el('option', { value: String(i + 1), textContent: monthName(i + 1), selected: i + 1 === value })));
  const months = el('div', { className: 'pair' }, field(t('task.from'), month('from', shown?.from ?? 3)), field(t('task.to'), month('to', shown?.to ?? 4)));
  const limited = el('input', { type: 'checkbox', name: `limited-${key}`, checked: Boolean(limits), onchange: () => show() });
  const limit = el('label', { className: 'row' }, limited, rowText(t('task.limited')));
  const show = () => {
    every.hidden = unit.value === 'season' || !unit.value;
    limit.hidden = every.hidden || unit.value === 'year'; // every year, a season tells it
    months.hidden = unit.value !== 'season' && (limit.hidden || !limited.checked);
  };
  show();
  const node = el('fieldset', { className: 'card-task' },
    field(t('card.task'), el('input', { name: `task-${key}`, value: task ? cardTaskName(task) : '', placeholder: t('task.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    el('div', { className: 'pair' }, field(t('task.repeat'), unit), every), limit, months,
    button(t('card.removeTask'), () => remove(node), 'danger-text'));
  return node;
}

// Without an entry, adds one. The name of one of the app stays, as it is in every language.
/** @param {Card | null} card */
export function openCardForm(card) {
  const own = !card || card.own;
  /** @type {Map<number, CardTask | null>} */
  const tasks = new Map();
  const list = el('div', { className: 'card-tasks' });
  let next = 0;
  const add = (/** @type {CardTask | null} */ task) => {
    const key = next;
    next += 1;
    tasks.set(key, task);
    const node = taskFields(task, key, () => { tasks.delete(key); node.remove(); });
    list.append(node);
    return node;
  };
  for (const task of card?.tasks ?? [null]) add(task);
  let saved = card?.id ?? '';
  const before = card ? plainTasks(card.id) : [];
  openForm(card ? t('card.edit') : t('card.add'), [
    own ? field(t('common.name'), el('input', { name: 'name', value: card?.name ?? '', placeholder: t('card.example'), required: true, maxLength: 80, autocomplete: 'off' })) : el('p', { className: 'message', textContent: cardName(card) }),
    own && field(t('card.words'), el('input', { name: 'words', value: card?.words ?? '', placeholder: t('card.wordsExample'), maxLength: 200, autocomplete: 'off' })),
    own && field(t('card.section'), el('select', { name: 'section' }, ...[...Object.keys(SECTIONS), OTHER].map((section) => el('option', { value: section, textContent: sectionName(section), selected: section === (card?.section ?? OTHER) })))),
    el('h3', { className: 'section', textContent: t('item.tasks') }),
    list,
    button(t('task.add'), () => { add(null).querySelector('input')?.focus(); }, 'tonal wide'),
    field(t('card.note'), el('textarea', { name: 'note', value: card ? cardNote(card) : '', rows: 3, maxLength: 1000 })),
    own && el('fieldset', {}, el('legend', { textContent: t('weather.title') }), el('div', { className: 'choices' },
      ...[/** @type {const} */ (['tender', t('card.tender')]), /** @type {const} */ (['thirsty', t('card.thirsty')])].map(([name, text]) => el('label', { className: 'chip' }, el('input', { type: 'checkbox', name, checked: Boolean(card?.[name]) }), text))), el('p', { className: 'help', textContent: t('card.weatherHelp') })),
    own && el('fieldset', {}, el('legend', { textContent: t('item.icon') }), el('div', { className: 'choices' }, ...ITEM_ICONS.map((name) => iconChoice(name, name === card?.icon, icon(name))))),
    el('p', { className: 'help', textContent: t('card.help') }),
  ], (values) => store.change((home) => {
    const chosen = [...tasks].map(([key, task]) => {
      const kind = values[`unit-${key}`];
      const chosenMonths = { from: Number(values[`from-${key}`]), to: Number(values[`to-${key}`]) };
      const season = kind === 'season' ? chosenMonths : null;
      const repeat = kind && !season ? { every: Number(values[`every-${key}`]), unit: kind } : null;
      const name = values[`task-${key}`].trim();
      // Only a repetition that can have months tells them.
      const months = !repeat || repeat.unit === 'year' ? undefined : values[`limited-${key}`] ? chosenMonths : null;
      if (!task) return { name, repeat, season, months };
      // Months that were left as they were shown, moved by the climate, are still those of the app.
      const shown = datesOf(task, weather.place);
      const isShown = (/** @type {Season | null | undefined} */ one, /** @type {Season | null | undefined} */ former) => one && former && one.from === former.from && one.to === former.to;
      return { id: task.id, name: own || name !== t(`care.${task.id}`) || task.state === 'added' ? name : '', repeat, season: isShown(season, shown.season) ? task.season : season, months: isShown(months, shown.months) ? task.months : months };
    });
    const note = values.note.trim();
    saved = saveCard(home, card?.id ?? null, { tasks: chosen, note: !own && card && note === (card.noted ? t(`guide.${card.id}.note`) : '') ? undefined : note, ...(own && { name: values.name, words: values.words, section: values.section, icon: values.icon ?? '', tender: Boolean(values.tender), thirsty: Boolean(values.thirsty) }) });
  }), () => openFollow(saved, before));
}
