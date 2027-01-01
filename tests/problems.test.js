// The problems and points to watch.
import { deleteLevel, GROUND, OUTSIDE, pinOf, place, problemsOn, restore, snapshot, startPlan } from '../app/js/drawing.js';
import { completeTask, deleteArea, deleteItem, saveArea, saveEntry, saveItem, saveTask } from '../app/js/model.js';
import { deleteProblem, saveProblem, solveProblem } from '../app/js/problems.js';
import { createHome, openProblems, PART_TRADES, past, TRADES } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const TODAY = '2026-12-20';
const LEAK = { areaId: 'garden', itemId: null, name: 'Fuite', notes: '', action: 'repair', priority: 'normal', since: '2026-12-18' };
const names = (home, only) => openProblems(home, only).map(({ name }) => name);
const add = (home, fields = {}) => saveProblem(home, null, { ...LEAK, ...fields }, TODAY);

await test('a problem is reported, changed, solved, open again and deleted', () => {
  const home = createHome();
  equal([home.problems, names(home)], [undefined, []]);
  const id = add(home, { name: ' Petite  fuite ', notes: ' Au raccord ' });
  const { createdAt, updatedAt, ...saved } = home.problems[0];
  equal(saved, { id, ...LEAK, name: 'Petite fuite', notes: 'Au raccord', solved: null });
  saveProblem(home, id, { ...LEAK, priority: 'high', solved: TODAY }, TODAY);
  equal([home.problems[0].priority, home.problems[0].solved, home.problems[0].updatedAt > updatedAt, home.problems[0].createdAt], ['high', null, true, createdAt]);
  solveProblem(home, id, TODAY);
  equal([names(home), past(home).map(({ date, problem }) => [date, problem.name])], [[], [[TODAY, 'Fuite']]]);
  saveProblem(home, id, LEAK, TODAY);
  equal(home.problems[0].solved, TODAY);
  saveProblem(home, id, { ...LEAK, solved: '2026-12-19' }, TODAY);
  equal(home.problems[0].solved, '2026-12-19');
  solveProblem(home, id, null);
  equal([names(home), past(home)], [['Fuite'], []]);
  solveProblem(home, id, '2026-12-01');
  equal(home.problems[0].solved, LEAK.since);
  deleteProblem(home, id);
  equal([names(home), past(home)], [[], []]);
  throws(() => solveProblem(home, id, TODAY), 'notFound');
  const other = add(home, {});
  throws(() => solveProblem(home, other, '2099-01-01', '', TODAY), 'dateFuture');
  throws(() => solveProblem(home, other, '', '', TODAY), 'dateInvalid');
  equal(home.problems.at(-1).solved, null);
});
await test('a problem needs a name, a subject and dates that make sense', () => {
  const home = createHome();
  for (const [fields, code] of [[{ name: ' ' }, 'nameRequired'], [{ areaId: 'gone' }, 'areaRequired'], [{ itemId: 'gone' }, 'notFound'], [{ since: '' }, 'dateInvalid'], [{ since: '2026-12-21' }, 'dateFuture']]) throws(() => add(home, fields), code);
  const id = add(home);
  solveProblem(home, id, TODAY);
  for (const [solved, code] of [['2026-12-17', 'solvedBefore'], ['2026-12-21', 'dateFuture'], ['', 'dateInvalid']]) throws(() => saveProblem(home, id, { ...LEAK, solved }, TODAY), code);
});
await test('the action and the priority of a newer version stay, unknown ones are not added', () => {
  const home = createHome();
  const id = add(home, { action: 'new', priority: 'new' });
  const chosen = () => [home.problems[0].action, home.problems[0].priority];
  equal(chosen(), ['repair', 'normal']);
  Object.assign(home.problems[0], { action: 'new', priority: 'new' });
  saveProblem(home, id, { ...LEAK, action: 'new', priority: 'new' }, TODAY);
  equal(chosen(), ['new', 'new']);
});
await test('the open problems are sorted by priority, whatever has to be done, then the oldest first', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  for (const [name, priority, since, areaId, action] of [['a', 'low', '2026-01-01', 'garden', 'repair'], ['b', 'normal', '2026-12-02', pool, 'repair'], ['c', 'normal', '2026-12-01', 'garden', 'watch'], ['d', 'high', '2026-12-03', pool, 'watch']]) add(home, { name, action, priority, since, areaId });
  equal([names(home), names(home, { areaId: pool })], [['d', 'c', 'b', 'a'], ['d', 'b']]);
});
await test('what is solved is in the journal, by date', () => {
  const home = createHome();
  for (const date of ['2026-12-01', '2026-12-19']) saveEntry(home, null, { date, comment: '', about: { areaId: 'garden', itemId: null, name: date } }, TODAY);
  solveProblem(home, add(home, { since: '2026-12-02' }), '2026-12-10');
  equal(past(home).map(({ entry, problem }) => entry?.name ?? problem.name), ['2026-12-19', 'Fuite', '2026-12-01']);
});
await test('deleting an item or an area deletes its open problems, and keeps those that were solved', () => {
  for (const remove of [(home, pool, pump) => deleteItem(home, pump), (home, pool) => deleteArea(home, pool)]) {
    const home = createHome();
    const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
    const pump = saveItem(home, null, { areaId: pool, name: 'Pompe', place: '', notes: '' });
    add(home, { name: 'ouvert', areaId: pool, itemId: pump });
    add(home, { name: 'ailleurs' });
    solveProblem(home, add(home, { name: 'résolu', areaId: pool, itemId: pump }), TODAY);
    remove(home, pool, pump);
    equal([names(home), past(home).map(({ problem }) => problem.name)], [['ailleurs'], ['résolu']]);
  }
});
await test('a problem is shown on the plan by its item, or by itself', () => {
  const home = createHome();
  startPlan(home);
  const pump = saveItem(home, null, { areaId: 'garden', name: 'Pompe', place: '', notes: '' });
  const id = add(home, { itemId: pump });
  const [problem] = home.problems;
  const shown = () => [pinOf(home, problem)?.id, problemsOn(home, GROUND).length];
  equal(shown(), [undefined, 0]);
  place(home, id, { levelId: GROUND, x: 1.00049, y: 2 });
  equal([shown(), problem.spot], [[id, 1], { levelId: GROUND, x: 1, y: 2 }]);
  place(home, pump, { levelId: OUTSIDE, x: 0, y: 0 });
  equal(shown(), [pump, 0]);
  place(home, pump, null);
  solveProblem(home, id, TODAY);
  equal(problemsOn(home, GROUND), []);
  solveProblem(home, id, null);
  // Undoing the deletion of a level gives its place back to the problem.
  const before = snapshot(home);
  deleteLevel(home, GROUND);
  equal([shown(), problem.spot], [[undefined, 0], undefined]);
  restore(home, before);
  equal(shown(), [id, 1]);
});
await test('a problem and a task can have a trade and a part of the plan, kept in the journal', () => {
  const home = createHome();
  const fields = { areaId: 'garden', itemId: null, name: 'Stuck', notes: '' };
  const problem = { ...fields, action: 'repair', priority: 'normal', since: '2026-12-01' };
  const id = saveProblem(home, null, { ...problem, kind: 'shutter', part: { id: 'o1' } }, '2026-12-02');
  saveProblem(home, id, problem, '2026-12-02'); // nothing is said about them
  equal([home.problems[0].kind, home.problems[0].part], ['shutter', { id: 'o1' }]);
  saveProblem(home, id, { ...problem, kind: 'unknown' }, '2026-12-02');
  equal(home.problems[0].kind, 'shutter');
  saveProblem(home, id, { ...problem, kind: '', part: null }, '2026-12-02');
  equal(['kind' in home.problems[0], 'part' in home.problems[0]], [false, false]);
  const task = saveTask(home, null, { ...fields, repeat: null, season: null, due: null, kind: 'plumbing', part: { id: 's1', side: 0, at: 0.5 } }, '2026-12-02');
  completeTask(home, task, '2026-12-02');
  equal([home.entries[0].kind, home.entries[0].part, home.entries[0].part === home.tasks[0].part], ['plumbing', { id: 's1', side: 0, at: 0.5 }, false]);
  equal(Object.values(PART_TRADES).flat().filter((trade) => !TRADES.includes(trade)), []);
});
await test('solving a problem, and opening it again, is a change that the other devices receive', () => {
  const home = createHome();
  const id = saveProblem(home, null, { areaId: 'garden', itemId: null, name: 'Leak', notes: '', action: 'repair', priority: 'normal', since: '2026-12-02' }, '2026-12-02');
  const [problem] = home.problems;
  const dates = [problem.updatedAt];
  for (const day of ['2026-12-03', null]) { solveProblem(home, id, day); dates.push(problem.updatedAt); }
  equal([new Set(dates).size, [...dates].sort()], [3, dates]);
});
