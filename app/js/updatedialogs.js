// The tasks that are not as their entry of the guide proposes them now: how many, and bringing them up to date all at once.
import { plainTask } from './caredialogs.js';
import { monthsAt, seasonAt } from './climate.js';
import { group, row, rowText } from './components.js';
import { attempt, formatRepeat, store, weather, whereabouts, whereOf } from './context.js';
import { localDay } from './days.js';
import { button, el, toast } from './dom.js';
import { AppError } from './errors.js';
import { FORMER } from './guide.js';
import { cardsOf } from './guides.js';
import { inEveryLanguage, t } from './i18n.js';
import { areas, present } from './records.js';
import { openForm } from './sheets.js';
import { TEMPLATES } from './templates.js';
import { compare, fold } from './text.js';
import { outdated, undoUpdate, updateTasks } from './updates.js';

// What the items of an entry should have, or those of all of them with the usual tasks of the areas.
/** @type {(home: Home, entry?: string) => Proposal[]} */
function proposals(home, entry) {
  const { place } = weather;
  const former = (/** @type {string} */ id) => FORMER[id] ?? [];
  const cards = new Map(cardsOf(home).filter(({ id }) => !entry || id === entry).map((card) => [card.id, card.tasks.map((task) => {
    const plain = plainTask(card, task, place);
    if (task.state) return plain; // as the person changed it: an item that has something else was left so
    // They could be added before the place was given, or after.
    const formerDates = former(task.id).flatMap(({ repeat = null, season, months }) => [null, place].map((where) => ({ repeat, season: seasonAt({ id: task.id, ...(season && { season }) }, where).season, months: monthsAt(months, where) })));
    return { ...plain, formerDates, formerNames: inEveryLanguage(`care.${task.id}.former`) };
  })]));
  return [
    ...present(home.items).flatMap((item) => { const tasks = cards.get(item.guide ?? ''); return tasks ? [{ areaId: item.areaId, itemId: item.id, tasks }] : []; }),
    ...(entry ? [] : areas(home)).flatMap((area) => (TEMPLATES[area.icon] ? [{ areaId: area.id, itemId: null, tasks: TEMPLATES[area.icon].map(({ id, repeat = null, season = null, months }) => ({
      id, name: t(`template.${id}`), names: inEveryLanguage(`template.${id}`), repeat, season, months, formerDates: former(id).map((dates) => ({ repeat: dates.repeat ?? null, season: dates.season ?? null, months: dates.months })),
    })) }] : [])),
  ];
}

/** @type {(entry?: string) => Outdated[]} */
const found = (entry) => outdated(store.state, proposals(store.state, entry))
  .sort((x, y) => compare(fold(whereabouts(x.task)), fold(whereabouts(y.task))) || compare(fold(x.next.name), fold(y.next.name)) || compare(x.task.id, y.task.id));

// The line that opens the list, when there is something in it. "after" shows again what was on screen, if it is a dialog.
/** @type {(entry?: string, after?: () => void) => HTMLElement[]} */
export function updateRow(entry = undefined, after = undefined) {
  const all = found(entry);
  const count = all.filter(({ asBefore }) => asBefore).length;
  return all.length ? [group(row('calendar', t('update.title'), () => openUpdates(entry, after), count ? t('update.count', count) : t('update.onlyChanged', all.length)))] : [];
}

// What a task is and what it would be, one under the other: only what differs is told.
/** @type {(where: Where, task: Task, next: PlainTask) => HTMLElement} */
function compared(where, task, next) {
  const isRenamed = next.name !== task.name;
  const dates = (/** @type {{ repeat: Repeat | null, season: Season | null, months?: Season }} */ one) => formatRepeat(one) || t('task.once');
  const line = (/** @type {string} */ term, /** @type {string} */ text, className = '') => el('span', { className }, el('span', { className: 'term', textContent: term }), ' ', el('span', { textContent: text }));
  const text = rowText(next.name, where.text, where);
  text.append(el('span', { className: 'compared' },
    line(t('update.now'), [isRenamed && `«\u00a0${task.name}\u00a0»`, dates(task)].filter(Boolean).join(' · ')),
    line(t('update.next'), dates(next), 'next')));
  return text;
}

/** @type {(entry?: string, after?: () => void) => void} */
function openUpdates(entry, after = () => {}) {
  const all = found(entry);
  const boxes = new Map(all.map(({ task, asBefore }) => [task.id, el('input', { type: 'checkbox', name: `task-${task.id}`, checked: asBefore })]));
  const rows = (/** @type {string} */ title, /** @type {string} */ help, /** @type {Outdated[]} */ some) => (some.length ? [
    el('h3', { className: 'section', textContent: title }),
    el('p', { className: 'help', textContent: help }),
    group(...some.map(({ task, next }) => el('label', { className: 'row' }, boxes.get(task.id), compared(whereOf(task), task, next)))),
    some.length > 1 && button(t('group.tickAll'), () => {
      const mine = some.flatMap(({ task }) => boxes.get(task.id) ?? []);
      const checked = !mine.every((box) => box.checked);
      for (const box of mine) box.checked = checked;
    }, 'quiet'),
  ] : []);
  /** @type {import('./updates.js').Former} */
  let former = { tasks: [], skipped: [] };
  openForm(t('update.title'), [
    ...rows(t('update.before'), t('update.beforeHelp'), all.filter(({ asBefore }) => asBefore)),
    ...rows(t('update.changed'), t('update.changedHelp'), all.filter(({ asBefore }) => !asBefore)),
  ], (values) => store.change((home) => {
    // Another device can have changed them since the list was opened: only what is still to update is.
    const changes = outdated(home, proposals(home, entry)).filter(({ task }) => values[`task-${task.id}`]);
    if (!changes.length) throw new AppError('nothingChosen');
    former = updateTasks(home, changes, localDay());
  }), () => {
    after();
    toast(t('update.done', former.tasks.length), { text: t('common.undo'), run: () => { if (attempt((home) => undoUpdate(home, former))) after(); } });
  }, t('update.run'));
}
