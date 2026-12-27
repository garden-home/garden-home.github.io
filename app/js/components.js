// Building blocks shared by the screens: icons, and rows of a list.
import { el, svg } from './dom.js';

/** @type {Record<string, string>} Drawn on a 24 x 24 grid. */
const PATHS = {
  tasks: 'M9 6h11M9 12h11M9 18h11M3.500 6l1 1 2-2M3.500 12l1 1 2-2M3.500 18l1 1 2-2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  items: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z',
  edit: 'M4 20l1-4L16.500 4.500l3 3L8 19z',
  remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  later: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2',
  check: 'm6 12.500 4 4L18 8',
  down: 'm7 10 5 5 5-5',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  export: 'M12 4v11M8 11l4 4 4-4M5 20h14',
  synced: 'M7 18.500a4.500 4.500 0 0 1-.6-8.960A6 6 0 0 1 18 11a3.800 3.800 0 0 1-.5 7.500zM9.500 14l2 2 3.500-3.500',
  syncing: 'M19.500 9A8 8 0 0 0 5 8M4.500 4v4.500H9M4.500 15A8 8 0 0 0 19 16M19.500 20v-4.500H15',
  offline: 'M7 18.500a4.500 4.500 0 0 1-.6-8.960A6 6 0 0 1 18 11a3.800 3.800 0 0 1-.5 7.500zM4 4l16 16',
  import: 'M12 15V4M8 8l4-4 4 4M5 20h14',
  journal: 'M6 4h12v16H6zM9 8.500h6M9 12h6M9 15.500h3',
  add: 'M12 5v14M5 12h14',
  garden: 'M12 21v-9M12 14C6 14 4 10.500 4 6c5 0 8 3 8 8zM12 17c5 0 8-2.500 8-7-5 0-8 2.500-8 7z',
  house: 'M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6',
  pool: 'M3 17c1.500 1.500 3 1.500 4.500 0s3-1.500 4.500 0 3 1.500 4.500 0 3-1.500 4.500 0M3 21c1.500 1.200 3 1.200 4.500 0s3-1.200 4.500 0 3 1.200 4.500 0 3-1.200 4.500 0M8 14V5.500a2 2 0 0 1 4 0M16 14V5.500a2 2 0 0 1 4 0M8 10h8',
  garage: 'M3 10l9-6 9 6v10H3zM7 20v-7h10v7M7 16.500h10',
  tools: 'M14.500 6a4 4 0 0 1 5-2.500L17 6l1 1 2.500-2.500a4 4 0 0 1-5.500 5L7 17.500 4.500 20 4 19.500 6.500 17z',
  vehicle: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2.500M17 16v2.500M7 14h.01M17 14h.01',
  animal: 'M12 12c-3 0-5 3-5 5a2.500 2.500 0 0 0 3 2.500c1.500-.4 2.500-.4 4 0a2.500 2.500 0 0 0 3-2.500c0-2-2-5-5-5zM5 9.500v1M9 5v1.500M15 5v1.500M19 9.500v1',
  other: 'M5 12h.01M12 12h.01M19 12h.01',
  problem: 'M12 4 3 20h18zM12 10v4.500M12 17v.1',
  next: 'm9 6 6 6-6 6',
  plan: 'M4 4h16v16H4zM4 11h7M11 4v10M11 18v2M15 14h5',
  minus: 'M5 12h14',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  undo: 'M9 5 4 10l5 5M4 10h11a5 5 0 0 1 0 10h-3',
  turn: 'M19 12a7 7 0 1 1-2.500-5.300M17 2.500v4.500h-4.500',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  unlink: 'M13.500 16.500l-1.500 1.500a4 4 0 0 1-5.700-5.700l1.500-1.500M10.500 7.500l1.500-1.500a4 4 0 0 1 5.700 5.700l-1.500 1.500M4 4l16 16',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01',
  ruler: 'M3 15.500 15.500 3 21 8.500 8.500 21zM7 11.500l2 2M10 8.500l3 3M13 5.500l2 2',
  redo: 'M15 5l5 5-5 5M20 10H9a5 5 0 0 0 0 10h3',
  select: 'M6 3l12 9-5.500 1L10 19z',
  room: 'M9 20H4V4h16v16h-5M9 20v-6a6 6 0 0 1 6 6',
  zone: 'M3 19h18M6 19c0-3-1-5-2.500-6M6 19c0-4 .500-7 2.500-9M12 19c0-3-1-5-2-6.500M12 19c0-5 1-8 3.500-10M18 19c0-3-.500-5-1.500-6.500M18 19c0-3 1-5 2.500-6',
  door: 'M4 20h16M7 20V4h10v16M14 12v.500',
  window: 'M5 4h14v16H5zM12 4v16M5 12h14',
  pin: 'M12 21c5-6 7-8.500 7-12a7 7 0 0 0-14 0c0 3.500 2 6 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  back: 'M20 12H5M11 6l-6 6 6 6',
  about: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 11v5M12 8v.01',
  language: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17',
};

/** @param {string} name */
export const icon = (name) => svg(PATHS[name]);

/**
 * @param {string} title
 * @param {string} detail
 */
export const rowText = (title, detail = '') => el('span', { className: 'text' }, el('span', { className: 'name', textContent: title }), detail && el('small', { textContent: detail }));

// A line of a list that opens something.
/**
 * @param {string} glyph
 * @param {string} title
 * @param {() => void} onclick
 * @param {string} detail
 */
export const row = (glyph, title, onclick, detail = '') => el('button', { type: 'button', onclick, className: 'row' }, glyph && icon(glyph), rowText(title, detail), icon('next'));

// A button with an icon above its text.
/**
 * @param {string} name
 * @param {string} text
 * @param {() => void} onclick
 * @param {string} className
 */
export const iconButton = (name, text, onclick, className = '') => el('button', { type: 'button', onclick, className }, icon(name), el('span', { textContent: text }));

/** @param {...Node} rows */
export const group = (...rows) => el('div', { className: 'group' }, ...rows);
