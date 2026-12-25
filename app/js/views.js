// What each screen displays.
import { openArea } from './areadialogs.js';
import { group, icon, row, rowText } from './components.js';
import { areaName, shownArea, store, ui } from './context.js';
import { button, el } from './dom.js';
import { openItem } from './itemdialogs.js';
import { LANGUAGES, language, t } from './i18n.js';
import { areas, searchItems } from './records.js';
import { VERSION } from './version.js';

const SOURCE = 'https://github.com/garden-home/garden-home.github.io';

/** @type {Record<string, () => Node[]>} */
export const views = { tasks: renderTasks, items: renderItems, settings: renderSettings, areas: renderAreas, about: renderAbout };

/** @param {string} title */
const section = (title) => el('h2', { className: 'section', textContent: title });

function renderTasks() {
  return [el('p', { className: 'empty', textContent: t('tasks.empty') })];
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

function renderItems() {
  const shown = shownArea();
  if (!searchItems(store.state, null).length) return [el('p', { className: 'empty', textContent: t('item.empty') })];
  const list = el('div');
  const search = el('input', { type: 'search', className: 'search', value: ui.query, placeholder: t('item.search'), ariaLabel: t('item.search'), oninput: () => { ui.query = search.value; fill(); } });
  search.dataset.key = 'search';
  // Only the list is drawn again while typing, so that the search keeps the focus.
  const fill = () => {
    const found = areas(store.state).filter((area) => !shown || area.id === shown).map((area) => ({ area, items: searchItems(store.state, area.id, ui.query) })).filter(({ items }) => items.length);
    list.replaceChildren(...(found.length
      ? found.flatMap(({ area, items }) => [section(areaName(area)), group(...items.map((item) => row(area.icon, item.name, () => openItem(item), item.place)))])
      : [el('p', { className: 'empty', textContent: t('item.none') })]));
  };
  fill();
  return [search, ...areaChips(), list];
}

function renderSettings() {
  const languages = el('select', { onchange: () => ui.changeLanguage(languages.value) },
    ...Object.entries(LANGUAGES).map(([code, name]) => el('option', { value: code, textContent: name, selected: code === language() })));
  const about = row('about', t('tab.about'), () => ui.go('about'));
  about.dataset.view = 'about';
  const areaList = row('house', t('area.title'), () => ui.go('areas'), areas(store.state).map(areaName).join(', '));
  areaList.dataset.view = 'areas';
  return [group(areaList), group(el('label', { className: 'row' }, icon('language'), rowText(t('settings.language')), languages), about)];
}

function renderAreas() {
  return [
    el('p', { className: 'help', textContent: t('area.help') }),
    group(...areas(store.state).map((area) => row(area.icon, areaName(area), () => openArea(area)))),
    button(t('area.add'), () => openArea(null), 'tonal wide'),
  ];
}

function renderAbout() {
  /**
   * @param {string} text
   * @param {string} path
   */
  const link = (text, path) => el('a', { className: 'row', href: SOURCE + path, target: '_blank', rel: 'noopener' }, rowText(text), icon('next'));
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
