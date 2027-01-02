// What each screen displays.
import { renderAgenda } from './agendaview.js';
import { openArea } from './areadialogs.js';
import { chip, group, icon, row, rowText } from './components.js';
import { areaName, formatMonth, shownArea, store, syncer, ui, whereabouts } from './context.js';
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
import { areas, openProblems, past, present } from './records.js';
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

// The lines of a part of the screen, by place. An area is only told when there are several: the lines do not say again what their title does.
/**
 * @template T
 * @param {T[]} lines
 * @param {(line: T) => Task | Problem} recordOf
 * @param {(line: T, about: string) => HTMLElement} show
 * @param {boolean} pressing
 */
function placed(lines, recordOf, show, pressing) {
  const alone = areas(store.state).length === 1 || Boolean(shownArea());
  return group(...byPlace(store.state, lines, recordOf, pressing).flatMap(({ area, around, lines: here }) => {
    const title = [!alone && areaName(area), around?.name].filter(Boolean).join(' · ');
    return [...(title ? [el('h3', { className: 'place', textContent: title })] : []), ...here.map((line) => show(line, whereabouts(recordOf(line), [area.id, around?.id ?? ''])))];
  }));
}
/** @type {(lines: PlannedTask[], pressing?: boolean) => HTMLElement} */
const placedTasks = (lines, pressing = false) => placed(lines, ({ task }) => task, (line, about) => taskRow(line, about), pressing);

function renderTasks() {
  const { active, keeps } = filtered();
  const { late, now, coming, later } = plan({ ...store.state, tasks: store.state.tasks.filter(keeps.task) }, localDay());
  const problems = openProblems(store.state).filter(keeps.problem);
  const chips = filterBar(true, true, chip('slot', false, openSlot, icon('later'), t('slot.open')));
  const watched = problems.length ? [el('h2', { className: 'section problems', textContent: t('problem.title') }), placed(problems, (problem) => problem, (problem, about) => problemRow(problem, about), true)] : [];
  const report = button(t('problem.add'), () => openProblemForm(null), 'quiet wide');
  if (!present(store.state.tasks).length) return [...(openProblems(store.state).length ? chips : []), ...weatherAdvice(shownArea()), ...watched, el('p', { className: 'empty', textContent: t('tasks.empty') }), ...(areasWithTemplates().length ? [button(t('template.choose'), openTemplates, 'tonal wide')] : []), report];
  const parts = [];
  if (late.length) parts.push(el('h2', { className: 'section late', textContent: t('plan.late') }), placedTasks(late, true));
  if (now.length) parts.push(section(t('plan.now')), placedTasks(now));
  if (!late.length && !now.length && !problems.length) parts.push(el('p', { className: 'empty', textContent: active ? t('filter.nothing') : t('plan.free') }));
  if (coming.length) parts.push(section(t('plan.coming')), placedTasks(coming));
  if (later.length) {
    const more = el('details', { open: ui.later, ontoggle: () => { ui.later = more.open; } },
      el('summary', { className: 'section' }, t('plan.later', later.length), icon('down')), placedTasks(later));
    parts.push(more);
  }
  return [...chips, ...weatherAdvice(shownArea()), ...watched, ...parts, report];
}

// The same tab shows what was done, or a month with what is to do too.
function renderJournal() {
  const choice = (/** @type {boolean} */ agenda, /** @type {string} */ text) => {
    const node = button(text, () => { ui.agenda = agenda; ui.day = null; ui.refresh(); }, 'chip');
    node.setAttribute('aria-pressed', String(ui.agenda === agenda));
    node.dataset.key = `journal-${agenda ? 'agenda' : 'list'}`;
    return node;
  };
  const choices = el('div', { className: 'choices filter' }, choice(false, t('agenda.list')), choice(true, t('agenda.title')));
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', t('agenda.view'));
  return [choices, ...(ui.agenda ? [...filterBar(false), ...renderAgenda()] : renderPast())];
}

function renderPast() {
  const { active, keeps } = filtered(false);
  const lines = past(store.state).filter(({ entry, problem }) => (entry ? keeps.entry(entry) : problem && keeps.problem(problem)));
  if (!lines.length) return [...filterBar(false), el('p', { className: 'empty', textContent: active ? t('filter.nothing') : t('journal.empty') })];
  const months = [...new Set(lines.map(({ date }) => date.slice(0, 7)))];
  return [...filterBar(false), ...months.flatMap((month) => [
    section(formatMonth(`${month}-01`)),
    group(...lines.filter(({ date }) => date.startsWith(month)).flatMap(({ entry, problem }) => {
      if (problem) return [solvedRow(problem, whereabouts(problem))];
      return entry ? [entryRow(entry, whereabouts(entry))] : [];
    })),
  ])];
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
