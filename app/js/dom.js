// Small helpers to build the page.
/**
 * An element that is always present, such as those of index.html.
 * @param {string} selector
 * @returns {any}
 */
export const $ = (selector) => document.querySelector(selector);

/**
 * @param {string} selector
 * @returns {NodeListOf<HTMLElement>}
 */
export const $$ = (selector) => document.querySelectorAll(selector);

// Creates an element. User input always goes through textContent, never innerHTML.
/**
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag
 * @param {ElementProperties} props
 * @param {...(Node | string | false | null | undefined | "")} children the empty ones are left out
 * @returns {HTMLElementTagNameMap[T]}
 */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(.../** @type {(Node | string)[]} */ (children.filter(Boolean)));
  return node;
}

// A drawing on a 24 x 24 grid. It is decorative: the text next to it says the same.
/** @param {string} path */
export function svg(path) {
  return draw('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, draw('path', { d: path }));
}

// Creates an element of a drawing.
/**
 * @param {string} tag
 * @param {Record<string, string | number>} attributes
 * @param {...(Node | string | false | null | undefined | "")} children the empty ones are left out
 */
export function draw(tag, attributes = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(.../** @type {(Node | string)[]} */ (children.filter(Boolean)));
  return node;
}

/**
 * @param {string} text
 * @param {() => void} onclick
 * @param {string} className
 */
export const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });

/** @param {...Node} content */
export function showDialog(...content) {
  const dialog = $('dialog');
  dialog.replaceChildren(el('div', { className: 'sheet' }, ...content));
  // What a screen reader announces: the title, or the question.
  dialog.setAttribute('aria-label', dialog.querySelector('h2, .message')?.textContent ?? '');
  if (!dialog.open) dialog.showModal();
}

export const closeDialog = () => $('dialog').close();

// A short message at the bottom of the screen, above the open dialog if there is one.
/** @type {ReturnType<typeof setTimeout> | undefined} */
let hiding;
/**
 * @param {string} text
 * @param {{ text: string, run: () => void } | null} action a button at its end
 */
export function toast(text, action = null) {
  $('#toast')?.remove();
  clearTimeout(hiding);
  const node = el('div', { id: 'toast', onclick: () => node.remove() }, el('span', { textContent: text }), action && button(action.text, action.run));
  node.setAttribute('role', 'alert');
  const dialog = $('dialog');
  (dialog.open ? dialog : document.body).append(node);
  hiding = setTimeout(() => node.remove(), 8000);
}
