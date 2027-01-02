// The dialogs about the problems and points to watch.
import { icon, iconButton, row, rowText } from './components.js';
import { actionName, attempt, formatDay, formatSince, forWhom, me, priorityName, store, ui, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, closeDialog, el, showDialog, toast } from './dom.js';
import { place, pinOf } from './drawing.js';
import { change } from './edits.js';
import { t } from './i18n.js';
import { doneBy } from './journaldialogs.js';
import { assignedTo, doerOf, personOf } from './people.js';
import { photoSection } from './photodialogs.js';
import { deleteProblem, saveProblem, solveProblem } from './problems.js';
import { ACTIONS, PRIORITIES } from './records.js';
import { ask, field, heading, openForm, terms } from './sheets.js';
import { locatedFields, locatedOf, personFields, proposed, showPin, subject, subjectOf } from './subject.js';
import { openTaskForm } from './taskdialogs.js';

// Before a problem is marked as solved, the person confirms the day and who did it, as for a task. "after" shows again what was on screen, if it is a dialog.
/** @type {(problem: Problem, after?: () => void) => void} */
function markSolved(problem, after = () => {}) {
  const today = localDay();
  const latest = problem.since > today ? problem.since : today; // the clock can have been set back
  openForm(problem.name, [
    field(t('problem.solvedOn'), el('input', { type: 'date', name: 'solved', value: latest, min: problem.since, max: latest, required: true })),
    ...personFields('byId', doerOf(store.state, problem, me())),
  ], ({ solved, byId }) => store.change((home) => solveProblem(home, problem.id, solved, byId, today)), () => {
    after();
    toast(t('problem.marked', problem.name), { text: t('common.undo'), run: () => { if (attempt((home) => solveProblem(home, problem.id, null))) after(); } });
  }, t('problem.solve'), () => { closeDialog(); after(); });
}

// A problem is marked as solved from a list. The rest of the line opens it. Its priority is only told when it is not the usual one.
/** @type {(problem: Problem, about?: string, after?: () => void) => HTMLElement} */
export function problemRow(problem, about = '', after = undefined) {
  const solved = el('button', { type: 'button', className: 'done', ariaLabel: t('problem.markSolved', problem.name), onclick: () => markSolved(problem, after) }, icon('check'));
  // A priority that is not the usual one comes first, and the high one stands out.
  const first = PRIORITIES.includes(problem.priority) && problem.priority !== 'normal' && t('problem.priorityLine', priorityName(problem.priority));
  const rest = [actionName(problem.action), about, formatSince(problem.since, localDay()), forWhom(problem)].filter(Boolean).join(' · ');
  const line = row('', problem.name, () => openProblem(problem), rest);
  if (first) line.querySelector('small')?.replaceChildren(el('span', { className: `soon${problem.priority === 'high' ? ' late' : ''}`, textContent: first }), ` · ${rest}`);
  return el('div', { className: `task problem${problem.priority === 'high' ? ' high' : ''}` }, solved, line, icon('problem'));
}

/** @type {(problem: Problem, about?: string) => HTMLElement} */
export const solvedRow = (problem, about = '') => row('problem', problem.name, () => openProblem(problem), [t('problem.solvedLine'), about, formatDay(problem.solved ?? problem.since), doneBy(problem)].filter(Boolean).join(' · '));

// The line of a list that reports a problem.
/** @type {(about?: Subject, spot?: Spot, located?: Located) => HTMLElement} */
export const reportRow = (about, spot, located) => el('button', { type: 'button', className: 'row', onclick: () => openProblemForm(null, about, spot, located) }, icon('problem'), rowText(t('problem.add')));

/** @param {Problem} problem */
export function openProblem(problem) {
  const pin = pinOf(store.state, problem);
  showDialog(
    heading(problem.name, whereabouts(problem)),
    terms([
      [t('problem.action'), actionName(problem.action)],
      [t('problem.priority'), priorityName(problem.priority)],
      [t('person.assigned'), assignedTo(store.state, problem)?.name ?? ''],
      [t('problem.since'), formatDay(problem.since)],
      [t('problem.solvedOn'), problem.solved ? formatDay(problem.solved) : ''],
      [t('person.doneBy'), (problem.solved && personOf(store.state, problem.byId)?.name) || ''],
      [t('common.notes'), problem.notes],
    ]),
    problem.solved
      ? button(t('problem.reopen'), () => { closeDialog(); attempt((home) => solveProblem(home, problem.id, null)); }, 'tonal wide')
      : button(t('problem.solve'), () => { closeDialog(); markSolved(problem); }, 'primary wide'),
    ...photoSection(problem, () => openProblem(problem)),
    el('div', { className: 'tools' },
      !problem.solved && iconButton('tasks', t('problem.toTask'), () => openTaskForm(null, { areaId: problem.areaId, itemId: problem.itemId }, problem.name, { kind: problem.kind, part: problem.part, forId: problem.forId })),
      !problem.solved && store.state.plan && iconButton('pin', pin ? t('item.onPlan') : t('item.toPlan'), () => showOnPlan(problem.id, pin)),
      iconButton('edit', t('common.edit'), () => openProblemForm(problem)),
      iconButton('remove', t('common.delete'), () => confirmDelete(problem), 'danger-text')),
    el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'quiet')),
  );
}

// Where something is on the plan, or the choice of its place.
/** @type {(id: string, pin: { id: string, spot: Spot } | null) => void} */
export function showOnPlan(id, pin) {
  if (pin) {
    showPin(pin);
    return;
  }
  closeDialog();
  ui.placing = id;
  ui.go('draw');
}

/** @type {(problem: Problem | null, about?: Subject, spot?: Spot, located?: Located) => void} null to add one, at a spot or a part of the plan or not */
export function openProblemForm(problem, about = proposed(), spot = undefined, located = {}) {
  const told = problem ?? located;
  const today = localDay();
  /** @type {(name: string, chosen: string, known: string[], text: (value: string) => string) => HTMLElement} */
  const choice = (name, chosen, known, text) => el('select', { name },
    ...(known.includes(chosen) ? known : [...known, chosen]).map((value) => el('option', { value, textContent: text(value), selected: value === chosen }))); // the one of a newer version stays
  openForm(problem ? t('problem.edit') : t('problem.add'), [
    field(t('common.name'), el('input', { name: 'name', value: problem?.name ?? '', placeholder: t('problem.example'), required: true, maxLength: 80, autocomplete: 'off' })),
    field(t('task.about'), subject(problem ?? about)),
    ...personFields('forId', problem ? problem.forId : me()?.id),
    ...locatedFields(told),
    el('div', { className: 'pair' },
      field(t('problem.action'), choice('action', problem?.action ?? 'repair', ACTIONS, actionName)),
      field(t('problem.priority'), choice('priority', problem?.priority ?? 'normal', PRIORITIES, priorityName))),
    field(t('problem.since'), el('input', { type: 'date', name: 'since', value: problem?.since ?? today, max: today, required: true })),
    Boolean(problem?.solved) && field(t('problem.solvedOn'), el('input', { type: 'date', name: 'solved', value: problem?.solved, max: today, required: true })),
    ...(problem?.solved ? personFields('byId', problem.byId) : []),
    field(t('common.notes'), el('textarea', { name: 'notes', value: problem?.notes ?? '', rows: 3, maxLength: 2000 })),
  ], ({ name, action, priority, since, solved, notes, subject: value, forId, byId, ...values }) => (spot ? change : store.change)((home) => { // on the plan, it can be undone there
    const id = saveProblem(home, problem?.id ?? null, { ...subjectOf(value), name, action, priority, since, solved, notes, forId, byId, ...locatedOf(values, told) }, today);
    if (spot) place(home, id, spot);
  }));
}

/** @param {Problem} problem */
const confirmDelete = (problem) => ask(t('problem.confirmDelete', problem.name), t('common.delete'), () => attempt((home) => deleteProblem(home, problem.id)));
