// The dialogs about a slot of work: when and how long, what the app proposes for it, and what is left of it on the day itself.
import { group, lineEnd, rowText } from './components.js';
import { areaName, attempt, durationOf, formatDay, formatDuration, formatMinutes, formatSoon, me, shownArea, store, ui, whereOf } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { AppError } from './errors.js';
import { noFilter } from './filter.js';
import { t } from './i18n.js';
import { plan } from './planning.js';
import { areas } from './records.js';
import { field, heading, openForm, openMessage } from './sheets.js';
import { fillSlot, planSlot, undoSlot } from './slots.js';
import { taskRow } from './taskdialogs.js';

/** @typedef {{ day: string, minutes: number, areaId: string | null }} Slot */

const LENGTHS = [30, 60, 90, 120, 180, 240, 360, 480]; // minutes

export function openSlot() {
  const today = localDay();
  const all = areas(store.state);
  const chosen = shownArea();
  /** @type {Slot} */
  let slot = { day: today, minutes: 0, areaId: null };
  openForm(t('slot.title'), [
    el('p', { className: 'help', textContent: t('slot.help') }),
    field(t('slot.day'), el('input', { type: 'date', name: 'day', value: today, min: today, required: true })),
    field(t('slot.length'), el('select', { name: 'minutes' }, ...LENGTHS.map((minutes) => el('option', { value: String(minutes), textContent: formatMinutes(minutes), selected: minutes === 120 })))),
    all.length > 1 && field(t('item.area'), el('select', { name: 'areaId' }, el('option', { value: '', textContent: t('slot.areas') }), ...all.map((area) => el('option', { value: area.id, textContent: areaName(area), selected: area.id === chosen })))),
  ], ({ day, minutes, areaId }) => { slot = { day, minutes: Number(minutes), areaId: areaId || null }; }, () => openProposal(slot), t('slot.propose'));
}

// What fits is ticked. The person ticks or not, and sees how much time it takes.
/** @param {Slot} slot */
function openProposal(slot) {
  const { chosen, left, unknown, early, dated } = fillSlot(store.state, { ...slot, today: localDay(), personId: me()?.id }, durationOf);
  const lines = [...chosen, ...left, ...unknown, ...early, ...dated];
  if (!lines.length) {
    openMessage(t('slot.nothing'));
    return;
  }
  const boxes = lines.map(({ task }, i) => el('input', { type: 'checkbox', name: `task-${task.id}`, checked: i < chosen.length, onchange: () => count() }));
  const total = el('p', { className: 'message' });
  total.setAttribute('role', 'status');
  const count = () => {
    const taken = lines.reduce((sum, { task }, i) => sum + (boxes[i].checked ? durationOf(task) ?? 0 : 0), 0);
    total.textContent = [t('slot.total', formatMinutes(taken), formatMinutes(slot.minutes)), taken > slot.minutes && t('slot.over', formatMinutes(taken - slot.minutes))].filter(Boolean).join(' · ');
    total.classList.toggle('over', taken > slot.minutes);
  };
  count();
  // No title tells here what is to do today: on another day, it would be late.
  const when = (/** @type {PlannedTask} */ line) => formatSoon(line, localDay()) ?? (line.day && slot.day !== line.day ? { text: t('plan.today') } : null);
  const whereText = (/** @type {Task} */ task) => { const where = whereOf(task); return rowText(task.name, where.text, where); };
  const rows = (/** @type {string} */ title, /** @type {PlannedTask[]} */ some) => (some.length ? [el('h3', { className: 'section', textContent: title }), group(...some.map((line) => el('label', { className: 'row' }, boxes[lines.indexOf(line)],
    whereText(line.task), lineEnd([{ text: formatDuration(line.task), look: 'strong' }, when(line)]))))] : []);
  /** @type {string[]} */
  let ids = [];
  /** @type {import('./slots.js').Former[]} */
  let former = [];
  openForm(t('slot.of', formatDay(slot.day), formatMinutes(slot.minutes)), [
    ...rows(t('slot.proposed'), chosen), ...rows(t('slot.left'), left), ...rows(t('slot.unknown'), unknown), ...rows(t('slot.early'), early), ...rows(t('slot.dated'), dated), total,
  ], (values) => store.change((home) => {
    ids = lines.map(({ task }) => task.id).filter((id) => values[`task-${id}`]);
    if (!ids.length) throw new AppError('nothingChosen');
    former = planSlot(home, ids, slot.day);
  }), () => {
    if (slot.day === localDay()) openToday(ids);
    else {
      // Another area or filter would hide what was just planned.
      ui.area = slot.areaId;
      ui.filter = noFilter();
      ui.agenda = true;
      ui.day = slot.day;
      ui.go('journal');
    }
    toast(t('slot.planned', formatDay(slot.day)), { text: t('common.undo'), run: () => { if (attempt((home) => undoSlot(home, former, slot.day))) closeDialog(); } });
  }, t('slot.plan'));
}

// The slot of today, to tick what is done one after another.
/** @param {string[]} ids */
function openToday(ids) {
  const today = localDay();
  const again = () => openToday(ids);
  const { late, now } = plan(store.state, today);
  const open = ids.flatMap((id) => [...late, ...now].filter(({ task }) => task.id === id)); // what is done comes later, or not any more
  const minutes = open.reduce((sum, { task }) => sum + (durationOf(task) ?? 0), 0);
  showDialog(
    heading(t('slot.today'), open.length ? t('slot.remaining', formatMinutes(minutes)) : t('slot.done')),
    ...(open.length ? [group(...open.map((line) => taskRow(line, whereOf(line.task), again)))] : []),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}
