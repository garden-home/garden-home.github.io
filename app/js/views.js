// What each screen displays.
import { renderAgenda } from './agendaview.js';
import { openArea } from './areadialogs.js';
import { group, icon, row, rowText } from './components.js';
import { areaName, formatMonth, shownArea, store, syncer, ui, whereabouts } from './context.js';
import { localDay } from './days.js';
import { button, el } from './dom.js';
import { exportBackup, importBackup, openCalendar } from './filedialogs.js';
import { renderGuide } from './guideview.js';
import { openItem, openItemForm } from './itemdialogs.js';
import { LANGUAGES, language, t } from './i18n.js';
import { entryRow } from './journaldialogs.js';
import { plan } from './planning.js';
import { renderDraw, renderPlan } from './planscreens.js';
import { openProblemForm, problemRow, solvedRow } from './problemdialogs.js';
import { areas, arranged, groupOf, iconOf, membersOf, openProblems, past, present, searchItems } from './records.js';
import { ask } from './sheets.js';
import { openSyncForm } from './syncdialogs.js';
import { taskRow } from './taskdialogs.js';
import { areasWithTemplates, openTemplates } from './templatedialog.js';
import { VERSION } from './version.js';
import { openWeather, weatherAdvice, weatherState } from './weatherdialogs.js';

const SOURCE = 'https://github.com/garden-home/garden-home.github.io';

/** @type {Record<string, () => Node[]>} */
export const views = { tasks: renderTasks, items: renderItems, guide: renderGuide, journal: renderJournal, plan: renderPlan, draw: renderDraw, settings: renderSettings, areas: renderAreas, about: renderAbout };

/** @param {string} title */
const section = (title) => el('h2', { className: 'section', textContent: title });

/** @param {PlannedTask} planned */
const taskLine = (planned) => taskRow(planned, whereabouts(planned.task));

function renderTasks() {
  const groups = plan(store.state, localDay(), { areaId: shownArea() });
  const { late, now, coming, later } = groups;
  const problems = openProblems(store.state, { areaId: shownArea() });
  const watched = problems.length ? [el('h2', { className: 'section problems', textContent: t('problem.title') }), group(...problems.map((problem) => problemRow(problem, whereabouts(problem))))] : [];
  const report = button(t('problem.add'), () => openProblemForm(null), 'quiet wide');
  if (!present(store.state.tasks).length) return [...(openProblems(store.state).length ? areaChips() : []), ...weatherAdvice(shownArea()), ...watched, el('p', { className: 'empty', textContent: t('tasks.empty') }), ...(areasWithTemplates().length ? [button(t('template.choose'), openTemplates, 'tonal wide')] : []), report];
  const parts = [];
  if (late.length) parts.push(el('h2', { className: 'section late', textContent: t('plan.late') }), group(...late.map(taskLine)));
  if (now.length) parts.push(section(t('plan.now')), group(...now.map(taskLine)));
  if (!late.length && !now.length && !problems.length) parts.push(el('p', { className: 'empty', textContent: t('plan.free') }));
  if (coming.length) parts.push(section(t('plan.coming')), group(...coming.map(taskLine)));
  if (later.length) {
    const more = el('details', { open: ui.later, ontoggle: () => { ui.later = more.open; } },
      el('summary', { className: 'section' }, t('plan.later', later.length), icon('down')), group(...later.map(taskLine)));
    parts.push(more);
  }
  return [...areaChips(), ...weatherAdvice(shownArea()), ...watched, ...parts, report];
}

// The choice of an area. Useless with a single one.
function areaChips() {
  const all = areas(store.state);
  const shown = shownArea();
  if (all.length === 1) return [];
  /**
   * @param {string | null} id
   * @param {string} text
   */
  const chip = (id, text) => {
    const node = button(text, () => { ui.area = id; ui.refresh(); }, 'chip');
    node.setAttribute('aria-pressed', String(id === shown));
    node.dataset.key = `area-${id}`;
    return node;
  };
  const chips = el('div', { className: 'choices filter' }, chip(null, t('area.all')), ...all.map((area) => chip(area.id, areaName(area))));
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', t('area.filter'));
  return [chips];
}

// What is in a room is under it, and always tells its name, like what is in a group: a search can find it alone.
/** @type {(found: { item: Item, parent: Item | undefined }) => HTMLElement} */
function itemLine({ item, parent }) {
  const line = row(iconOf(store.state, item), item.name, () => openItem(item), [item.gathers && t('group.count', membersOf(store.state, item).length), parent?.name, item.place].filter(Boolean).join(' · '));
  if (parent) line.classList.add('inside');
  return line;
}

function renderItems() {
  const shown = shownArea();
  const addRoom = button(t('room.add'), () => openItemForm(null, { holds: true }), 'quiet wide');
  if (!searchItems(store.state, null).length) return [el('p', { className: 'empty', textContent: t('item.empty') }), addRoom];
  const list = el('div');
  const search = el('input', { type: 'search', className: 'search', value: ui.query, placeholder: t('item.search'), ariaLabel: t('item.search'), oninput: () => { ui.query = search.value; fill(); } });
  search.dataset.key = 'search';
  // A group is a single line, that opens to show its items. A search also finds them.
  const lines = (/** @type {Item[]} */ items) => arranged(store.state, ui.query.trim() ? items : items.filter((item) => !groupOf(store.state, item)));
  // Only the list is drawn again while typing, so that the search keeps the focus.
  const fill = () => {
    const found = areas(store.state).filter((area) => !shown || area.id === shown).map((area) => ({ area, items: searchItems(store.state, area.id, ui.query) })).filter(({ items }) => items.length);
    list.replaceChildren(...(found.length
      ? found.flatMap(({ area, items }) => [section(areaName(area)), group(...lines(items).map(itemLine))])
      : [el('p', { className: 'empty', textContent: t('item.none') })]));
  };
  fill();
  return [search, ...areaChips(), list, button(t('group.add'), () => openItemForm(null, { gathers: true }), 'quiet wide'), addRoom];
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
  return [choices, ...(ui.agenda ? [...areaChips(), ...renderAgenda()] : renderPast())];
}

function renderPast() {
  const shown = shownArea();
  const lines = past(store.state, { areaId: shown });
  if (!lines.length) return [...areaChips(), el('p', { className: 'empty', textContent: shown ? t('journal.none') : t('journal.empty') })];
  const months = [...new Set(lines.map(({ date }) => date.slice(0, 7)))];
  return [...areaChips(), ...months.flatMap((month) => [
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
  return [
    group(areaList, ...(areasWithTemplates().length ? [row('tasks', t('template.title'), openTemplates)] : []), row('calendar', t('calendar.title'), openCalendar), row('weather', t('weather.title'), openWeather, weatherState())),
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
