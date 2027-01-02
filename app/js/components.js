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
  guide: 'M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13',
  journal: 'M6 4h12v16H6zM9 8.500h6M9 12h6M9 15.500h3',
  add: 'M12 5v14M5 12h14',
  garden: 'M12 21v-9M12 14C6 14 4 10.500 4 6c5 0 8 3 8 8zM12 17c5 0 8-2.500 8-7-5 0-8 2.500-8 7z',
  person: 'M12 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM5 20c0-4 3-6 7-6s7 2 7 6',
  house: 'M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6',
  pool: 'M3 17c1.500 1.500 3 1.500 4.500 0s3-1.500 4.500 0 3 1.500 4.500 0 3-1.500 4.500 0M3 21c1.500 1.200 3 1.200 4.500 0s3-1.200 4.500 0 3 1.200 4.500 0 3-1.200 4.500 0M8 14V5.500a2 2 0 0 1 4 0M16 14V5.500a2 2 0 0 1 4 0M8 10h8',
  garage: 'M3 10l9-6 9 6v10H3zM7 20v-7h10v7M7 16.500h10',
  tools: 'M14.500 6a4 4 0 0 1 5-2.500L17 6l1 1 2.500-2.500a4 4 0 0 1-5.500 5L7 17.500 4.500 20 4 19.500 6.500 17z',
  vehicle: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2.500M17 16v2.500M7 14h.01M17 14h.01',
  animal: 'M12 12c-3 0-5 3-5 5a2.500 2.500 0 0 0 3 2.500c1.500-.4 2.500-.4 4 0a2.500 2.500 0 0 0 3-2.500c0-2-2-5-5-5zM5 9.500v1M9 5v1.500M15 5v1.500M19 9.500v1',
  tree: 'M12 21V10M12 15l3-2.500M6 10a6 6 0 1 0 12 0 6 6 0 0 0-12 0z',
  hedge: 'M4 20V10a4 4 0 0 1 8 0 4 4 0 0 1 8 0v10zM8 14v.01M12 16.500v.01M16 14v.01',
  flower: 'M12 21v-7M7 4l2.500 2.500L12 3.500l2.500 3L17 4v5a5 5 0 0 1-10 0zM12 20c-3 0-5-1.500-5.500-4.500M12 20c3 0 5-1.500 5.500-4.500',
  watering: 'M5 10h9v10H5zM14 17l6-8M18 7l3.500 3.500M6.500 10a3 3 0 0 1 6 0',
  mower: 'M4 12h10l2 5H4zM15 14.500 20 5h2M7 21a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM14 21a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z',
  tap: 'M4 8h9a5 5 0 0 1 5 5v1h-4v-1a1 1 0 0 0-1-1H4zM9 8V4.500M6 4.500h6M16 18v.01M16 21v.01',
  boiler: 'M6 3h12v15H6zM9 18v3M15 18v3M12 14a2.500 2.500 0 0 0 2.500-2.500c0-2-2.500-4.500-2.500-4.500s-2.500 2.500-2.500 4.500A2.500 2.500 0 0 0 12 14z',
  radiator: 'M4 6h16v11H4zM8 6v11M12 6v11M16 6v11M6 17v3M18 17v3',
  stove: 'M12 21a6 6 0 0 0 6-6c0-4-3-5.500-4-11-3 2-4 4.500-4 7-1-.500-1.500-1.500-1.500-2.500C7 10 6 12.500 6 15a6 6 0 0 0 6 6z',
  fan: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 12c-1-2.500-.500-4.500 1.500-5.500M12 12c2.700-.400 4.200.800 4.500 3M12 12c-1.700 2.100-3.700 2.500-5.500 1.200',
  lamp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.600.500 1 1.300 1 2.100h5c0-.800.400-1.600 1-2.100A6 6 0 0 0 12 3z',
  socket: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM9 11v2M15 11v2',
  alarm: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10.500 21h3',
  toilet: 'M6 3h5v8H6zM5 11h14a6 6 0 0 1-6 6H9zM9 17v4h6v-4.500',
  shower: 'M5 21V6a3 3 0 0 1 6 0v1M7.500 11a3.500 3.500 0 0 1 7 0zM8 14.500v.01M11 14.500v.01M14 14.500v.01M8 18v.01M11 18v.01M14 18v.01',
  toothbrush: 'M3 20 14 9M14 9l3.500 3.500 3.500-3.500L17.500 5.500zM15 6.500l-1.500-1.500M17 4.500 15.500 3',
  towel: 'M3 5h18M6 5v14h12V5M6 15.500h12',
  bed: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7.500 9.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  bath: 'M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2',
  appliance: 'M5 3h14v18H5zM5 7h14M8 5h.010M12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  shed: 'M3 11l9-7 9 7M5 9.500V20h14V9.500M9 20v-8h6v8M9 12l6 8M15 12l-6 8',
  roof: 'M3 16 8 7h8l5 9zM6.500 10h11M4.800 13h14.400M12 7v3M9 10v3M15 10v3M12 13v3',
  gutter: 'M3 5h18v2.500a2.500 2.500 0 0 1-2.500 2.500H3zM6 10v10M9.500 10v10M5 15h5.500M16 14v.01M16 17v.01M16 20v.01',
  sauna: 'M4 13h16v3H4zM6 16v4M18 16v4M8 10c-1.500-1.500 1.500-3 0-5M12 10c-1.500-1.500 1.500-3 0-5M16 10c-1.500-1.500 1.500-3 0-5',
  other: 'M5 12h.01M12 12h.01M19 12h.01',
  problem: 'M12 4 3 20h18zM12 10v4.500M12 17v.1',
  next: 'm9 6 6 6-6 6',
  previous: 'm15 6-6 6 6 6',
  skipped: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM6.500 17.500l11-11',
  weather: 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400',
  frost: 'M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500',
  plan: 'M4 4h16v16H4zM4 11h7M11 4v10M11 18v2M15 14h5',
  minus: 'M5 12h14',
  close: 'M7 7l10 10M17 7L7 17',
  filter: 'M4 6h16M7 12h10M10 18h4',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  undo: 'M9 5 4 10l5 5M4 10h11a5 5 0 0 1 0 10h-3',
  turn: 'M19 12a7 7 0 1 1-2.500-5.300M17 2.500v4.500h-4.500',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  unlink: 'M13.500 16.500l-1.500 1.500a4 4 0 0 1-5.700-5.700l1.500-1.500M10.500 7.500l1.500-1.500a4 4 0 0 1 5.700 5.700l-1.500 1.500M4 4l16 16',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01',
  camera: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  ruler: 'M3 15.500 15.500 3 21 8.500 8.500 21zM7 11.500l2 2M10 8.500l3 3M13 5.500l2 2',
  redo: 'M15 5l5 5-5 5M20 10H9a5 5 0 0 0 0 10h3',
  select: 'M6 3l12 9-5.500 1L10 19z',
  room: 'M9 20H4V4h16v16h-5M9 20v-6a6 6 0 0 1 6 6',
  zone: 'M3 19h18M6 19c0-3-1-5-2.500-6M6 19c0-4 .500-7 2.500-9M12 19c0-3-1-5-2-6.500M12 19c0-5 1-8 3.500-10M18 19c0-3-.500-5-1.500-6.500M18 19c0-3 1-5 2.500-6',
  shutter: 'M5 4h14v16H5zM5 8h14M5 12h14M5 16h14',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3M12 14.500v2',
  wall: 'M4 5h16v14H4zM4 9.700h16M4 14.300h16M12 5v4.700M8 9.700v4.600M16 9.700v4.600M12 14.300V19',
  gate: 'M4 20V5M20 20V5M4 8c4 0 6 1.500 8 3 2-1.500 4-3 8-3M4 18h16M8 9v9M12 11v7M16 9v9',
  fence: 'M6 20V7l2-2 2 2v13M14 20V7l2-2 2 2v13M3 10h18M3 16h18',
  door: 'M4 20h16M7 20V4h10v16M14 12v.500',
  window: 'M5 4h14v16H5zM12 4v16M5 12h14',
  pin: 'M12 21c5-6 7-8.500 7-12a7 7 0 0 0-14 0c0 3.500 2 6 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  back: 'M20 12H5M11 6l-6 6 6 6',
  about: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 11v5M12 8v.01',
  language: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17',
};

/** @param {string} name */
export const icon = (name) => svg(PATHS[name]);

// The name of a line, and under it where it is and the rest. The area stands out, and the icon of the item is just before its name.
/** @type {(title: string, detail?: string, where?: Where) => HTMLElement} */
export const rowText = (title, detail = '', { glyph, area } = {}) => el('span', { className: 'text' }, el('span', { className: 'name', textContent: title }),
  (area || detail) && el('small', {}, area && el('span', { className: 'area' }, icon(area.icon), area.name), area && detail && ' ', detail && glyph && icon(glyph), detail));

// A line of a list that opens something. Its icon is at its start, and not again before the name of the item.
/**
 * @param {string} glyph
 * @param {string} title
 * @param {() => void} onclick
 * @param {string} detail
 * @param {Where} where
 */
export const row = (glyph, title, onclick, detail = '', where = {}) => el('button', { type: 'button', onclick, className: 'row' }, glyph && icon(glyph), rowText(title, detail, { area: where.area }), icon('next'));

// What is at the end of a line: short marks one under the other, such as a date, then a person. "label" says a mark in full.
/** @type {(marks: (Mark | null | undefined)[], person?: string) => HTMLElement | ''} */
export function lineEnd(marks, person = '') {
  const pills = marks.flatMap((mark) => {
    if (!mark?.text) return [];
    const pill = el('span', { className: `mark ${mark.look ?? ''}`.trim(), textContent: mark.text });
    if (mark.label && mark.label !== mark.text) {
      pill.setAttribute('role', 'img');
      pill.ariaLabel = mark.label;
    }
    return [pill];
  });
  return pills.length || person ? el('span', { className: 'ends' }, ...pills, person && el('span', { className: 'mark who' }, icon('person'), person)) : '';
}

// A line of what is to do, which opens it: its name and where it is, then how soon it is and who it is for.
/** @type {(title: string, onclick: () => void, detail: string, where: Where, person: string, mark: Mark | null) => HTMLButtonElement} */
export const dueRow = (title, onclick, detail, where, person, mark) => el('button', { type: 'button', onclick, className: 'row' }, rowText(title, detail, where), lineEnd([mark], person));

// A line of what is over, which opens it: when, and who did it. The icon of its item, if it is not told around, takes the place of "glyph". What was noted comes under the rest.
/** @type {(glyph: string, title: string, onclick: () => void, detail: string, where: Where, person: string, mark: Mark | null, comment?: string) => HTMLButtonElement} */
export function pastRow(glyph, title, onclick, detail, where, person, mark, comment = '') {
  const text = rowText(title, detail, { area: where.area });
  if (comment) text.append(el('small', { className: 'comment', textContent: comment }));
  return el('button', { type: 'button', onclick, className: 'row' }, icon(where.glyph || glyph), text, lineEnd([mark], person));
}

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

// A line of choices, with its name for a screen reader.
/** @param {string} text */
export const chipsNamed = (text, /** @type {Node[]} */ ...chips) => {
  const node = el('div', { className: 'choices bar', ariaLabel: text }, ...chips);
  node.setAttribute('role', 'group');
  return node;
};
// "key" gives the focus back once the screen is drawn again.
/** @type {(key: string, pressed: boolean, onclick: () => void, ...content: (Node | string | false)[]) => HTMLButtonElement} */
export const chip = (key, pressed, onclick, ...content) => {
  const node = el('button', { type: 'button', className: 'chip', onclick }, ...content);
  node.setAttribute('aria-pressed', String(pressed));
  node.dataset.key = key;
  return node;
};
