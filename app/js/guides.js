// The entries of the maintenance guide as the person has them: those of the app, changed or not, and those that were added.
import { AppError } from './errors.js';
import { GUIDE, SECTIONS } from './guide.js';
import { erase, find } from './model.js';
import { ITEM_ICONS, membersOf, newId, now, present, stamp, UNITS } from './records.js';
import { spaced } from './text.js';

export const OTHER = 'other'; // the section of an added entry whose own one is not known

// The tasks of the app that the records without "known" cannot know: those that came with it, in version 0.15. Later ones need nothing here.
const CAME_WITH_KNOWN = ['poolWater', 'poolSkimmers', 'poolClean', 'poolSafety'];

const isOriginal = (/** @type {string} */ id) => Object.hasOwn(GUIDE, id);
const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// The tasks of an entry. Of a task of the app, only what was changed is saved: the rest follows the app. "periods" are the months that were changed.
/** @type {(id: string, tasks: GuideTask[], periods?: GuideRecord['periods']) => CardTask[]} */
const tasksOf = (id, tasks, periods = {}) => tasks.flatMap(({ id: taskId, name, repeat, season }) => /** @type {CardTask[]} */ ((() => {
  const base = isOriginal(id) ? GUIDE[id].tasks.find((task) => task.id === taskId) : undefined;
  if (!base && !name) return []; // a task of another version
  const ownMonths = Object.hasOwn(periods, taskId);
  const months = ownMonths ? periods[taskId] : base?.months;
  const limits = { months: months ?? undefined, ...(ownMonths && { ownMonths }) };
  if (base && repeat === undefined && season === undefined) return [{ ...base, ...limits, name, repeat: base.repeat ?? null, season: base.season ?? null, state: name || ownMonths ? 'changed' : null }];
  return [{ id: taskId, name, repeat: repeat ?? null, season: season ?? null, ...limits, fixed: true, state: base ? 'changed' : 'added', ...(base?.noted && { noted: base.noted }), ...(base?.later && { later: base.later }) }];
})()));

// The tasks that the app added to an entry since the person changed it: those that the person removed were known.
/** @type {(record: GuideRecord) => GuideTask[]} */
const newTasks = ({ id, known, tasks }) => GUIDE[id].tasks.filter((task) => !tasks.some((one) => one.id === task.id) && (known ? !known.includes(task.id) : CAME_WITH_KNOWN.includes(task.id)))
  .map((task) => ({ id: task.id, name: '' }));

// All the entries, in the order of the sections. A record without a name, that is not about an entry of the app, is about one of a newer version.
/** @type {(home: Home) => Card[]} */
export function cardsOf(home) {
  const records = new Map(present(home.guides ?? []).map((record) => [record.id, record]));
  const originals = Object.entries(SECTIONS).flatMap(([section, ids]) => ids.map((id) => {
    const record = records.get(id);
    const { icon, noted, tender, thirsty, tasks } = GUIDE[id];
    return { id, section, icon, own: false, changed: Boolean(record), name: '', words: '', note: record?.note, noted: Boolean(noted), tender: Boolean(tender), thirsty: Boolean(thirsty), tasks: tasksOf(id, record ? [...record.tasks, ...newTasks(record)] : tasks.map((task) => ({ id: task.id, name: '' })), record?.periods) };
  }));
  const added = [...records.values()].filter(({ id, name }) => name && !isOriginal(id)).map(({ id, name, section = OTHER, icon = '', words = '', note, tender = false, thirsty = false, tasks, periods }) => ({
    id, section: Object.hasOwn(SECTIONS, section) ? section : OTHER, icon: ITEM_ICONS.includes(icon) ? icon : 'other', own: true, changed: false, name, words, note, noted: false, tender, thirsty, tasks: tasksOf(id, tasks, periods),
  }));
  return [...originals, ...added];
}

// How many items have each entry. A group whose items have the same one is not counted on top of them.
/** @type {(home: Home) => Map<string, number>} */
export function usesOf(home) {
  /** @type {Map<string, number>} */
  const uses = new Map();
  for (const item of present(home.items)) {
    if (item.guide && !membersOf(home, item).some(({ guide }) => guide === item.guide)) uses.set(item.guide, (uses.get(item.guide) ?? 0) + 1);
  }
  return uses;
}

/** @param {{ name: string, repeat: Repeat | null, season: Season | null, months?: Season | null }} task */
function checkTask({ repeat, season, months }) {
  if (repeat && !(UNITS.includes(repeat.unit) && Number.isInteger(repeat.every) && repeat.every >= 1 && repeat.every <= 999)) throw new AppError('repeatInvalid');
  for (const period of [season, months]) if (period && ![period.from, period.to].every((month) => Number.isInteger(month) && month >= 1 && month <= 12)) throw new AppError('repeatInvalid');
}

// Changes an entry, or adds one without an id. Returns its id. An entry of the app that is as it was is no longer a changed one.
// An empty name of a task of the app, or no note, stands for those of the app, in the language of each device.
// The months of a repetition are apart from its task: a version that does not know them then keeps them. Without any told, they stay as they were.
/**
 * @param {Home} home
 * @param {string | null} id
 * @param {{ name?: string, words?: string, section?: string, icon?: string, note?: string, tender?: boolean, thirsty?: boolean, tasks: { id?: string, name: string, repeat: Repeat | null, season: Season | null, months?: Season | null }[] }} fields
 */
export function saveCard(home, id, { name = '', words = '', section = OTHER, icon = '', note, tender, thirsty, tasks }) {
  const original = id !== null && isOriginal(id);
  if (!original && !spaced(name)) throw new AppError('nameRequired');
  if (!tasks.length) throw new AppError('guideTasks');
  const base = original ? GUIDE[id].tasks : [];
  const records = home.guides ?? [];
  const known = id === null ? undefined : records.find((record) => record.id === id);
  const former = known && !known.deletedAt ? known : undefined;
  /** @type {NonNullable<GuideRecord['periods']>} */
  const periods = {};
  const next = tasks.map((task) => {
    checkTask(task);
    const usual = base.find((one) => one.id === task.id);
    const text = spaced(task.name);
    if (!usual && !text) throw new AppError('nameRequired');
    const kept = usual && same(usual.repeat, task.repeat) && same(usual.season, task.season);
    const taskId = task.id ?? newId();
    if (task.months === undefined) {
      if (former?.periods && Object.hasOwn(former.periods, taskId)) periods[taskId] = former.periods[taskId];
    } else if (!same(usual?.months, task.months)) periods[taskId] = task.months;
    return /** @type {GuideTask} */ ({ id: taskId, name: text, ...(!kept && { repeat: task.repeat, season: task.season }) });
  });
  // What a newer version saved, and is not shown here, stays: its tasks, its section and its icon.
  const unknown = (former?.tasks ?? []).filter((task) => !next.some((one) => one.id === task.id) && !tasksOf(former?.id ?? '', [task]).length);
  next.push(...unknown);
  for (const task of unknown) if (former?.periods && Object.hasOwn(former.periods, task.id)) periods[task.id] = former.periods[task.id];
  const newer = (/** @type {string | undefined} */ value, /** @type {string[]} */ all) => (value && !all.includes(value) ? value : undefined);
  if (section === OTHER) section = newer(former?.section, Object.keys(SECTIONS)) ?? section;
  if (!icon) icon = newer(former?.icon, ITEM_ICONS) ?? icon;
  if (id !== null && !original && (!known || known.deletedAt)) throw new AppError('notFound');
  if (original && note === undefined && !Object.keys(periods).length && same(next, base.map((task) => ({ id: task.id, name: '' })))) {
    if (known && !known.deletedAt) erase(known);
    return id;
  }
  /** @type {GuideRecord} */
  const record = known ?? { id: id ?? newId(), name: '', tasks: [], updatedAt: now() };
  Object.assign(record, { name: original ? '' : spaced(name), tasks: next, ...(original && { known: [...new Set([...record.known ?? [], ...base.map((task) => task.id)])] }) });
  if (Object.keys(periods).length) record.periods = periods;
  else delete record.periods;
  const texts = { note: note?.trim(), ...(!original && { words: spaced(words), section, icon }) };
  for (const [key, value] of Object.entries(texts)) {
    if (value === undefined) delete record[/** @type {'note'} */ (key)];
    else record[/** @type {'note'} */ (key)] = value;
  }
  // What the weather can harm is only told of an entry that was added: the app knows it for its own ones.
  if (!original) {
    for (const [key, value] of /** @type {['tender' | 'thirsty', boolean | undefined][]} */ ([['tender', tender], ['thirsty', thirsty]])) {
      if (value) record[key] = true;
      else if (value === false) delete record[key];
    }
  }
  delete record.deletedAt;
  if (known) stamp(record);
  else home.guides = [...records, record];
  return record.id;
}

// An entry of the app is then as it was, and an added one is gone. The items that had it stay, with their tasks.
/** @type {(home: Home, id: string) => void} */
export const removeCard = (home, id) => erase(find(home.guides ?? [], id));
