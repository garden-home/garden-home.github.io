// The dialogs about the tasks.
import { dueRow, group, icon, iconButton, row, rowText } from './components.js';
import { attempt, estimateOf, formatDuration, formatPlanned, formatRepeat, formatSoon, forWhom, isWhole, itemIcon, me, monthName, store, ui, usualDuration, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { partKey, partOf as whereIs } from './drawing.js';
import { AppError } from './errors.js';
import { t } from './i18n.js';
import { assignTask, completeTask, deleteEntry, deleteTask, LONGEST, postponeTask, saveTask, skipTask } from './model.js';
import { assignedTo, doerOf, peopleOf } from './people.js';
import { gathered, lastEntries, leftOf, nextDue, planned } from './planning.js';
import { iconOf, UNITS } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { locatedFields, locatedOf, personChoice, personFields, proposed, showPin, subject, subjectOf } from './subject.js';

/** @type {(task: Task, entry: string, after: () => void, left?: number, text?: string) => void} */
const told = (task, entry, after, left = 0, text = t('task.marked', task.name)) => toast(left ? t('group.markedPart', task.name, left) : text, { text: t('common.undo'), run: () => { if (attempt((home) => deleteEntry(home, entry))) after(); } });

/** @param {Task} task */
function skip(task) {
  let entry = '';
  if (attempt((home) => { entry = skipTask(home, task.id, localDay()); })) told(task, entry, () => {}, 0, t('task.skipped', task.name));
}

// Before a task is marked as done, the person confirms the day and who did it. For a group, they also tell for which items: "only" is the one that is on
// screen. Those already done are shown, and cannot be ticked again. "after" shows again what was on screen, if it is a dialog.
/** @type {(task: Task, after?: () => void, only?: string) => void} */
function markDone(task, after = () => {}, only = undefined) {
  const today = localDay();
  const items = isWhole(task) ? [] : gathered(store.state, task);
  const left = items.length ? leftOf(store.state, task, today) : [];
  const boxes = left.map((item) => ({ item, box: el('input', { type: 'checkbox', name: `item-${item.id}`, checked: !only || item.id === only }) }));
  const all = button(t('group.tickAll'), () => {
    const checked = !boxes.every(({ box }) => box.checked);
    for (const { box } of boxes) box.checked = checked;
  }, 'quiet');
  const over = items.filter((item) => !left.some(({ id }) => id === item.id));
  let [entry, rest] = ['', 0];
  openForm(task.name, [
    ...(items.length ? [
      el('p', { className: 'help', textContent: t('group.doneHelp') }),
      group(...boxes.map(({ item, box }) => el('label', { className: 'row' }, box, icon(iconOf(store.state, item)), rowText(item.name))),
        ...over.map((item) => el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: true, disabled: true }), icon(iconOf(store.state, item)), rowText(item.name, t('group.already'))))),
      left.length > 1 && all,
    ] : []),
    field(t('journal.date'), el('input', { type: 'date', name: 'date', value: today, max: today, required: true })),
    ...personFields('byId', doerOf(store.state, task, me())),
  ], (values) => store.change((home) => {
    const ids = items.length ? left.map(({ id }) => id).filter((id) => values[`item-${id}`]) : null;
    if (ids && !ids.length) throw new AppError('noItemChosen');
    entry = completeTask(home, task.id, values.date, ids, values.byId, today);
    rest = ids ? left.length - ids.length : 0;
  }), () => { after(); told(task, entry, after, rest); }, t('task.done'), () => { closeDialog(); after(); });
}

// What is left of the group of a task, when a part of it is already done.
/** @param {Task} task */
function partOf(task) {
  const [items, left] = [gathered(store.state, task), leftOf(store.state, task, localDay())];
  return left.length < items.length ? { items, left } : null;
}

// A task is marked as done from a list. The rest of the line opens it.
/** @type {(line: PlannedTask, where?: Where, after?: () => void, only?: string) => HTMLElement} */
export function taskRow(line, where = {}, after = undefined, only = undefined) {
  const { task } = line;
  const part = partOf(task);
  const done = el('button', { type: 'button', className: 'done', ariaLabel: t('task.markDone', task.name), onclick: () => markDone(task, after, only) }, icon('check'));
  const detail = [where.text, part && t('group.left', part.left.length, part.items.length), formatDuration(task)].filter(Boolean).join(' · ');
  return el('div', { className: 'task' }, done, dueRow(task.name, () => openTask(task), detail, where, forWhom(task), formatSoon(line, localDay())));
}

// The tasks on the page of something: what is late, then what is to do now, under their own title. The others come after, with what can be added.
/** @type {(lines: PlannedTask[], show: (line: PlannedTask) => HTMLElement, ...actions: HTMLElement[]) => HTMLElement[]} */
export function taskSections(lines, show, ...actions) {
  const [late, now, others] = [lines.filter((line) => line.group === 'late'), lines.filter((line) => line.group === 'now'), lines.filter((line) => line.group !== 'late' && line.group !== 'now')];
  const section = (/** @type {string} */ title, /** @type {PlannedTask[]} */ some, className = '') => (some.length ? [el('h3', { className: `section ${className}`, textContent: title }), group(...some.map(show))] : []);
  return [
    ...section(t('plan.late'), late, 'late'),
    ...section(t('plan.now'), now),
    el('h3', { className: 'section', textContent: others.length && others.length < lines.length ? t('plan.coming') : t('item.tasks') }),
    group(...others.map(show), ...actions),
  ];
}

/** @param {Task} task */
const dueOf = (task) => nextDue(task, lastEntries(store.state).get(task.id));

/** @param {Task} task */
export function openTask(task) {
  const when = planned(task, lastEntries(store.state).get(task.id), localDay());
  const part = partOf(task);
  const pin = whereIs(store.state, task.part);
  showDialog(
    heading(task.name, whereabouts(task), itemIcon(task)),
    terms([
      [t('task.repeat'), formatRepeat(task)],
      [t('duration.title'), formatDuration(task)],
      [t('group.remaining'), part ? part.left.map(({ name }) => name).join(', ') : ''],
      [t('common.notes'), task.notes],
    ]),
    // What changes the most often: what it is now, and one touch to change it.
    group(
      row('calendar', t('task.plan'), () => openPlan(task), formatPlanned(when)),
      ...(peopleOf(store.state).length ? [row('person', t('person.assign'), () => openAssign(task), assignedTo(store.state, task)?.name ?? t('person.nobody'))] : [])),
    button(t('task.done'), () => { closeDialog(); markDone(task); }, 'primary wide'),
    ...(when.group === 'late' || when.group === 'now' ? [button(t('task.skip'), () => { closeDialog(); skip(task); }, 'quiet wide')] : []),
    el('div', { className: 'tools' },
      pin && task.part && iconButton('pin', t('item.onPlan'), () => showPin({ id: partKey(/** @type {Part} */ (task.part)), spot: pin.spot })),
      iconButton('edit', t('common.edit'), () => openTaskForm(task)),
      iconButton('remove', t('common.delete'), () => confirmDelete(task), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'quiet')),
  );
}

// The page of a task once it was changed, as both its day and its person can be.
/** @param {Task} task */
function openAgain({ id }) {
  const task = store.state.tasks.find((one) => one.id === id && !one.deletedAt);
  if (task) openTask(task);
}

// The day when a task will be done. For one in a season, the day chosen in the agenda is proposed, and it can have none.
/** @param {Task} task */
function openPlan(task) {
  const today = localDay();
  const day = dueOf(task);
  const isPlanned = Boolean(day && day >= today);
  const seen = ui.agenda && ui.day && ui.day > today ? ui.day : today;
  const again = () => openAgain(task);
  openForm(t('task.plan'), [
    Boolean(task.season) && el('p', { className: 'help', textContent: `${formatRepeat(task)}. ${t('task.planHelp')}` }),
    field(t('task.planDay'), el('input', { type: 'date', name: 'due', value: isPlanned ? day : seen, ...(task.season && { min: today }), required: true })),
    Boolean(task.season) && isPlanned && button(t('task.unplan'), () => { if (attempt((home) => postponeTask(home, task.id, null))) again(); }, 'quiet'),
  ], ({ due }) => store.change((home) => postponeTask(home, task.id, due)), again, t('common.save'), again);
}

// Who a task is for: one touch on a name is enough.
/** @param {Task} task */
function openAssign(task) {
  const chosen = assignedTo(store.state, task)?.id ?? '';
  const choice = (/** @type {string} */ id, /** @type {string} */ text) => {
    const node = el('button', { type: 'button', className: 'row', onclick: () => { if (id === chosen || attempt((home) => assignTask(home, task.id, id))) openAgain(task); } }, rowText(text), id === chosen && icon('check'));
    node.setAttribute('aria-pressed', String(id === chosen));
    return node;
  };
  showDialog(
    heading(t('person.assign'), task.name, itemIcon(task)),
    group(...peopleOf(store.state).map((person) => choice(person.id, personChoice(person))), choice('', t('person.nobody'))),
    el('div', { className: 'actions' }, button(t('common.cancel'), () => openAgain(task), 'quiet')));
}

/**
 * @param {Task | null} task null to add one
 * @param {Subject} about
 * @param {string} proposal its name, proposed for a new one
 * @param {Located & Assigned} located its trade, its part of the plan and who it is for, for a new one
 */
export function openTaskForm(task, about = proposed(), proposal = '', located = {}) {
  const where = task ?? located;
  const chosen = task?.season ? 'season' : task?.repeat?.unit ?? '';
  const unit = el('select', { name: 'unit', onchange: () => show() },
    ...['', ...UNITS, 'season'].map((value) => el('option', { value, textContent: value ? t(`unit.${value}`) : t('task.once'), selected: value === chosen })));
  const every = field(t('task.interval'), el('input', { type: 'number', name: 'every', value: String(task?.repeat?.every ?? 1), min: '1', max: '999', step: '1', inputMode: 'numeric', required: true }));
  const month = (/** @type {string} */ name, /** @type {number} */ value) => el('select', { name }, ...Array.from({ length: 12 }, (_, i) => el('option', { value: String(i + 1), textContent: monthName(i + 1), selected: i + 1 === value })));
  const shown = task?.season ?? task?.months;
  const limited = el('input', { type: 'checkbox', name: 'limited', checked: Boolean(task?.months), onchange: () => show() });
  const limit = el('label', { className: 'row' }, limited, rowText(t('task.limited')));
  const season = el('div', { className: 'pair' }, field(t('task.from'), month('from', shown?.from ?? 3)), field(t('task.to'), month('to', shown?.to ?? 4)));
  const due = field(t('task.dueOptional'), el('input', { type: 'date', name: 'due', value: (task && dueOf(task)) ?? '' }));
  const show = () => {
    const seasonal = unit.value === 'season';
    every.hidden = seasonal || !unit.value;
    limit.hidden = seasonal || !unit.value || unit.value === 'year'; // every year, a season tells it
    season.hidden = !seasonal && (limit.hidden || !limited.checked);
    due.hidden = seasonal;
  };
  show();
  openForm(task ? t('task.edit') : t('task.add'), [
    field(t('common.name'), el('input', { name: 'name', value: task?.name ?? proposal, placeholder: t('task.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('task.about'), subject(task ?? about)),
    ...personFields('forId', task ? task.forId : located.forId ?? me()?.id),
    ...(where.kind || where.part ? locatedFields(where) : []), // of no use in the garden
    el('div', { className: 'pair' }, field(t('task.repeat'), unit), every),
    limit,
    season,
    due,
    field(t('duration.field'), el('input', { type: 'number', name: 'duration', value: String(task?.duration ?? ''), placeholder: t('duration.about', (task ? estimateOf(task, gathered(store.state, task).length) : usualDuration(proposal)) ?? 30), min: '1', max: String(Math.max(LONGEST, task?.duration ?? 0)), step: '1', inputMode: 'numeric' })),
    field(t('common.notes'), el('textarea', { name: 'notes', value: task?.notes ?? '', rows: 3, maxLength: 2000 })),
  ], (values) => {
    const seasonal = values.unit === 'season';
    const repeat = values.unit && !seasonal ? { every: Number(values.every), unit: values.unit } : null;
    store.change((home) => { saveTask(home, task?.id ?? null, {
      ...subjectOf(values.subject), name: values.name, notes: values.notes, repeat, forId: values.forId, duration: values.duration ? Number(values.duration) : null, ...(where.kind || where.part ? locatedOf(values, where) : {}),
      season: seasonal ? { from: Number(values.from), to: Number(values.to) } : null,
      months: !seasonal && values.limited ? { from: Number(values.from), to: Number(values.to) } : null,
      // The date is hidden for a season: only the one of a seasonal task that was put off is kept.
      due: (!seasonal || task?.season) && values.due ? values.due : null,
    }, localDay()); });
  });
}

/** @param {Task} task */
const confirmDelete = (task) => ask(t('task.confirmDelete', task.name), t('common.delete'), () => attempt((home) => deleteTask(home, task.id)));
