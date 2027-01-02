// The agenda: a month, and what there is on the day that is chosen.
import { agenda, daysOf, monthOf } from './agenda.js';
import { icon, row } from './components.js';
import { formatDay, formatMonth, formatRepeat, store, ui } from './context.js';
import { addTo, localDay } from './days.js';
import { $, button, el } from './dom.js';
import { filtered } from './filterbar.js';
import { locale, t } from './i18n.js';
import { overRow, recordOf } from './journaldialogs.js';
import { placed } from './placelist.js';
import { problemRow, solvedRow } from './problemdialogs.js';
import { openTask, taskRow } from './taskdialogs.js';

const MARKS = /** @type {const} */ (['late', 'problems', 'noticed', 'todo', 'expected', 'over']);
/** @type {Record<typeof MARKS[number], (count: number) => string>} */
const COUNTS = { late: (n) => t('agenda.late', n), problems: (n) => t('agenda.problems', n), noticed: (n) => t('agenda.noticed', n), todo: (n) => t('agenda.todo', n), expected: (n) => t('agenda.expectedCount', n), over: (n) => t('agenda.over', n) };

const SWIPE = 45; // pixels: from there, a finger was not only touching a day

/** @param {string} title */
const section = (title, className = '') => el('h3', { className: `section ${className}`, textContent: title });

// From Monday to Sunday, in the language of the app.
const weekdays = () => Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(locale(), { weekday: 'narrow', timeZone: 'UTC' }));

// Today is not kept as a date: it is another one the next day.
/** @param {string} day */
function choose(day) {
  ui.day = day === localDay() ? null : day;
  ui.refresh();
}

// What is only expected opens its task, and cannot be marked as done.
/** @type {(line: PlannedTask, where: Where) => HTMLElement} */
const expectedRow = ({ task }, where) => row(where.glyph || 'later', task.name, () => openTask(task), [t('agenda.expected'), where.text, formatRepeat(task)].filter(Boolean).join(' · '), where);

// What a finger does when it goes to one side: -1 to the right, for what comes before, and 1 to the left, as if a page was pushed. The browser keeps
// what goes up or down, to scroll. A mouse has the arrows.
/** @type {(node: HTMLElement, turn: (count: number) => void) => void} */
function swiped(node, turn) {
  /** @type {PointerEvent | null} */
  let start = null;
  node.addEventListener('pointerdown', (e) => { start = e.isPrimary && e.pointerType !== 'mouse' ? e : null; }); // a second finger zooms the page
  node.addEventListener('pointercancel', () => { start = null; });
  node.addEventListener('pointerup', (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    const [right, down] = [e.clientX - start.clientX, e.clientY - start.clientY];
    start = null;
    if ((globalThis.visualViewport?.scale ?? 1) > 1.01) return; // the page is zoomed in: the finger moves it
    if (Math.abs(right) >= SWIPE && Math.abs(right) > 2 * Math.abs(down)) turn(right > 0 ? -1 : 1);
  });
}

// The tasks under a title of the day, by place as on the screen of what is to do.
/** @type {(lines: PlannedTask[], show: (line: PlannedTask, where: Where) => HTMLElement, pressing?: boolean) => HTMLElement[]} */
const tasks = (lines, show, pressing = false) => placed(lines, ({ task }) => task, (line, where) => show(line, where), { pressing, level: 'h4' });

/** @returns {Node[]} */
export function renderAgenda() {
  const today = localDay();
  const chosen = ui.day ?? today;
  const month = monthOf(chosen);
  const { keeps } = filtered(false);
  // What the filter keeps of a month. What was done still tells the dates of the tasks.
  const shown = (/** @type {string} */ one) => {
    const { days: all, seasons: during } = agenda(store.state, today, one);
    const kept = (/** @type {PlannedTask[]} */ lines) => lines.filter(({ task }) => keeps.task(task));
    return {
      days: new Map([...all].map(([day, { late, problems, noticed, todo, expected, over }]) => [day, {
        late: kept(late), problems: problems.filter(keeps.problem), noticed: noticed.filter(keeps.problem), todo: kept(todo), expected: kept(expected),
        over: over.filter(({ entry, problem }) => (entry ? keeps.entry(entry) : problem && keeps.problem(problem))),
      }])),
      seasons: during.filter(({ line }) => keeps.task(line.task)),
    };
  };
  const { days, seasons } = shown(month);
  // Another month opens on today, or else on its first day with something.
  const turn = (/** @type {number} */ count) => {
    const next = addTo(month, count, 'month');
    const found = shown(next).days;
    choose(found.has(today) ? today : [...found].find(([, lines]) => MARKS.some((mark) => lines[mark].length))?.[0] ?? next);
  };
  const turner = (/** @type {string} */ key, /** @type {string} */ glyph, /** @type {string} */ label, /** @type {number} */ count) => {
    const node = el('button', { type: 'button', className: 'turn', ariaLabel: label, onclick: () => turn(count) }, icon(glyph));
    node.dataset.key = `agenda-${key}`;
    return node;
  };

  const cells = daysOf(month).map((day, i) => {
    const lines = /** @type {AgendaDay} */ (days.get(day));
    const marks = MARKS.filter((mark) => lines[mark].length);
    const node = el('button', { type: 'button', className: `day${day === today ? ' today' : ''}`, tabIndex: day === chosen ? 0 : -1, onclick: () => choose(day), ariaLabel: [formatDay(day), ...marks.map((mark) => COUNTS[mark](lines[mark].length))].join(', ') },
      el('span', { textContent: String(i + 1) }), el('span', { className: 'marks' }, ...marks.map((mark) => el('i', { className: `mark-${mark}` }))));
    node.setAttribute('aria-pressed', String(day === chosen));
    if (day === today) node.setAttribute('aria-current', 'date');
    node.dataset.key = `day-${day}`;
    if (!i) node.style.gridColumnStart = String(((new Date(day).getUTCDay() + 6) % 7) + 1);
    return node;
  });
  const grid = el('div', { className: 'month', onkeydown: (/** @type {KeyboardEvent} */ e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addTo(chosen, step, 'day');
    choose(next);
    $(`[data-key="day-${next}"]`)?.focus();
  } }, ...weekdays().map((name) => el('span', { className: 'weekday', textContent: name, ariaHidden: 'true' })), ...cells);
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', formatMonth(month));

  const lines = /** @type {AgendaDay} */ (days.get(chosen));
  const { late, problems, noticed, todo, expected, over } = lines;
  const nothing = !MARKS.some((mark) => lines[mark].length);
  const title = el('h2', { className: 'section', textContent: chosen === today ? t('agenda.today', formatDay(today)) : formatDay(chosen) });
  const pages = el('div', { className: 'pages' },
    el('div', { className: 'months' }, turner('before', 'previous', t('agenda.before'), -1), el('h2', { textContent: formatMonth(month) }), turner('after', 'next', t('agenda.after'), 1)), grid);
  swiped(pages, turn);
  return [
    pages,
    ...(chosen === today ? [] : [button(t('agenda.back'), () => choose(today), 'quiet wide')]),
    title,
    ...(nothing ? [el('p', { className: 'help', textContent: t('agenda.nothing') })] : []),
    ...(late.length ? [section(t('plan.late'), 'late'), ...tasks(late, taskRow, true)] : []),
    ...(problems.length ? [section(t('problem.title'), 'problems'), ...placed(problems, (problem) => problem, (problem, where) => problemRow(problem, where), { pressing: true, level: 'h4' })] : []),
    ...(noticed.length ? [section(t('agenda.noticedThen'), 'problems'), ...placed(noticed, (problem) => problem, (problem, where) => (problem.solved ? solvedRow(problem, where) : problemRow(problem, where)), { level: 'h4' })] : []),
    ...(todo.length ? [section(t('agenda.toDo')), ...tasks(todo, taskRow)] : []),
    ...(expected.length ? [section(t('agenda.expected')), ...tasks(expected, expectedRow), el('p', { className: 'help', textContent: t('agenda.expectedHelp') })] : []),
    ...(over.length ? [section(t('item.past')), ...placed(over, recordOf, (line, where) => overRow(line, where, false), { level: 'h4' })] : []),
    ...(seasons.length ? [el('h2', { className: 'section', textContent: t('agenda.seasons', formatMonth(month)) }), ...placed(seasons, ({ line }) => line.task, ({ line, expected: later }, where) => (later ? expectedRow(line, where) : taskRow(line, where)))] : []),
  ];
}
