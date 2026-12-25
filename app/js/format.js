// The format of the saved data: reading a file of any version.
import { AppError } from './errors.js';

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
