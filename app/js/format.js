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
/** @param {any} v */
const isRepeat = (v) => v === null || (Number.isInteger(v?.every) && v.every >= 1 && UNITS.includes(v.unit));
/** @param {unknown} v */
const isIdOrNull = (v) => v === null || isId(v);
// A door, a window or a wall. An unknown kind is accepted.
/** @param {any} r */
const isLocated = ({ kind, part }) => (kind === undefined || isId(kind))
  && (part === undefined || (isId(part?.id) && (part.side === undefined ? part.at === undefined : Number.isInteger(part.side) && part.side >= 0 && isNumber(part.at) && part.at >= 0 && part.at <= 1)));
/** @param {any} r */
const isPlaced = (r) => isId(r.areaId) && isIdOrNull(r.itemId) && isLocated(r) && [r.forId, r.byId].every((id) => id === undefined || isId(id));
/** @param {any} r */
const isRecord = (r) => isId(r?.id) && isDate(r.updatedAt) && (r.deletedAt === undefined || isDate(r.deletedAt)) && isText(r.name);

/** @param {unknown} v */
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
/** @param {any} r */
const isSpot = (r) => isId(r?.levelId) && isNumber(r.x) && isNumber(r.y);
// The plan of the home. An unknown kind of shape or opening is accepted: a newer version may have added it.
/** @param {any} p */
const isPlan = (p) => ['levels', 'shapes', 'openings'].every((key) => Array.isArray(p?.[key]))
  && p.levels.every((/** @type {any} */ l) => isRecord(l) && (l.floor === null || Number.isInteger(l.floor)))
  && p.shapes.every((/** @type {any} */ s) => isRecord(s) && isId(s.levelId) && isId(s.kind) && (s.group === undefined || isId(s.group)) && (s.height === undefined || isNumber(s.height)) && (s.roof === undefined || (isId(s.roof?.form) && isNumber(s.roof.slope) && Number.isInteger(s.roof.side))) && Array.isArray(s.points) && s.points.length >= 3
    && s.points.every((/** @type {any} */ point) => Array.isArray(point) && point.length === 2 && point.every(isNumber)))
  && p.openings.every((/** @type {any} */ o) => isRecord({ name: '', ...o }) && isSpot(o) && isId(o.kind) && (o.style === undefined || isId(o.style)) && isNumber(o.angle) && isNumber(o.width) && o.width > 0
    && [o.height, o.depth].every((size) => size === undefined || (isNumber(size) && size > 0))
    && (o.bends === undefined || (Array.isArray(o.bends) && o.bends.length > 0 && o.bends.every((/** @type {any} */ point) => Array.isArray(point) && point.length === 2 && point.every(isNumber)))));

// An unknown action or priority is accepted too.
/** @param {any} p */
const isProblem = (p) => isRecord(p) && isPlaced(p) && isText(p.notes) && isId(p.action) && isId(p.priority) && isDay(p.since) && (p.solved === null || isDay(p.solved))
  && isDate(p.createdAt) && (p.spot === undefined || isSpot(p.spot));

// The id is also the name of a file.
/** @param {any} p */
const isPhoto = (p) => isRecord({ name: '', ...p }) && /^[\w-]{1,64}$/.test(p.id) && isId(p.about) && [p.width, p.height].every((size) => Number.isInteger(size) && size > 0) && isDate(p.createdAt);

// Someone who looks after the home, or from outside.
/** @param {any} p */
const isPerson = (p) => isRecord(p) && [undefined, true, false].includes(p.outside) && (p.trade === undefined || isText(p.trade));

/** @param {any} v the months of the tasks, by their id */
const isPeriods = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((period) => period === null || (isMonth(period?.from) && isMonth(period.to)));

// An entry of the guide. An unknown section or icon is accepted.
/** @param {any} g */
const isGuide = (g) => isRecord(g) && [g.words, g.section, g.icon, g.note].every((value) => value === undefined || isText(value)) && [g.tender, g.thirsty].every((value) => [undefined, true, false].includes(value)) && (g.periods === undefined || isPeriods(g.periods)) && (g.known === undefined || (Array.isArray(g.known) && g.known.every(isId))) && Array.isArray(g.tasks)
  && g.tasks.every((/** @type {any} */ x) => isId(x?.id) && isText(x.name) && (x.repeat === undefined || isRepeat(x.repeat)) && (x.season === undefined || x.season === null || (isMonth(x.season.from) && isMonth(x.season.to))));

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
  if (!Array.isArray(data.items) || !data.items.every((/** @type {any} */ i) => isRecord(i) && isId(i.areaId) && [i.place, i.notes].every(isText)
    && (i.spot === undefined || isSpot(i.spot)) && isLocated({ part: i.part }) && [i.icon, i.guide, i.insideId, i.shapeId, i.groupId, i.heldIn].every((value) => value === undefined || isId(value)) && [i.holds, i.gathers].every((value) => [undefined, true, false].includes(value)))) fail();
  if (!Array.isArray(data.tasks) || !data.tasks.every((/** @type {any} */ x) => isRecord(x) && isPlaced(x) && isText(x.notes) && isDate(x.createdAt)
    && isRepeat(x.repeat)
    && (x.season === null || (isMonth(x.season?.from) && isMonth(x.season.to) && isDay(x.season.since)))
    && (x.months === undefined || (isMonth(x.months?.from) && isMonth(x.months.to)))
    && (x.due === null || isDay(x.due)) && isIdOrNull(x.dueFrom)
    && (x.duration === undefined || (Number.isInteger(x.duration) && x.duration > 0)))) fail();
  if (!Array.isArray(data.entries) || !data.entries.every((/** @type {any} */ e) => isRecord(e) && isPlaced(e) && isIdOrNull(e.taskId)
    && isDay(e.date) && isText(e.comment) && isDate(e.createdAt)
    && (e.partOf === undefined || isId(e.partOf)) && (e.round === undefined || (Number.isInteger(e.round) && e.round >= 0)) && [undefined, true, false].includes(e.skipped) && (e.season === undefined || Number.isInteger(e.season))
    && [e.doneIds, e.leftIds].every((ids) => ids === undefined || (Array.isArray(ids) && ids.every(isId))))) fail();
  if (data.plan !== undefined && !isPlan(data.plan)) fail();
  if (data.problems !== undefined && !(Array.isArray(data.problems) && data.problems.every(isProblem))) fail();
  if (data.guides !== undefined && !(Array.isArray(data.guides) && data.guides.every(isGuide))) fail();
  if (data.people !== undefined && !(Array.isArray(data.people) && data.people.every(isPerson))) fail();
  if (data.photos !== undefined && !(Array.isArray(data.photos) && data.photos.every(isPhoto))) fail();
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
