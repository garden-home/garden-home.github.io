// What each screen displays.
import { renderAgenda } from './agendaview.js';
import { openArea } from './areadialogs.js';
import { chip, group, icon, row, rowText } from './components.js';
import { areaName, durationOf, formatDayOfMonth, formatMinutes, formatMonth, shownArea, store, syncer, ui, whereOf } from './context.js';
import { localDay } from './days.js';
import { button, el } from './dom.js';
import { exportBackup, importBackup, openCalendar } from './filedialogs.js';
import { renderGuide } from './guideview.js';
import { filterBar, filtered } from './filterbar.js';
import { renderItems } from './itemlist.js';
import { LANGUAGES, language, t } from './i18n.js';
import { entryRow } from './journaldialogs.js';
import { peopleOf } from './people.js';
import { renderPeople } from './peopledialogs.js';
import { byPlace } from './places.js';
import { plan } from './planning.js';
import { renderDraw, renderPlan } from './planscreens.js';
import { openProblemForm, problemRow, solvedRow } from './problemdialogs.js';
import { areas, iconOf, openProblems, past, present } from './records.js';
import { ask } from './sheets.js';
import { openSlot } from './slotdialogs.js';
import { openSyncForm } from './syncdialogs.js';
import { taskRow } from './taskdialogs.js';
import { areasWithTemplates, openTemplates } from './templatedialog.js';
import { VERSION } from './version.js';
import { openWeather, weatherAdvice, weatherState } from './weatherdialogs.js';

const SOURCE = 'https://github.com/garden-home/garden-home.github.io';

/** @type {Record<string, () => Node[]>} */
export const views = { tasks: renderTasks, items: renderItems, guide: renderGuide, journal: renderJournal, plan: renderPlan, draw: renderDraw, settings: renderSettings, areas: renderAreas, people: renderPeople, about: renderAbout };

/** @param {string} title */
const section = (title) => el('h2', { className: 'section', textContent: title });

// The lines of a part of the screen, by place: a title, then its own card. An area is only told when there are several: the lines do not say again what their title does.
/**
 * @template T
 * @param {T[]} lines
 * @param {(line: T) => Task | Problem} recordOf
 * @param {(line: T, where: Where) => HTMLElement} show
 * @param {boolean} pressing
 */
function placed(lines, recordOf, show, pressing) {
  const alone = areas(store.state).length === 1 || Boolean(shownArea());
  return byPlace(store.state, lines, recordOf, pressing).flatMap(({ area, around, lines: here }, i) => {
    // Under another title, what is only in the area would look like a part of it.
    const title = [(!alone || (i > 0 && !around)) && areaName(area), around?.name].filter(Boolean).join(' · ');
    return [...(title ? [el('h3', { className: 'place' }, icon(around ? iconOf(store.state, around) : area.icon), title)] : []), group(...here.map((line) => show(line, whereOf(recordOf(line), [area.id, around?.id ?? '']))))];
  });
}
/** @type {(lines: PlannedTask[], pressing?: boolean) => HTMLElement[]} */
const placedTasks = (lines, pressing = false) => placed(lines, ({ task }) => task, (line, where) => taskRow(line, where), pressing);

/** @type {(text: string, count: number, className?: string) => HTMLElement} a title, with how many lines it has */
function counted(text, count, className = '') {
  const node = el('h2', { className: `section ${className}`, textContent: text });
  node.dataset.count = String(count);
  return node;
}

// What is not to do yet: folded, and still so once the screen is drawn again.
/** @type {(key: 'coming' | 'later', text: string, lines: PlannedTask[]) => HTMLElement[]} */
function folded(key, text, lines) {
  if (!lines.length) return [];
  const more = el('details', { open: ui[key], ontoggle: () => { ui[key] = more.open; } }, el('summary', { className: 'section' }, text, icon('down')), ...placedTasks(lines));
  return [more];
}

// The day at a glance: how many problems and tasks, and about how long it all takes. What has no known duration is not counted.
/** @type {(problems: Problem[], late: PlannedTask[], now: PlannedTask[]) => HTMLElement[]} */
function summary(problems, late, now) {
  const minutes = [...late, ...now].reduce((sum, { task }) => sum + (durationOf(task) ?? 0), 0);
  const tiles = [
    { value: problems.length, shown: String(problems.length), text: t('tasks.problems', problems.length), className: 'problems' },
    { value: late.length, shown: String(late.length), text: t('tasks.late'), className: 'late' },
    { value: now.length, shown: String(now.length), text: t('tasks.now'), className: '' },
    { value: minutes, shown: formatMinutes(minutes), text: t('tasks.time'), className: '' },
  ].filter(({ value }) => value);
  return tiles.length ? [el('div', { className: 'summary' }, ...tiles.map(({ shown, text, className }) => el('div', { className }, el('strong', { textContent: shown }), ' ', el('span', { textContent: text }))))] : [];
}

function renderTasks() {
  const { active, keeps } = filtered();
  const { late, now, coming, later } = plan({ ...store.state, tasks: store.state.tasks.filter(keeps.task) }, localDay());
  const problems = openProblems(store.state).filter(keeps.problem);
  const chips = filterBar(true, true);
  // Not among the filters, which it would look like.
  const slot = el('button', { type: 'button', className: 'tonal wide with-icon', onclick: openSlot }, icon('later'), t('slot.open'));
  slot.dataset.key = 'slot';
  const watched = problems.length ? [counted(t('problem.title'), problems.length, 'problems'), ...placed(problems, (problem) => problem, (problem, where) => problemRow(problem, where), true)] : [];
  const report = button(t('problem.add'), () => openProblemForm(null), 'quiet wide');
  if (!present(store.state.tasks).length) return [...(openProblems(store.state).length ? chips : []), ...weatherAdvice(shownArea()), ...watched, el('p', { className: 'empty', textContent: t('tasks.empty') }), ...(areasWithTemplates().length ? [button(t('template.choose'), openTemplates, 'tonal wide')] : []), report];
  return [
    ...chips, ...summary(problems, late, now), slot, ...weatherAdvice(shownArea()), ...watched,
    ...(late.length ? [counted(t('plan.late'), late.length, 'late'), ...placedTasks(late, true)] : []),
    ...(now.length ? [counted(t('plan.now'), now.length), ...placedTasks(now)] : []),
    ...(late.length || now.length || problems.length ? [] : [el('p', { className: 'empty', textContent: active ? t('filter.nothing') : t('plan.free') })]),
    ...folded('coming', t('plan.soon', coming.length), coming), ...folded('later', t('plan.later', later.length), later), report,
  ];
}

// The same tab shows what was done, or a month with what is to do too. The choice is beside the filter, and looks like the one of the plan.
function renderJournal() {
  const choice = (/** @type {boolean} */ agenda, /** @type {string} */ text) => chip(`journal-${agenda ? 'agenda' : 'list'}`, ui.agenda === agenda, () => { ui.agenda = agenda; ui.day = null; ui.refresh(); }, text);
  const choices = el('div', { className: 'views', ariaLabel: t('agenda.view') }, choice(false, t('agenda.list')), choice(true, t('agenda.title')));
  choices.setAttribute('role', 'group');
  return [el('div', { className: 'finder' }, ...filterBar(false), choices), ...(ui.agenda ? renderAgenda() : renderPast())];
}

// By month, then by day: a date is told once, above what was done that day.
function renderPast() {
  const today = localDay();
  const { active, keeps } = filtered(false);
  const lines = past(store.state).filter(({ entry, problem }) => (entry ? keeps.entry(entry) : problem && keeps.problem(problem)));
  if (!lines.length) return [el('p', { className: 'empty', textContent: active ? t('filter.nothing') : t('journal.empty') })];
  const days = [...new Set(lines.map(({ date }) => date))];
  return days.flatMap((day, i) => [
    ...(days[i - 1]?.slice(0, 7) === day.slice(0, 7) ? [] : [el('h2', { className: 'section month-title', textContent: formatMonth(day) })]),
    el('h3', { className: 'day-title', textContent: formatDayOfMonth(day, today) }),
    group(...lines.filter(({ date }) => date === day).flatMap(({ entry, problem }) => {
      if (problem) return [solvedRow(problem, whereOf(problem), false)];
      return entry ? [entryRow(entry, whereOf(entry), false)] : [];
    })),
  ]);
}

/**
 * @param {string} text
 * @param {string} path
 */
const link = (text, path) => el('a', { className: 'row', href: SOURCE + path, target: '_blank', rel: 'noopener' }, rowText(text), icon('next'));

function renderSettings() {
  const languages = el('select', { onchange: () => ui.changeLanguage(languages.value) },
    ...Object.entries(LANGUAGES).map(([code, name]) => el('option', { value: code, textContent: name, selected: code === language() })));
  const about = row('about', t('tab.about'), () => ui.go('about'));
  about.dataset.view = 'about';
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importBackup });
  const areaList = row('house', t('area.title'), () => ui.go('areas'), areas(store.state).map(areaName).join(', '));
  areaList.dataset.view = 'areas';
  const people = row('person', t('person.title'), () => ui.go('people'), peopleOf(store.state).map(({ name }) => name).join(', '));
  people.dataset.view = 'people';
  return [
    group(areaList, people, ...(areasWithTemplates().length ? [row('tasks', t('template.title'), openTemplates)] : []), row('calendar', t('calendar.title'), openCalendar), row('weather', t('weather.title'), openWeather, weatherState())),
    group(el('label', { className: 'row' }, icon('language'), rowText(t('settings.language')), languages)),
    group(
      row('synced', t('sync.title'), openSyncForm, syncer.config?.repo ?? t('sync.off')),
      syncer.config ? row('offline', t('sync.stop'), () => ask(t('sync.confirmStop'), t('sync.stop'), () => { syncer.stop(); ui.refresh(); })) : link(t('sync.howTo'), '/blob/main/docs/synchronization.md')),
    group(row('export', t('backup.export'), exportBackup, syncer.config ? '' : t('backup.exportHelp')), row('import', t('backup.import'), () => file.click()), file),
    group(about),
  ];
}

function renderAreas() {
  return [
    el('p', { className: 'help', textContent: t('area.help') }),
    group(...areas(store.state).map((area) => row(area.icon, areaName(area), () => openArea(area)))),
    button(t('area.add'), () => openArea(null), 'tonal wide'),
  ];
}

function renderAbout() {
  return [
    el('p', { textContent: t('about.intro', VERSION) }),
    section(t('about.license')),
    el('p', { textContent: t('about.licenseText') }),
    section(t('about.data')),
    el('p', { textContent: t('about.dataText') }),
    section(t('about.ai')),
    el('p', { textContent: t('about.aiText') }),
    section(t('about.links')),
    group(
      link(t('about.licenseLink'), '/blob/main/LICENSE'),
      link(t('about.releasesLink'), '/releases'),
      link(t('about.sourceLink'), ''),
      link(t('about.issuesLink'), '/issues')),
  ];
}
