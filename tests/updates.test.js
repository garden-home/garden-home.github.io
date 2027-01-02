// Bringing the tasks up to date with the guide.
import { parseHome } from '../app/js/format.js';
import { FORMER, GUIDE, RENAMED } from '../app/js/guide.js';
import { completeTask, datesKey, saveItem, saveTask, skipTask } from '../app/js/model.js';
import { createHome } from '../app/js/records.js';
import { TEMPLATES } from '../app/js/templates.js';
import { outdated, undoUpdate, updateTasks } from '../app/js/updates.js';
import { equal, test } from './harness.js';

const TODAY = '2026-07-01';
const WEEK = { every: 1, unit: 'week' };
const SUMMER = { from: 5, to: 10 };
const wanted = (id, name, more = {}) => ({ id, name, names: [name], repeat: WEEK, season: null, months: SUMMER, formerDates: [{ repeat: WEEK, season: null }], formerNames: [], ...more });
const skim = wanted('skim', 'Skim');
const feed = wanted('feed', 'Feed', { formerDates: [{ repeat: null, season: { from: 4, to: 4 } }], names: ['Feed', 'Start feeding'], formerNames: ['Start feeding'] });
/** A home with an item, and how to add tasks to it. */
function pool() {
  const home = createHome();
  const itemId = saveItem(home, null, { areaId: 'garden', name: 'Pool', notes: '' });
  const add = (name, more = {}) => saveTask(home, null, { areaId: 'garden', itemId, name, notes: 'Mine', repeat: WEEK, season: null, due: null, ...more }, '2026-01-01');
  return { home, itemId, add, list: (tasks = [skim, feed]) => outdated(home, [{ areaId: 'garden', itemId, tasks }]) };
}
const short = (list) => list.map(({ task, next, asBefore }) => [task.name, next.name, asBefore]);

await test('a task is out of date unless it is as its entry tells, and the choices of the person are told apart', () => {
  const { home, add, list } = pool();
  equal(list(), []); // a task that the item does not have is not missing
  add('skim');
  add('Skim', { months: SUMMER });
  add('Skim', { repeat: { every: 2, unit: 'week' } });
  add('Skim', { months: { from: 6, to: 9 } });
  add('Start feeding', { repeat: null, season: { from: 4, to: 4 } });
  add('Start feeding', { months: SUMMER });
  add('Other');
  completeTask(home, add('Skim', { repeat: null }), TODAY); // to do once, and over
  equal(short(list()), [['skim', 'skim', true], ['Skim', 'Skim', false], ['Skim', 'Skim', false], ['Start feeding', 'Feed', true], ['Start feeding', 'Feed', true]]);
  equal(short(list([{ ...skim, formerDates: undefined, formerNames: undefined }])).map(([, , asBefore]) => asBefore), [false, false, false]);
});
await test('the task of a group is found once, from its items, and the usual ones of an area without an item', () => {
  const { home, itemId } = pool();
  const group = saveItem(home, null, { areaId: 'garden', name: 'Pools', notes: '', gathers: true });
  const members = ['Large', 'Small'].map((name) => saveItem(home, null, { areaId: 'garden', name, notes: '', groupId: group }));
  const fields = { areaId: 'garden', name: 'Skim', notes: '', repeat: WEEK, season: null, due: null };
  saveTask(home, null, { ...fields, itemId: group }, TODAY);
  const ofMembers = members.map((id) => ({ areaId: 'garden', itemId: id, tasks: [skim] }));
  equal(outdated(home, ofMembers).length, 1);
  // Right for one of them, it is left alone, in any order.
  const right = { areaId: 'garden', itemId: group, tasks: [{ ...skim, months: undefined }] };
  equal([outdated(home, [right, ...ofMembers]), outdated(home, [...ofMembers, right])], [[], []]);
  saveTask(home, null, { ...fields, itemId }, TODAY);
  saveTask(home, null, { ...fields, itemId: null }, TODAY);
  equal(outdated(home, [{ areaId: 'garden', itemId: null, tasks: [skim] }]).map(({ task }) => task.itemId), [null]);
});
await test('an update only changes the dates, and is undone with what was skipped', () => {
  const { home, add, list } = pool();
  const one = add('Skim', { due: '2026-06-20', duration: 25 });
  const other = add('Start feeding', { repeat: null, season: { from: 4, to: 4 } });
  const done = completeTask(home, one, '2026-06-28');
  const skipped = skipTask(home, other, '2026-04-10');
  const before = structuredClone(home);
  const former = updateTasks(home, list(), TODAY);
  equal(home.tasks.map(({ name, notes, repeat, season, months, duration }) => [name, notes, repeat, season, months, duration]), [['Skim', 'Mine', WEEK, null, SUMMER, 25], ['Feed', 'Mine', WEEK, null, SUMMER, undefined]]);
  equal([list(), home.entries.map(({ id }) => id)], [[], [done, skipped]]);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  const later = structuredClone(home);
  undoUpdate(home, former);
  const sorted = (records) => records.map((record) => Object.fromEntries(Object.entries({ ...record, updatedAt: '' }).sort()));
  equal([sorted(home.tasks), sorted(home.entries)], [sorted(before.tasks), sorted(before.entries)]);
  equal(home.tasks.every(({ updatedAt }, i) => updatedAt > later.tasks[i].updatedAt), true); // so that the other devices follow
  // One that was changed meanwhile keeps its change.
  saveTask(later, one, { ...later.tasks[0], name: 'Skimmers' }, TODAY);
  undoUpdate(later, former);
  equal(later.tasks.map(({ name }) => name), ['Skimmers', 'Start feeding']);
});
await test('the former dates are those of a task that exists, and are not its dates any more', () => {
  const all = new Map([...Object.values(GUIDE).flatMap(({ tasks }) => tasks), ...Object.values(TEMPLATES).flat()].map((task) => [task.id, task]));
  const key = ({ repeat = null, season = null, months }) => datesKey({ repeat, season, months });
  for (const [id, dates] of Object.entries(FORMER)) equal([id, all.has(id), dates.length > 0, dates.some((one) => key(one) === key(all.get(id)))], [id, true, true, false]);
  equal(RENAMED.filter((id) => !all.has(id)), []);
});
