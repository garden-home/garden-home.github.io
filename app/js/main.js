// Starts the app: language, navigation and redrawing.
import { icon } from './components.js';
import { errorText, formatTime, storage, store, syncer, tried, ui, weather } from './context.js';
import { $, $$, closeDialog, el } from './dom.js';
import { codeOf } from './errors.js';
import { isLanguage, language, preferredLanguage, setLanguage, t } from './i18n.js';
import { openCardForm } from './guideview.js';
import { openItemForm } from './itemdialogs.js';
import { hasPlan } from './itemlist.js';
import { openEntryForm } from './journaldialogs.js';
import { forgetPhotos } from './photodialogs.js';
import { openPart } from './plandialogs.js';
import { forgetPictures } from './planscreens.js';
import { ask, openMessage } from './sheets.js';
import { KEY } from './store.js';
import { openTaskForm } from './taskdialogs.js';
import { VERSION } from './version.js';
import { views } from './views.js';

const LANGUAGE_KEY = 'garden-home-language'; // on this device only: each person chooses their own
/** @type {Record<string, () => string>} */
const TITLES = {
  tasks: () => t('tab.tasks'),
  items: () => t('tab.plan'),
  guide: () => t('tab.guide'),
  journal: () => t('tab.journal'),
  plan: () => t('tab.plan'),
  draw: () => t('drawing.edit'),
  settings: () => t('tab.settings'),
  areas: () => t('area.title'),
  people: () => t('person.title'),
  about: () => t('tab.about'),
};
/** @type {Record<string, string>} Screens opened from another one, with a "back" button, and the tab they belong to. */
const INSIDE = { areas: 'settings', people: 'settings', about: 'settings', draw: 'plan' };
let onPlan = 'plan'; // what the tab of the plan shows: the plan, or the list of the items

// What the button of a screen adds.
/** @type {Record<string, [string, () => void]>} */
const ADD = { tasks: ['task.add', () => openTaskForm(null)], items: ['item.add', () => openItemForm(null)], guide: ['card.add', () => openCardForm(null)], journal: ['journal.add', () => openEntryForm(null)] };

let waiting = false; // whether something received is not on screen yet
function render() {
  waiting = false;
  if (['plan', 'draw'].includes(ui.view) && !hasPlan()) ui.view = 'items'; // nothing is drawn yet, or any more
  const active = /** @type {any} */ (document.activeElement);
  const focused = active?.dataset.key;
  const typedAt = active?.selectionStart; // only in the search
  const tabShown = INSIDE[ui.view] ?? (ui.view === 'items' ? 'plan' : ui.view);
  document.body.dataset.view = ui.view;
  $('#back').hidden = !INSIDE[ui.view];
  $('#title').textContent = TITLES[ui.view]();
  for (const tab of $$('nav button')) {
    if (tab.dataset.view === tabShown) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  $('#version').hidden = tabShown !== 'settings';
  const add = ADD[ui.view];
  $('#add').hidden = !add;
  if (add) $('#add').setAttribute('aria-label', t(add[0]));
  $('main').replaceChildren(...views[ui.view]());
  if (focused) $(`[data-key="${CSS.escape(focused)}"]`)?.focus();
  if (focused && typeof typedAt === 'number') $(`[data-key="${CSS.escape(focused)}"]`)?.setSelectionRange?.(typedAt, typedAt);
  renderSync();
}

const mustUpdate = () => codeOf(store.problem) === 'newerData' || codeOf(syncer.error) === 'newerShared';

// At the top of every screen: a cloud, or what prevents synchronization.
function renderSync() {
  const node = $('#sync');
  node.hidden = !syncer.config;
  const [glyph, text, problem] = syncState();
  node.className = [problem && 'problem', syncer.running && 'running'].filter(Boolean).join(' ');
  node.replaceChildren(icon(glyph), el('span', { textContent: text }));
}
/** @returns {[string, string, boolean]} */
function syncState() {
  if (syncer.running) return ['syncing', t('sync.running'), false];
  if (mustUpdate()) return ['problem', t('sync.update'), true];
  if (codeOf(syncer.error) === 'unreachable') return ['offline', t('sync.offline'), true];
  if (store.blocked || syncer.error) return ['problem', t('sync.failed'), true];
  return ['synced', syncer.last ? t('sync.done', formatTime(syncer.last)) : t('sync.now'), false];
}

// Translates the fixed parts of index.html, marked with data-i18n attributes.
function translatePage() {
  document.documentElement.lang = language();
  document.title = t('app.name');
  for (const node of $$('[data-i18n]')) node.textContent = t(node.dataset.i18n ?? '');
  for (const node of $$('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel ?? ''));
}

ui.refresh = render;
ui.showPart = openPart;
ui.changeLanguage = (code) => {
  setLanguage(code);
  tried(() => storage.setItem(LANGUAGE_KEY, code));
  translatePage();
  render();
  $('main select')?.focus(); // drawn again: the one that had the focus is gone
};
ui.go = (view) => {
  const leaves = Boolean(INSIDE[ui.view] && !INSIDE[view]);
  show(view);
  if (leaving) return; // recorded once the browser has gone back
  if (leaves) {
    leaving = true;
    history.back();
  } else record();
};

// The "back" gesture of the phone leaves the screens inside another one, not the app. They have an entry of their own in the
// browser's history, which is removed when they are left through a tab.
let leaving = false;
function record() {
  if (INSIDE[ui.view]) history.pushState({ view: ui.view }, '');
  else history.replaceState({ view: ui.view }, '');
}

/** @param {string} view */
function show(view) {
  if (view === 'plan' || view === 'items') onPlan = view;
  ui.view = view;
  render();
  scrollTo(0, 0);
}

for (const tab of $$('nav button')) {
  const view = tab.dataset.view ?? 'tasks';
  tab.prepend(icon(view));
  tab.onclick = () => ui.go(view === 'plan' ? onPlan : view);
}
$('#add').append(icon('add'));
$('#add').onclick = () => ADD[ui.view][1]();
$('#back').append(icon('back'));
$('#back').onclick = () => history.back();
addEventListener('popstate', (e) => {
  if (leaving) {
    leaving = false;
    record();
    return;
  }
  closeDialog();
  show(e.state?.view ?? 'tasks');
});

const savedLanguage = storage.getItem(LANGUAGE_KEY);
setLanguage(savedLanguage && isLanguage(savedLanguage) ? savedLanguage : preferredLanguage(navigator.languages));
$('#version').textContent = `Version ${VERSION}`;
history.replaceState({ view: ui.view }, '');
translatePage();
render();

// What comes from another device waits until no finger is on the screen: drawing it again would drop what is being moved, or a tap.
const fingers = new Set();
addEventListener('pointerdown', ({ pointerId }) => fingers.add(pointerId), true);
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (e) => {
    fingers.delete(/** @type {PointerEvent} */ (e).pointerId);
    if (waiting) setTimeout(() => { if (waiting && !fingers.size) render(); }, 300); // after the click that follows a tap
  }, true);
}
store.subscribe((origin) => {
  if (origin === 'sync' && fingers.size) waiting = true;
  else render();
});

// The weather arrives while something else is being done: it waits like what comes from another device, and for the end of a dialog.
weather.subscribe(() => {
  if (fingers.size || $('dialog').open) waiting = true;
  else if (ui.view === 'tasks' || ui.view === 'settings') render();
});

$('#sync').onclick = () => {
  const problem = store.blocked ? store.problem : syncer.error;
  if (mustUpdate()) {
    ask(t('sync.confirmReload', errorText(problem)), t('sync.reload'), () => location.reload());
    return;
  }
  if (problem) openMessage(errorText(problem));
  syncer.run();
};
syncer.subscribe(renderSync);
addEventListener('online', () => syncer.schedule());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncer.schedule(); void weather.refresh(); } });
// The day can have changed since the app was last looked at.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('dialog').open) render(); });
// Another tab has changed the data. What is open here could be about something deleted there.
addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  if (!$('dialog form')) closeDialog();
  store.reload();
});
if (store.problem) openMessage(errorText(store.problem));
syncer.schedule();
void weather.refresh();
void forgetPictures();
void forgetPhotos();

// A tap beside a dialog closes it, except a form: what has been typed would be lost.
$('dialog').onclick = (/** @type {MouseEvent} */ e) => {
  if (e.target === $('dialog') && !$('dialog form')) closeDialog();
};
// A closed dialog leaves nothing behind.
$('dialog').addEventListener('close', () => { if ($('dialog').open) return; $('dialog').replaceChildren(); if (waiting && !fingers.size) render(); });
// The keyboard of an iPhone covers the page instead of resizing it: the open dialog is told what remains visible.
function followKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  document.body.classList.toggle('zoomed', view.scale > 1.01);
  if (view.scale > 1.01) return; // zoomed in: what is hidden is not the keyboard
  const { style } = document.documentElement;
  style.setProperty('--visible', `${view.height}px`);
  style.setProperty('--keyboard', `${Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px`);
}
window.visualViewport?.addEventListener('resize', () => {
  followKeyboard();
  const field = document.activeElement;
  if (field?.closest('dialog form')) field.scrollIntoView({ block: 'nearest' });
});
window.visualViewport?.addEventListener('scroll', followKeyboard);

navigator.serviceWorker?.register('sw.js');
// Firefox can forget a page opened at the very moment the worker becomes active: the page then asks for it.
navigator.serviceWorker?.ready.then(({ active }) => { if (!navigator.serviceWorker.controller) active?.postMessage('claim'); });
navigator.storage?.persist?.();
