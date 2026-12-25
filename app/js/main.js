// Starts the app: language, navigation and redrawing.
import { icon } from './components.js';
import { storage, tried, ui } from './context.js';
import { $, $$ } from './dom.js';
import { isLanguage, language, preferredLanguage, setLanguage, t } from './i18n.js';
import { VERSION } from './version.js';
import { views } from './views.js';

const LANGUAGE_KEY = 'garden-home-language'; // on this device only: each person chooses their own
/** @type {Record<string, () => string>} */
const TITLES = {
  tasks: () => t('tab.tasks'),
  settings: () => t('tab.settings'),
  about: () => t('tab.about'),
};
const INSIDE_SETTINGS = ['about']; // screens opened from the settings, with a "back" button

function render() {
  const inside = INSIDE_SETTINGS.includes(ui.view);
  $('#back').hidden = !inside;
  $('#title').textContent = TITLES[ui.view]();
  for (const tab of $$('nav button')) {
    if (tab.dataset.view === (inside ? 'settings' : ui.view)) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  $('main').replaceChildren(...views[ui.view]());
}

// Translates the fixed parts of index.html, marked with data-i18n attributes.
function translatePage() {
  document.documentElement.lang = language();
  document.title = t('app.name');
  for (const node of $$('[data-i18n]')) node.textContent = t(node.dataset.i18n ?? '');
  for (const node of $$('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel ?? ''));
}

ui.changeLanguage = (code) => {
  setLanguage(code);
  tried(() => storage.setItem(LANGUAGE_KEY, code));
  translatePage();
  render();
  $('main select')?.focus(); // drawn again: the one that had the focus is gone
};
ui.go = (view) => {
  const leaves = INSIDE_SETTINGS.includes(ui.view) && !INSIDE_SETTINGS.includes(view);
  show(view);
  if (leaving) return; // recorded once the browser has gone back
  if (leaves) {
    leaving = true;
    history.back();
  } else record();
};

// The "back" gesture of the phone leaves the screens inside the settings, not the app. They have an entry of their own in the
// browser's history, which is removed when they are left through a tab.
let leaving = false;
function record() {
  if (INSIDE_SETTINGS.includes(ui.view)) history.pushState({ view: ui.view }, '');
  else history.replaceState({ view: ui.view }, '');
}

/** @param {string} view */
function show(view) {
  ui.view = view;
  render();
  scrollTo(0, 0);
}

for (const tab of $$('nav button')) {
  const view = tab.dataset.view ?? 'tasks';
  tab.prepend(icon(view));
  tab.onclick = () => ui.go(view);
}
$('#back').append(icon('back'));
$('#back').onclick = () => history.back();
addEventListener('popstate', (e) => {
  if (leaving) {
    leaving = false;
    record();
    return;
  }
  show(e.state?.view ?? 'tasks');
});

const savedLanguage = storage.getItem(LANGUAGE_KEY);
setLanguage(savedLanguage && isLanguage(savedLanguage) ? savedLanguage : preferredLanguage(navigator.languages));
$('#version').textContent = `Version ${VERSION}`;
history.replaceState({ view: ui.view }, '');
translatePage();
render();

navigator.serviceWorker?.register('sw.js');
navigator.storage?.persist?.();
