// Comparing and tidying texts.

// Without capitals nor accents. A space that does not break is like any other: a name that is saved has lost it.
/** @param {string} text */
export const fold = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s/g, ' ').toLowerCase();

// Without useless spaces. For a text on a single line.
/** @param {unknown} text */
export const spaced = (text) => String(text ?? '').trim().replace(/\s+/g, ' ');

/**
 * @param {string} x
 * @param {string} y
 */
export const compare = (x, y) => (x < y ? -1 : Number(x > y));
