// Merging what two devices changed separately.
import { addTo } from '../app/js/days.js';
import { parseHome } from '../app/js/format.js';
import { addShape, deleteLevel, GROUND, levels, OUTSIDE, place, saveLevel, shapesOn, startPlan } from '../app/js/drawing.js';
import { canonical, merge } from '../app/js/merge.js';
import { completeTask, deleteArea, deleteItem, deleteTask, postponeTask, saveArea, saveItem, saveMembers, saveTask } from '../app/js/model.js';
import { leftOf, plan as planOf } from '../app/js/planning.js';
import { deleteProblem, saveProblem } from '../app/js/problems.js';
import { addPhoto } from '../app/js/photos.js';
import { areas, createHome, journal, openProblems, photosAbout, present, roomOf } from '../app/js/records.js';
import { equal, test } from './harness.js';

const TODAY = '2026-12-20';
const task = (name, more = {}) => ({ areaId: 'garden', itemId: null, name, notes: '', repeat: null, season: null, due: null, ...more });
const problem = (name, more = {}) => ({ areaId: 'garden', itemId: null, name, notes: '', action: 'repair', priority: 'normal', since: TODAY, ...more });
const names = (records) => present(records).map(({ name }) => name).sort();

// Two devices that already share a home, then change it separately. Whoever sends first, both must end with the same data.
function separately(prepare, one, other) {
  const home = createHome();
  const ids = prepare(home);
  const [a, b] = [structuredClone(home), structuredClone(home)];
  one(a, ids);
  other(b, ids);
  const [first, second] = [merge(a, b), merge(b, a)];
  const sorted = (value) => (Array.isArray(value) && value[0]?.id ? [...value].sort((x, y) => (x.id < y.id ? -1 : 1)) : value);
  const all = (h) => canonical([h, h.plan ?? {}].map((part) => Object.entries(part).filter(([key]) => key !== 'plan').map(([key, value]) => [key, sorted(value)]).sort()));
  equal(all(first), all(second));
  equal(canonical(merge(b, first)), canonical(first)); // nothing more to send
  parseHome(JSON.stringify(first)); // still valid
  return first;
}
// Later than the change of the other device.
const later = (record) => { record.updatedAt = '2099-01-01T00:00:00.000Z'; if (record.deletedAt) record.deletedAt = record.updatedAt; };

await test('what each device added is kept, in the order of the shared data', () => {
  const home = separately(() => {}, (a) => { saveArea(a, null, { name: 'Pool', icon: 'pool' }); saveTask(a, null, task('Mow'), TODAY); }, (b) => { saveArea(b, null, { name: 'House', icon: 'house' }); saveProblem(b, null, problem('Leak'), TODAY); });
  equal([areas(home).map(({ name }) => name), names(home.tasks), names(home.problems)], [['', 'House', 'Pool'], ['Mow'], ['Leak']]);
});
await test('the most recent change wins, a deletion included', () => {
  const prepare = (home) => saveTask(home, null, task('Mow'), TODAY);
  equal(names(separately(prepare, (a, id) => { saveTask(a, id, task('Mow the lawn'), TODAY); later(a.tasks[0]); }, (b, id) => saveTask(b, id, task('Cut'), TODAY)).tasks), ['Mow the lawn']);
  equal(names(separately(prepare, (a, id) => { deleteTask(a, id); later(a.tasks[0]); }, (b, id) => saveTask(b, id, task('Cut'), TODAY)).tasks), []);
  equal(names(separately(prepare, (a, id) => deleteTask(a, id), (b, id) => { saveTask(b, id, task('Cut'), TODAY); later(b.tasks[0]); }).tasks), ['Cut']);
});
await test('two changes of the same instant give the same result everywhere', () => {
  const prepare = (home) => saveTask(home, null, task('Mow'), TODAY);
  separately(prepare, (a) => { a.tasks[0].name = 'One'; later(a.tasks[0]); }, (b) => { b.tasks[0].name = 'Other'; later(b.tasks[0]); });
});
await test('a task done on two devices is done once more on each, and nothing is lost', () => {
  const prepare = (home) => saveTask(home, null, task('Mow'), TODAY);
  equal(journal(separately(prepare, (a, id) => completeTask(a, id, TODAY), (b, id) => completeTask(b, id, TODAY))).length, 2);
});
await test('an area deleted while another device adds something to it comes back', () => {
  const prepare = (home) => { const id = saveArea(home, null, { name: 'Pool', icon: 'pool' }); saveItem(home, null, { areaId: id, name: 'Pump', place: '', notes: '' }); return id; };
  const after = (add) => { const home = separately(prepare, (a, id) => { deleteArea(a, id); later(a.areas[1]); }, add); return [names(home.areas), names(home.items)]; };
  equal(after(() => {}), [[''], []]);
  equal(after((b, areaId) => saveItem(b, null, { areaId, name: 'Robot', place: '', notes: '' })), [['', 'Pool'], ['Robot']]);
  equal(after((b, areaId) => saveTask(b, null, task('Clean', { areaId }), TODAY)), [['', 'Pool'], []]);
  equal(after((b, areaId) => saveProblem(b, null, problem('Leak', { areaId }), TODAY)), [['', 'Pool'], []]);
});
await test('an item deleted while another device plans something about it comes back, with its area', () => {
  const prepare = (home) => { const areaId = saveArea(home, null, { name: 'Pool', icon: 'pool' }); const itemId = saveItem(home, null, { areaId, name: 'Pump', place: '', notes: '' }); return { areaId, itemId, id: saveTask(home, null, task('Clean', { areaId, itemId }), TODAY) }; };
  const postponed = separately(prepare, (a, { areaId }) => deleteArea(a, areaId), (b, { id }) => { postponeTask(b, id, '2027-01-05'); later(b.tasks[0]); });
  equal([names(postponed.areas), names(postponed.items), names(postponed.tasks)], [['', 'Pool'], ['Pump'], ['Clean']]);
  const reported = separately(prepare, (a, { itemId }) => deleteItem(a, itemId), (b, ids) => saveProblem(b, null, problem('Leak', ids), TODAY));
  equal([names(reported.items), names(reported.tasks), openProblems(reported).length], [['Pump'], [], 1]);
  // Just more recent than its deletion, and the device that deleted it receives it.
  const [deleted, kept] = [createHome(), createHome()];
  const pump = saveItem(deleted, null, { areaId: 'garden', name: 'Pump', place: '', notes: '' });
  kept.items = structuredClone(deleted.items);
  Object.assign(deleted.items[0], { updatedAt: '2098-12-31T10:00:00.000Z', deletedAt: '2098-12-31T10:00:00.000Z' });
  saveTask(kept, null, task('Clean', { itemId: pump }), TODAY);
  equal(merge(deleted, merge(kept, deleted)).items.map(({ updatedAt, deletedAt = null }) => [updatedAt, deletedAt]), [['2098-12-31T10:00:00.001Z', null]]);
  // What is over does not bring anything back.
  const done = separately(prepare, (a, { itemId }) => deleteItem(a, itemId), (b, { id }) => completeTask(b, id, TODAY));
  equal([names(done.items), journal(done).length], [[], 1]);
});
await test('one area and one level always remain', () => {
  const prepare = (home) => { startPlan(home); return saveArea(home, null, { name: 'Pool', icon: 'pool' }); };
  const home = separately(prepare, (a, id) => { deleteArea(a, id); deleteLevel(a, OUTSIDE); }, (b) => { deleteArea(b, 'garden'); later(b.areas[0]); deleteLevel(b, GROUND); later(b.plan.levels[1]); });
  equal([areas(home).map(({ id }) => id), levels(home).map(({ id }) => id)], [['garden'], [GROUND]]);
});
await test('the plan is merged too, and a level that is drawn on comes back', () => {
  const room = (home, levelId, name) => addShape(home, { levelId, kind: 'room', name, points: [[0, 0], [4, 0], [4, 3]] });
  equal(shapesOn(separately((home) => startPlan(home), (a) => room(a, GROUND, 'Kitchen'), (b) => room(b, GROUND, 'Hall')), GROUND).length, 2);
  equal(shapesOn(separately(() => {}, (a) => { startPlan(a); room(a, GROUND, 'Kitchen'); }, () => {}), GROUND).length, 1); // only one has a plan
  const prepare = (home) => { startPlan(home); return saveLevel(home, null, { name: 'Attic' }); };
  const home = separately(prepare, (a, id) => { deleteLevel(a, id); later(a.plan.levels[2]); }, (b, id) => room(b, id, 'Bedroom'));
  equal([levels(home).map(({ name }) => name), present(home.plan.shapes).length], [['', '', 'Attic'], 1]);
});
await test('where an item was put is kept', () => {
  const prepare = (home) => { startPlan(home); return saveItem(home, null, { areaId: 'garden', name: 'Hedge', place: '', notes: '' }); };
  equal(separately(prepare, (a, id) => { place(a, id, { levelId: OUTSIDE, x: 1, y: 2 }); later(a.items[0]); }, () => {}).items[0].spot, { levelId: OUTSIDE, x: 1, y: 2 });
});
await test('a deleted problem does not come back', () => {
  const home = separately((h) => saveProblem(h, null, problem('Leak'), TODAY), (a, id) => deleteProblem(a, id), () => {});
  equal(openProblems(home), []);
});
await test('what a newer app added is kept', () => {
  const shared = { ...createHome(), weather: [{ id: 'x' }], plan: { levels: [], shapes: [], openings: [], walls: [1] } };
  startPlan(shared);
  shared.plan.levels.push({ id: 'l', name: 'L', floor: 1, updatedAt: '2026-12-01T10:00:00.000Z' });
  const own = createHome();
  startPlan(own);
  const { weather, plan } = merge(own, shared);
  equal([weather, plan.walls, plan.levels.length], [[{ id: 'x' }], [1], 3]);
});
await test('merging changes neither of the two', () => {
  const [a, b] = [createHome(), createHome()];
  b.areas[0].deletedAt = b.areas[0].updatedAt;
  a.areas[0].deletedAt = a.areas[0].updatedAt;
  const before = JSON.stringify([a, b]);
  equal([areas(merge(a, b)).length, JSON.stringify([a, b])], [1, before]);
});
await test('the same content is recognized whatever the order of its keys', () => {
  equal([canonical({ a: 1, b: [{ d: null, c: 'x' }] }) === canonical({ b: [{ c: 'x', d: null, e: undefined }], a: 1 }), canonical([1, 2]) === canonical([2, 1])], [true, false]);
});
await test('photos added on two devices are both kept', () => {
  const prepare = (home) => saveItem(home, null, { areaId: 'garden', name: 'Hedge', place: '', notes: '' });
  const add = (id) => (home, about) => addPhoto(home, { id, about, width: 4, height: 3 });
  const both = separately(prepare, add('a'), add('b'));
  equal(photosAbout(both, both.items[0].id).map(({ id }) => id).sort(), ['a', 'b']);
});
await test('an item comes back with a photo added after its deletion, and an older photo goes with it', () => {
  const prepare = (home) => { const id = saveItem(home, null, { areaId: 'garden', name: 'Hedge', place: '', notes: '' }); addPhoto(home, { id: 'old', about: id, width: 4, height: 3 }); return id; };
  // An older version of the app deletes the item, but not its photo.
  const erased = (home) => { const [item] = home.items; item.updatedAt = '2098-01-01T00:00:00.000Z'; item.deletedAt = item.updatedAt; };
  const gone = separately(prepare, erased, () => {});
  equal([names(gone.items), present(gone.photos).length], [[], 0]);
  const back = separately(prepare, erased, (home, about) => { addPhoto(home, { id: 'new', about, width: 4, height: 3 }); later(home.photos[1]); home.photos[1].createdAt = home.photos[1].updatedAt; });
  equal([names(back.items), present(back.photos).map(({ id }) => id).sort()], [['Hedge'], ['new', 'old']]);
});
await test('what is put in a room stays, even if another device deletes the room', () => {
  const room = (home) => saveItem(home, null, { areaId: 'garden', name: 'Shed', place: '', notes: '', holds: true });
  const add = (home, insideId) => saveItem(home, null, { areaId: 'garden', name: 'Mower', place: '', notes: '', insideId });
  const kept = separately(room, add, () => {});
  equal(kept.items.map((item) => roomOf(kept, item)?.name ?? null), [null, 'Shed']);
  const gone = separately(room, add, (home, id) => { deleteItem(home, id); later(home.items[0]); });
  equal([names(gone.items), roomOf(gone, gone.items[1])], [['Mower'], undefined]);
});
await test('what is in a room follows it to another area, even if another device changed it since', () => {
  const fields = { place: '', notes: '' };
  const prepare = (home) => {
    const house = saveArea(home, null, { name: 'House', icon: 'house' });
    const room = saveItem(home, null, { ...fields, areaId: 'garden', name: 'Shed', holds: true });
    return { house, room, mower: saveItem(home, null, { ...fields, areaId: 'garden', name: 'Mower', insideId: room }) };
  };
  const move = (home, { house, room }) => saveItem(home, room, { ...fields, areaId: house, name: 'Shed' });
  const edit = (home, { room, mower }) => {
    saveItem(home, mower, { ...fields, areaId: 'garden', name: 'Mower', notes: 'Blue' });
    later(home.items[1]);
    saveItem(home, null, { ...fields, areaId: 'garden', name: 'Rake', insideId: room });
  };
  const home = separately(prepare, move, edit);
  equal(home.items.map((item) => [item.name, item.areaId === home.areas[1].id, roomOf(home, item)?.name ?? null]), [['Shed', true, null], ['Mower', true, 'Shed'], ['Rake', true, 'Shed']]);
  equal([home.items[1].notes, canonical(merge(home, home)) === canonical(home)], ['Blue', true]);
});
await test('two devices each do a part of the task of a group: it is over once every item is done', () => {
  const fields = { areaId: 'garden', place: '', notes: '' };
  const prepare = (home) => {
    const ids = ['A', 'B', 'C'].map((name) => saveItem(home, null, { ...fields, name }));
    const group = saveItem(home, null, { ...fields, name: 'Roses', gathers: true });
    saveMembers(home, group, ids);
    return { ids, group, id: saveTask(home, null, { ...task('Prune'), itemId: group }, TODAY) };
  };
  const some = (...which) => (home, { id, ids }) => completeTask(home, id, TODAY, which.map((i) => ids[i]));
  const part = separately(prepare, some(0), some(1));
  equal(leftOf(part, part.tasks[0], TODAY).map(({ name }) => name), ['C']);
  const whole = separately(prepare, some(0, 1), some(2));
  equal([planOf(whole, TODAY).now.length, planOf(whole, TODAY).late.length], [0, 0]);
  // Moved on one device, while something is changed on the other.
  const moved = separately((home) => ({ ...prepare(home), house: saveArea(home, null, { name: 'House', icon: 'house' }) }),
    (home, { group, house }) => saveItem(home, group, { ...fields, areaId: house, name: 'Roses' }),
    (home, { ids }) => { saveItem(home, ids[0], { ...fields, name: 'A', notes: 'Red' }); later(home.items[0]); });
  equal([moved.items.map(({ areaId }) => areaId === moved.areas[1].id), moved.items[0].notes, canonical(merge(moved, moved)) === canonical(moved)], [[true, true, true, true], 'Red', true]);
});
await test('a part done on a device after another one did everything does not count for the next time', () => {
  const fields = { areaId: 'garden', place: '', notes: '' };
  const prepare = (home) => {
    const ids = ['A', 'B', 'C'].map((name) => saveItem(home, null, { ...fields, name }));
    const group = saveItem(home, null, { ...fields, name: 'Roses', gathers: true });
    saveMembers(home, group, ids);
    return { ids, id: saveTask(home, null, { ...task('Prune'), itemId: group }, TODAY) };
  };
  const next = addTo(TODAY, 1, 'day');
  const home = separately(prepare, (a, { id }) => completeTask(a, id, TODAY), (b, { id, ids }) => completeTask(b, id, next, ids.slice(0, 2)));
  equal(leftOf(home, home.tasks[0], addTo(TODAY, 1, 'year')).length, 3);
});
await test('an item that an older version took out of its room or group stays where it was put', () => {
  const fields = { areaId: 'garden', place: '', notes: '' };
  for (const kind of [{ holds: true }, { gathers: true }]) {
    const prepare = (home) => {
      const [house, shed] = [saveArea(home, null, { name: 'House', icon: 'house' }), saveArea(home, null, { name: 'Yard', icon: 'other' })];
      const around = saveItem(home, null, { ...fields, name: 'Around', ...kind });
      saveItem(home, null, { ...fields, name: 'Mower', ...(kind.holds ? { insideId: around } : { groupId: around }) });
      return { house, shed, around };
    };
    // It only changes the area, and keeps the fields it does not know.
    const older = (home, { house }) => { home.items[1].areaId = house; later(home.items[1]); };
    const home = separately(prepare, older, () => {});
    equal(home.items[1].areaId, home.areas[1].id);
    const both = separately(prepare, older, (b, { shed, around }) => saveItem(b, around, { ...fields, areaId: shed, name: 'Around' }));
    equal(both.items.map(({ areaId }) => areaId), [both.areas[2].id, both.areas[1].id]);
  }
});
await test('a room that is no longer one lets go of what it contained, for good', () => {
  const home = createHome();
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  const fields = { areaId: 'garden', place: '', notes: '' };
  const shed = saveItem(home, null, { ...fields, name: 'Shed', holds: true });
  saveItem(home, null, { ...fields, name: 'Mower', insideId: shed });
  saveItem(home, shed, { ...fields, name: 'Shed', holds: false });
  equal(['insideId', 'heldIn'].map((key) => key in home.items[1]), [false, false]);
  saveItem(home, shed, { ...fields, name: 'Shed', areaId: house });
  saveItem(home, shed, { ...fields, name: 'Shed', areaId: house, holds: true });
  equal([merge(home, home).items[1].areaId, canonical(merge(home, home)) === canonical(home)], ['garden', true]);
});
