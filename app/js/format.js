// The format of the saved data: reading a file of any version.
import { isDay } from './days.js';
import { AppError } from './errors.js';
import { UNITS } from './records.js';

// Data format number, separate from the app version.
// Only increase it for a breaking change (see AGENTS.md), with a migration below.
export const FORMAT = 1;

// MIGRATIONS[n] converts data from format n to format n + 1.
/** @type {Record<number, (data: any) => any>} */
const MIGRATIONS = {};

/** @param {unknown} v */
const isId = (v) => typeof v === 'string' && v.length > 0;
/** @param {unknown} v */
const isText = (v) => typeof v === 'string';
/** @param {unknown} v */
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && !Number.isNaN(Date.parse(v));
/** @param {unknown} v */
const isMonth = (v) => Number.isInteger(v) && Number(v) >= 1 && Number(v) <= 12;
/** @param {unknown} v */
const isIdOrNull = (v) => v === null || isId(v);
/** @param {any} r */
const isPlaced = (r) => isId(r.areaId) && isIdOrNull(r.itemId);
/** @param {any} r */
const isRecord = (r) => isId(r?.id) && isDate(r.updatedAt) && (r.deletedAt === undefined || isDate(r.deletedAt)) && isText(r.name);

// Validates saved or imported data before it is used. What this version does not know is kept.
// An older format is migrated; a newer one is rejected with the "newerData" error.
/**
 * @param {string} text
 * @returns {Home}
 */
export function parseHome(text) {
  /** @type {() => never} */
  const fail = () => { throw new AppError('invalidData'); };
  /** @type {any} */
  let data;
  try { data = JSON.parse(text); } catch { fail(); }
  if (!Number.isInteger(data?.version) || data.version < 1) fail();
  if (data.version > FORMAT) throw new AppError('newerData');
  try { data = migrate(data); } catch { fail(); }
  if (!Array.isArray(data.areas) || !data.areas.every((/** @type {any} */ a) => isRecord(a) && isText(a.icon))) fail();
  if (!Array.isArray(data.items) || !data.items.every((/** @type {any} */ i) => isRecord(i) && isId(i.areaId) && [i.place, i.notes].every(isText))) fail();
  if (!Array.isArray(data.tasks) || !data.tasks.every((/** @type {any} */ x) => isRecord(x) && isPlaced(x) && isText(x.notes) && isDate(x.createdAt)
    && (x.repeat === null || (Number.isInteger(x.repeat?.every) && x.repeat.every >= 1 && UNITS.includes(x.repeat.unit)))
    && (x.season === null || (isMonth(x.season?.from) && isMonth(x.season.to) && isDay(x.season.since)))
    && (x.due === null || isDay(x.due)) && isIdOrNull(x.dueFrom))) fail();
  if (!Array.isArray(data.entries) || !data.entries.every((/** @type {any} */ e) => isRecord(e) && isPlaced(e) && isIdOrNull(e.taskId)
    && isDay(e.date) && isText(e.comment) && isDate(e.createdAt))) fail();
  if (data.areas.every((/** @type {any} */ a) => a.deletedAt)) fail();
  return data;
}

/**
 * @param {any} data
 * @param {Record<number, (data: any) => any>} migrations
 * @param {number} target
 */
export function migrate(data, migrations = MIGRATIONS, target = FORMAT) {
  let result = data;
  for (let version = data.version; version < target; version++) {
    result = { ...migrations[version](structuredClone(result)), version: version + 1 };
  }
  return result;
}
