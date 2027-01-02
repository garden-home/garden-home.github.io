// What every dialog is made of: its title, its buttons, a form, a question, a message.
import { icon } from './components.js';
import { tried } from './context.js';
import { button, closeDialog, el, showDialog } from './dom.js';
import { t } from './i18n.js';

// "glyph" is the icon of what it is about.
/** @type {(title: string, detail?: string, glyph?: string) => HTMLElement} */
export const heading = (title, detail = '', glyph = '') => el('hgroup', { className: glyph && 'titled' }, glyph && icon(glyph), el('h2', { textContent: title }), detail && el('p', { textContent: detail }));

/**
 * @param {string} label
 * @param {HTMLElement} input
 */
export const field = (label, input) => el('label', { className: 'field' }, label, input);

// A form in a dialog. "save" receives the fields by name: if it fails, the reason is shown and the form stays. "after" comes once it is closed.
// "cancel" leaves it without saving.
/**
 * @param {string} title
 * @param {(Node | false | null)[]} fields
 * @param {(values: Record<string, string>) => void} save
 * @param {() => void} after
 * @param {string} confirm
 * @param {() => void} cancel
 */
export function openForm(title, fields, save, after = () => {}, confirm = t('common.save'), cancel = closeDialog) {
  /** @type {HTMLFormElement} */
  const form = el('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const values = /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form)));
      if (!tried(() => save(values))) return;
      closeDialog();
      after();
    },
  },
  heading(title), ...fields,
  el('div', { className: 'actions' }, button(t('common.cancel'), cancel, 'quiet'), el('button', { textContent: confirm, className: 'primary' })));
  showDialog(form);
}

// Asks before doing something. "action" runs only if the person confirms.
/**
 * @param {string} question
 * @param {string} confirm
 * @param {() => void} action
 */
export function ask(question, confirm, action) {
  showDialog(
    el('p', { className: 'message', textContent: question }),
    el('div', { className: 'actions' },
      button(t('common.cancel'), closeDialog, 'quiet'),
      button(confirm, () => { closeDialog(); action(); }, 'danger')),
  );
}

/** @param {string} text */
export function openMessage(text) {
  showDialog(el('p', { className: 'message', textContent: text }), el('div', { className: 'actions' }, button(t('common.close'), closeDialog, 'primary')));
}

/** @param {[string, string][]} rows those without a value are left out */
export const terms = (rows) => el('dl', {}, ...rows.filter(([, value]) => value)
  .map(([term, value]) => el('div', {}, el('dt', { textContent: term }), el('dd', { textContent: value }))));
