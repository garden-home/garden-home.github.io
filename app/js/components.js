// Building blocks shared by the screens: icons, and rows of a list.
import { el, svg } from './dom.js';

/** @type {Record<string, string>} Drawn on a 24 x 24 grid. */
const PATHS = {
  tasks: 'M9 6h11M9 12h11M9 18h11M3.500 6l1 1 2-2M3.500 12l1 1 2-2M3.500 18l1 1 2-2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  next: 'm9 6 6 6-6 6',
  back: 'M20 12H5M11 6l-6 6 6 6',
  about: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 11v5M12 8v.01',
  language: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17',
};

/** @param {string} name */
export const icon = (name) => svg(PATHS[name]);

/** @param {string} title */
export const rowText = (title) => el('span', { className: 'text' }, el('span', { className: 'name', textContent: title }));

// A line of a list that opens something.
/**
 * @param {string} glyph
 * @param {string} title
 * @param {() => void} onclick
 */
export const row = (glyph, title, onclick) => el('button', { type: 'button', onclick, className: 'row' }, icon(glyph), rowText(title), icon('next'));

/** @param {...Node} rows */
export const group = (...rows) => el('div', { className: 'group' }, ...rows);
