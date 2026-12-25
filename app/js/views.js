// What each screen displays.
import { openArea } from './areadialogs.js';
import { group, icon, row, rowText } from './components.js';
import { areaName, store, ui } from './context.js';
import { button, el } from './dom.js';
import { LANGUAGES, language, t } from './i18n.js';
import { areas } from './records.js';
import { VERSION } from './version.js';

const SOURCE = 'https://github.com/garden-home/garden-home.github.io';

/** @type {Record<string, () => Node[]>} */
export const views = { tasks: renderTasks, settings: renderSettings, areas: renderAreas, about: renderAbout };

/** @param {string} title */
const section = (title) => el('h2', { className: 'section', textContent: title });

function renderTasks() {
  return [el('p', { className: 'empty', textContent: t('tasks.empty') })];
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
