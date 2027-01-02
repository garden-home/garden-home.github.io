// The changes a person can make.
import { parseHome } from '../app/js/format.js';
import { addTasks, assignTask, completeTask, deleteArea, deleteEntry, deleteItem, deleteTask, groupNamed, joinTasks, postponeTask, saveArea, saveEntry, saveItem, saveMembers, saveTask, sharedTasks, skipTask } from '../app/js/model.js';
import { lastEntries, leftOf, nextDue, plan } from '../app/js/planning.js';
import { areaOf, areas, createHome, arranged, groupOf, iconOf, ICONS, ITEM_ICONS, itemsInside, journal, membersOf, past, roomOf, searchItems, tasksAbout } from '../app/js/records.js';
import { TEMPLATES } from '../app/js/templates.js';
import { equal, test, throws } from './harness.js';

const names = (home) => areas(home).map((area) => area.name);

await test('an area is added, changed and deleted', () => {
  const home = createHome();
  const id = saveArea(home, null, { name: '  Local   piscine ', icon: 'pool' });
  equal([names(home), home.areas[1].icon], [['', 'Local piscine'], 'pool']);
  const before = home.areas[1].updatedAt;
  equal(saveArea(home, id, { name: 'Piscine', icon: 'unknown' }), id);
  equal([names(home), home.areas[1].icon, home.areas[1].updatedAt > before], [['', 'Piscine'], 'other', true]);
  home.areas[1].updatedAt = '2999-01-01T00:00:00.000Z';
  deleteArea(home, id);
  equal([names(home), home.areas[1].deletedAt, home.areas[1].updatedAt], [[''], '2999-01-01T00:00:00.001Z', '2999-01-01T00:00:00.001Z']);
  throws(() => saveArea(home, id, { name: 'A', icon: 'pool' }), 'notFound');
});
await test('an area needs a name of its own', () => {
  const home = createHome();
  const id = saveArea(home, null, { name: 'Été', icon: 'garden' });
  throws(() => saveArea(home, null, { name: ' ', icon: 'pool' }), 'nameRequired');
  throws(() => saveArea(home, null, { name: 'ete', icon: 'pool' }), 'areaExists');
  saveArea(home, id, { name: 'ÉTÉ', icon: 'garden' });
  deleteArea(home, id);
  saveArea(home, null, { name: 'Été', icon: 'garden' });
  equal(names(home), ['', 'Été']);
});
await test('the last area cannot be deleted', () => throws(() => deleteArea(createHome(), 'garden'), 'lastArea'));

const HEDGE = { areaId: 'garden', name: 'Haie', place: '', notes: '' };
const found = (home, area = null, query = '') => searchItems(home, area, query).map((item) => item.name);

await test('an item is added, changed, moved and deleted', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  const id = saveItem(home, null, { areaId: 'garden', name: ' La  haie ', notes: ' Une ligne\nUne autre ' });
  const { updatedAt, ...item } = home.items[0];
  equal(item, { id, areaId: 'garden', name: 'La haie', place: '', notes: 'Une ligne\nUne autre' });
  saveItem(home, id, { ...HEDGE, name: 'Pompe', areaId: pool });
  equal([home.items.length, found(home, 'garden'), found(home, pool), home.items[0].updatedAt > updatedAt, areaOf(home, home.items[0]).id], [1, [], ['Pompe'], true, pool]);
  deleteItem(home, id);
  equal(found(home), []);
  throws(() => saveItem(home, id, HEDGE), 'notFound');
});
await test('an item needs a name and an area that exists', () => {
  const home = createHome();
  throws(() => saveItem(home, null, { ...HEDGE, name: ' ' }), 'nameRequired');
  throws(() => saveItem(home, null, { ...HEDGE, areaId: 'gone' }), 'areaRequired');
});
await test('items are searched by all their words, and sorted by name', () => {
  const home = createHome();
  for (const [name, notes] of [['Tondeuse', ''], ['Érable', 'Au fond. Planté en 2020'], ['haie', 'Fond du jardin']]) saveItem(home, null, { ...HEDGE, name, notes });
  home.items[0].place = 'Au fond'; // from an older version: it is no longer used
  equal([found(home), found(home, null, 'FOND'), found(home, null, ' fond plante '), found(home, null, 'rosier')], [['Érable', 'haie', 'Tondeuse'], ['Érable', 'haie'], ['Érable'], []]);
});
await test('deleting an area deletes its items only', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  saveItem(home, null, HEDGE);
  saveItem(home, null, { ...HEDGE, name: 'Pompe', areaId: pool });
  deleteArea(home, pool);
  equal([found(home), home.items[1].deletedAt === home.items[1].updatedAt], [['Haie'], true]);
});

// A room of the garden, with an item in it.
const withRoom = () => {
  const home = createHome();
  const room = saveItem(home, null, { ...HEDGE, name: 'Local jardin', holds: true });
  const mower = saveItem(home, null, { ...HEDGE, name: 'Tondeuse', insideId: room });
  return { home, room, mower, item: (id) => home.items.find((one) => one.id === id) };
};
const inside = (home, room) => itemsInside(home, room).map(({ name }) => name);

await test('a room holds other items, and comes just before them', () => {
  const { home, room, mower, item } = withRoom();
  saveItem(home, null, HEDGE);
  saveItem(home, null, { ...HEDGE, name: 'Zinnia' });
  equal([inside(home, item(room)), roomOf(home, item(mower)).id, inside(home, item(mower)), roomOf(home, item(room))], [['Tondeuse'], room, [], undefined]);
  const lines = (query) => arranged(home, searchItems(home, null, query)).map(({ item: { name }, parent: around }) => [name, around?.name ?? null]);
  equal(lines(''), [['Haie', null], ['Local jardin', null], ['Tondeuse', 'Local jardin'], ['Zinnia', null]]);
  equal([lines('local'), lines('tondeuse')], [[['Local jardin', null], ['Tondeuse', 'Local jardin']], [['Tondeuse', 'Local jardin']]]);
});
await test('the room of an item can change, and stays when nothing is said about it', () => {
  const { home, room, mower, item } = withRoom();
  saveItem(home, mower, { ...HEDGE, name: 'Tondeuse', notes: 'Bleue' });
  saveItem(home, room, { ...HEDGE, name: 'Abri' });
  equal([inside(home, item(room)), item(room).holds], [['Tondeuse'], true]);
  saveItem(home, mower, { ...HEDGE, insideId: '' });
  equal([inside(home, item(room)), 'insideId' in item(mower)], [[], false]);
});
await test('an item is only put in a room of its area, never in itself, and a room in none', () => {
  const { home, room, mower, item } = withRoom();
  const house = saveArea(home, null, { name: 'Maison', icon: 'house' });
  for (const [id, fields] of [[null, { insideId: 'gone' }], [null, { insideId: mower }], [null, { insideId: room, areaId: house }], [room, { insideId: room, holds: false }]]) throws(() => saveItem(home, id, { ...HEDGE, ...fields }), 'notFound');
  const other = withRoom();
  saveItem(other.home, other.mower, { ...HEDGE, holds: true });
  equal([other.item(other.mower).insideId, other.item(other.mower).holds, item(mower).insideId], [undefined, true, room]);
});
await test('what is in a room follows it to another area', () => {
  const { home, room, mower, item } = withRoom();
  const house = saveArea(home, null, { name: 'Maison', icon: 'house' });
  const { updatedAt } = item(mower);
  saveItem(home, room, { ...HEDGE, areaId: house });
  equal([item(mower).areaId, inside(home, item(room)), item(mower).updatedAt > updatedAt], [house, ['Tondeuse'], true]);
  // A version that does not know the rooms only moves one of them.
  item(mower).areaId = 'garden';
  equal([roomOf(home, item(mower)), inside(home, item(room)), found(home, 'garden')], [undefined, [], ['Tondeuse']]);
});
await test('what was in a room stays when it is deleted, or no longer a room', () => {
  const { home, room, item, mower } = withRoom();
  saveItem(home, room, { ...HEDGE, holds: false });
  equal(['holds' in item(room), roomOf(home, item(mower)), found(home)], [false, undefined, ['Haie', 'Tondeuse']]);
  saveItem(home, room, { ...HEDGE, holds: true });
  deleteItem(home, room);
  equal([roomOf(home, item(mower)), found(home), arranged(home, searchItems(home, null)).length], [undefined, ['Tondeuse'], 1]);
});

const TASK = { areaId: 'garden', itemId: null, name: 'Tondre', notes: '', repeat: { every: 10, unit: 'day' }, season: null, due: '2026-05-01' };
// The group and the date of the first task, on a day.
const when = (home, today) => {
  for (const [group, [first]] of Object.entries(plan(home, today))) if (first) return `${group} ${first.day}`;
  return null;
};

await test('a repeated task is counted from the day it was done', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...TASK, name: ' Tondre  la pelouse ', notes: ' Haut \n' }, '2026-05-01');
  equal([home.tasks[0].name, home.tasks[0].notes, when(home, '2026-05-06')], ['Tondre la pelouse', 'Haut', 'late 2026-05-01']);
  const entry = completeTask(home, id, '2026-05-06');
  equal([home.entries[0].id, home.entries[0].name, home.entries[0].date, when(home, '2026-05-06')], [entry, 'Tondre la pelouse', '2026-05-06', 'coming 2026-05-16']);
  deleteEntry(home, entry);
  equal(when(home, '2026-05-06'), 'late 2026-05-01');
});
await test('a task put off comes back to its repetition once done', () => {
  const home = createHome();
  const id = saveTask(home, null, TASK, '2026-05-01');
  completeTask(home, id, '2026-05-01');
  const { updatedAt } = home.tasks[0];
  postponeTask(home, id, '2026-05-20');
  equal([when(home, '2026-05-11'), home.tasks[0].updatedAt > updatedAt], ['coming 2026-05-20', true]);
  completeTask(home, id, '2026-05-21');
  equal(when(home, '2026-05-21'), 'coming 2026-05-31');
  throws(() => postponeTask(home, id, '2026-02-30'), 'dateInvalid');
});
await test('changing the repetition moves the next date, unless one was chosen', () => {
  const home = createHome();
  const id = saveTask(home, null, TASK, '2026-05-01');
  completeTask(home, id, '2026-05-01');
  const { updatedAt } = home.tasks[0];
  saveTask(home, id, { ...TASK, due: '2026-05-11', repeat: { every: 1, unit: 'week' } }, '2026-05-01');
  equal([when(home, '2026-05-02'), home.tasks[0].updatedAt > updatedAt, home.tasks.length], ['coming 2026-05-08', true, 1]);
  saveTask(home, id, { ...TASK, due: '2026-05-12', repeat: { every: 2, unit: 'week' } }, '2026-05-01');
  equal(when(home, '2026-05-02'), 'coming 2026-05-12');
  saveTask(home, id, { ...TASK, due: null }, '2026-05-01');
  equal(when(home, '2026-05-02'), 'now null');
});
await test('a task to do once is over when it is done', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...TASK, repeat: null, due: null }, '2026-05-01');
  equal(when(home, '2026-05-01'), 'now null');
  const entry = completeTask(home, id, '2026-05-01');
  equal(when(home, '2026-05-01'), 'done null');
  throws(() => completeTask(home, id, '2026-05-01'), 'notFound');
  deleteEntry(home, entry);
  equal(when(home, '2026-05-01'), 'now null');
});
await test('a task needs a name, an area, an item that exists, a valid date and repetition', () => {
  const home = createHome();
  throws(() => saveTask(home, null, { ...TASK, name: '' }, '2026-05-01'), 'nameRequired');
  throws(() => saveTask(home, null, { ...TASK, areaId: 'gone' }, '2026-05-01'), 'areaRequired');
  throws(() => saveTask(home, null, { ...TASK, itemId: 'gone' }, '2026-05-01'), 'notFound');
  throws(() => saveTask(home, null, { ...TASK, due: 'soon' }, '2026-05-01'), 'dateInvalid');
  for (const repeat of [{ every: 0, unit: 'day' }, { every: 1000, unit: 'day' }, { every: 1.5, unit: 'day' }, { every: 1, unit: 'hour' }]) throws(() => saveTask(home, null, { ...TASK, repeat }, '2026-05-01'), 'repeatInvalid');
  for (const every of [1, 999]) saveTask(home, null, { ...TASK, repeat: { every, unit: 'day' } }, '2026-05-01');
  equal(home.tasks.length, 2);
});
await test('a task goes with its item or its area, what was done stays', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  const [hedge, pump] = ['garden', pool].map((areaId) => saveItem(home, null, { ...HEDGE, areaId }));
  const left = () => home.tasks.filter((task) => !task.deletedAt).map((task) => task.name);
  for (const [name, areaId, itemId] of [['a', 'garden', hedge], ['b', 'garden', null], ['c', pool, null], ['d', 'garden', pump], ['e', 'garden', null]]) saveTask(home, null, { ...TASK, name, areaId, itemId }, '2026-05-01');
  completeTask(home, home.tasks[0].id, '2026-05-01');
  deleteItem(home, hedge);
  equal(left(), ['b', 'c', 'd', 'e']);
  deleteArea(home, pool); // "d" is about an item that is now in this area
  equal(left(), ['b', 'e']);
  deleteTask(home, home.tasks[1].id);
  equal([left(), home.entries.filter((entry) => !entry.deletedAt).length], [['e'], 1]);
});

await test('correcting the date of what was done moves the next one', () => {
  const home = createHome();
  const id = saveTask(home, null, TASK, '2026-05-01');
  const entry = completeTask(home, id, '2026-05-06');
  const { updatedAt } = home.entries[0];
  saveEntry(home, entry, { date: '2026-05-02', comment: ' Sec \n', about: null }, '2026-05-06');
  equal([when(home, '2026-05-06'), home.entries[0].comment, home.entries[0].name, home.entries[0].updatedAt > updatedAt, home.entries.length], ['coming 2026-05-12', 'Sec', 'Tondre', true, 1]);
  throws(() => saveEntry(home, entry, { date: '2026-05-07', comment: '', about: null }, '2026-05-06'), 'dateFuture');
  throws(() => saveEntry(home, entry, { date: '', comment: '', about: null }, '2026-05-06'), 'dateInvalid');
});
await test('something is done without a task', () => {
  const home = createHome();
  const about = { areaId: 'garden', itemId: null, name: ' Ramasser  les feuilles ' };
  const fields = { date: '2026-05-06', comment: '', about };
  saveEntry(home, null, fields, '2026-05-06');
  equal([home.entries[0].name, home.entries[0].taskId, home.entries[0].areaId], ['Ramasser les feuilles', null, 'garden']);
  throws(() => saveEntry(home, null, { ...fields, about: { ...about, name: ' ' } }, '2026-05-06'), 'nameRequired');
  throws(() => saveEntry(home, null, { ...fields, about: { ...about, areaId: 'gone' } }, '2026-05-06'), 'areaRequired');
  throws(() => saveEntry(home, null, { ...fields, about: { ...about, itemId: 'gone' } }, '2026-05-06'), 'notFound');
});
await test('the journal shows the latest first, for everything, an area or an item', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  const pump = saveItem(home, null, { ...HEDGE, areaId: pool });
  for (const [name, date, areaId, itemId] of [['a', '2026-05-01', 'garden', null], ['b', '2026-05-03', pool, null], ['c', '2026-05-02', 'garden', pump], ['d', '2026-05-04', 'garden', null]]) saveEntry(home, null, { date, comment: '', about: { name, areaId, itemId } }, '2026-05-06');
  deleteEntry(home, home.entries[3].id);
  const shown = (only) => journal(home, only).map((entry) => entry.name).join('');
  equal([shown(), shown({ areaId: pool }), shown({ itemId: pump })], ['bca', 'bc', 'c']);
});

await test('a season is counted from the day it was chosen, and replaces the repetition', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...TASK, due: null, season: { from: 2, to: 3 } }, '2026-04-10');
  equal([home.tasks[0].season, home.tasks[0].repeat, when(home, '2026-04-10')], [{ from: 2, to: 3, since: '2026-04-10' }, null, 'later 2027-02-01']);
  saveTask(home, id, { ...TASK, due: null, season: { from: 2, to: 3 } }, '2027-05-01');
  equal([home.tasks[0].season.since, when(home, '2027-05-01')], ['2026-04-10', 'late 2027-03-31']);
  for (const season of [{ from: 2, to: 4 }, { from: 1, to: 4 }]) {
    saveTask(home, id, { ...TASK, due: null, season }, '2027-05-01');
    equal([home.tasks[0].season, when(home, '2027-05-01')], [{ ...season, since: '2027-05-01' }, `later 2028-0${season.from}-01`]);
  }
  saveTask(home, id, TASK, '2026-05-01');
  equal([home.tasks[0].season, home.tasks[0].repeat], [null, TASK.repeat]);
});

await test('the duration of a task is kept, changed, erased or refused', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...TASK, duration: 90 }, '2026-05-01');
  const [task] = home.tasks;
  saveTask(home, id, TASK, '2026-05-01');
  equal(task.duration, 90);
  for (const duration of [0, 1.5, 6000, NaN]) throws(() => saveTask(home, id, { ...TASK, duration }, '2026-05-01'), 'durationInvalid');
  equal(parseHome(JSON.stringify(home)).tasks[0].duration, 90);
  for (const duration of [0, '90', null]) throws(() => parseHome(JSON.stringify({ ...home, tasks: [{ ...task, duration }] })), 'invalidData');
  saveTask(home, id, { ...TASK, duration: null }, '2026-05-01');
  equal('duration' in task, false);
});
await test('a task that is joined for a group takes the time of all its items', () => {
  const join = (durations, own) => {
    const home = createHome();
    const fields = { areaId: 'garden', place: '', notes: '' };
    const groupId = saveItem(home, null, { ...fields, name: 'Roses', gathers: true });
    if (own !== undefined) saveTask(home, null, { ...TASK, itemId: groupId, duration: own }, '2026-05-01');
    for (const duration of durations) saveTask(home, null, { ...TASK, itemId: saveItem(home, null, { ...fields, name: 'Rose', groupId }), duration }, '2026-05-01');
    joinTasks(home, groupId, sharedTasks(home, groupId).map(({ key }) => key), '2026-05-01');
    return home.tasks.filter((task) => !task.deletedAt).map(({ duration }) => duration ?? null);
  };
  equal([join([20, 30]), join([90, 90, null]), join([null, null]), join([5999, 5999])], [[50], [270], [null], [5999]]);
  // The group already has it: what was typed for the whole group stays.
  equal([join([20, null], null), join([20, 30], 45)], [[40], [45]]);
});

await test('every usual task can be added, all or none', () => {
  const home = createHome();
  throws(() => addTasks(home, 'garden', [], '2026-05-01'), 'nothingChosen');
  for (const [icon, templates] of Object.entries(TEMPLATES)) {
    equal([ICONS.includes(icon), new Set(templates.map(({ id }) => id)).size], [true, templates.length]);
    addTasks(home, 'garden', templates.map(({ id, repeat = null, season = null }) => ({ name: id, repeat, season })), '2026-05-01');
    for (const task of home.tasks) equal([task.name, Boolean(task.repeat) !== Boolean(task.season)], [task.name, true]);
  }
  equal([parseHome(JSON.stringify(home)).tasks.length, when(home, '2026-05-01')], [home.tasks.length, 'now 2026-05-31']);
});
await test('an item has the icon of its area, or one of its own', () => {
  const home = createHome();
  const fields = { areaId: 'garden', name: 'Boiler', place: '', notes: '' };
  const id = saveItem(home, null, fields);
  const [item] = home.items;
  equal([iconOf(home, item), 'icon' in item], ['garden', false]);
  saveItem(home, id, { ...fields, icon: 'boiler' });
  equal([iconOf(home, item), item.icon], ['boiler', 'boiler']);
  // Not chosen, or unknown: it stays as it is.
  saveItem(home, id, fields);
  saveItem(home, id, { ...fields, icon: 'rocket' });
  equal(item.icon, 'boiler');
  // One added by a newer version is kept, and the one of the area is shown.
  item.icon = 'robot';
  saveItem(home, id, fields);
  equal([iconOf(home, item), item.icon], ['garden', 'robot']);
  saveItem(home, id, { ...fields, icon: '' });
  equal('icon' in item, false);
  equal(new Set(ITEM_ICONS).size, ITEM_ICONS.length);
});

// Three roses in a group.
const roses = () => {
  const home = createHome();
  const ids = ['Rose A', 'Rose B', 'Rose C'].map((name) => saveItem(home, null, { ...HEDGE, name }));
  const group = saveItem(home, null, { ...HEDGE, name: 'Roses', gathers: true });
  saveMembers(home, group, ids);
  return { home, group, ids, item: (id) => home.items.find((one) => one.id === id) };
};
const membersIn = (home, group) => membersOf(home, group).map(({ name }) => name);
const PRUNE = { ...TASK, name: 'Prune', repeat: { every: 1, unit: 'year' }, due: null };
const left = (home, id, today) => leftOf(home, home.tasks.find((task) => task.id === id), today).map(({ name }) => name);

await test('a group contains the items of its area that were chosen', () => {
  const { home, group, ids, item } = roses();
  equal([membersIn(home, item(group)), groupOf(home, item(ids[0])).id, groupOf(home, item(group))], [['Rose A', 'Rose B', 'Rose C'], group, undefined]);
  const { updatedAt } = item(ids[0]);
  saveMembers(home, group, ids.slice(0, 2));
  equal([membersIn(home, item(group)), 'groupId' in item(ids[2]), item(ids[0]).updatedAt === updatedAt], [['Rose A', 'Rose B'], false, true]);
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  const [other, room] = [saveItem(home, null, { ...HEDGE, areaId: house }), saveItem(home, null, { ...HEDGE, name: 'Shed', holds: true })];
  for (const id of [other, room, group, 'gone']) throws(() => saveMembers(home, group, [id]), 'notFound');
  throws(() => saveItem(home, other, { ...HEDGE, areaId: house, groupId: group }), 'notFound');
  throws(() => saveMembers(home, ids[0], []), 'notFound');
  saveItem(home, ids[0], { ...HEDGE, holds: true });
  equal([membersIn(home, item(group)), 'groupId' in item(ids[0])], [['Rose B'], false]);
});
await test('an item can be in a room and in a group, and both take it to another area', () => {
  const { home, group, ids, item } = roses();
  const room = saveItem(home, null, { ...HEDGE, name: 'Greenhouse', holds: true });
  saveItem(home, ids[0], { ...HEDGE, name: 'Rose A', insideId: room });
  equal([roomOf(home, item(ids[0])).id, groupOf(home, item(ids[0])).id], [room, group]);
  equal(arranged(home, searchItems(home, null)).map(({ item: { name }, parent }) => [name, parent?.name ?? null]), [['Greenhouse', null], ['Roses', null], ['Rose A', 'Roses'], ['Rose B', 'Roses'], ['Rose C', 'Roses']]);
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  saveItem(home, group, { ...HEDGE, name: 'Roses', insideId: room });
  saveItem(home, room, { ...HEDGE, name: 'Greenhouse', areaId: house });
  equal([membersIn(home, item(group)).length, home.items.every(({ areaId }) => areaId === house), roomOf(home, item(ids[0])).id], [3, true, room]);
  deleteItem(home, group);
  equal([found(home), groupOf(home, item(ids[0]))], [['Greenhouse', 'Rose A', 'Rose B', 'Rose C'], undefined]);
});
await test('the task of a group done for some items stays to do for the others', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, itemId: group }, '2026-03-01');
  throws(() => completeTask(home, id, '2026-03-01', []), 'nothingChosen');
  const first = completeTask(home, id, '2026-03-01', [ids[0], 'other']);
  equal([home.entries[0].taskId, home.entries[0].partOf, home.entries[0].doneIds], [null, id, [ids[0]]]);
  equal([left(home, id, '2026-03-02'), when(home, '2026-03-02')], [['Rose B', 'Rose C'], 'now null']);
  // It is in the journal of the item it was done for.
  equal([past(home, { itemId: ids[0] }).length, past(home, { itemId: ids[1] }).length, past(home, { itemId: group }).length], [1, 0, 1]);
  completeTask(home, id, '2026-03-10', ids);
  equal([home.entries[1].taskId, home.entries[1].doneIds, when(home, '2026-03-10')], [id, ids.slice(1), 'later 2027-03-10']);
  equal(left(home, id, '2026-03-10').length, 3); // the next time, it is for all of them
  deleteEntry(home, home.entries[1].id);
  equal([left(home, id, '2026-03-10'), when(home, '2026-03-10')], [['Rose B', 'Rose C'], 'now null']);
  deleteEntry(home, first);
  equal(left(home, id, '2026-03-10').length, 3);
});
await test('the task of a group is over when nothing is left, even if an item was taken out', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, repeat: null, itemId: group }, '2026-03-01');
  completeTask(home, id, '2026-03-01', ids.slice(0, 2));
  deleteItem(home, ids[2]);
  equal(when(home, '2026-03-05'), 'done null');
  throws(() => completeTask(home, id, '2026-03-05'), 'notFound');
  // A group without any item is done like anything else.
  const empty = saveItem(home, null, { ...HEDGE, gathers: true });
  const other = saveTask(home, null, { ...PRUNE, itemId: empty }, '2026-03-01');
  completeTask(home, other, '2026-03-05');
  equal([home.entries[1].taskId, 'doneIds' in home.entries[1]], [other, false]);
});
await test('what was left of a season is forgotten the next one', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, repeat: null, season: { from: 2, to: 3 }, itemId: group }, '2026-01-01');
  completeTask(home, id, '2026-02-10', ids.slice(0, 2));
  equal([left(home, id, '2026-06-01'), when(home, '2026-06-01')], [['Rose C'], 'late 2026-03-31']);
  equal(left(home, id, '2027-02-01').length, 3);
  completeTask(home, id, '2027-02-10', [ids[2]]);
  equal([left(home, id, '2027-02-11'), when(home, '2027-02-11')], [['Rose A', 'Rose B'], 'now 2027-03-31']);
});
await test('the identical tasks of a group are joined, only those chosen', () => {
  const { home, group, ids } = roses();
  const add = (itemId, fields) => saveTask(home, null, { ...PRUNE, itemId, ...fields }, '2026-03-01');
  const [a, b] = [add(ids[0], { notes: 'Gloves' }), add(ids[1], { name: 'prune' })];
  add(ids[2], { repeat: { every: 2, unit: 'year' } }); // not the same
  for (const id of ids) add(id, { name: 'Feed', due: '2026-04-01' });
  completeTask(home, a, '2026-03-01');
  completeTask(home, b, '2026-02-01');
  equal(sharedTasks(home, group).map(({ task: { name }, count }) => [name, count]), [['Prune', 2], ['Feed', 3]]);
  joinTasks(home, group, [sharedTasks(home, group)[0].key], '2026-03-05');
  // The earliest date, and what was done stays.
  const [task] = tasksAbout(home, group);
  equal([task.name, task.notes, task.due, home.entries.filter(({ deletedAt }) => deletedAt).length], ['Prune', 'Gloves', '2027-02-01', 0]);
  equal([tasksAbout(home, ids[0]).map(({ name }) => name), tasksAbout(home, ids[2]).length], [['Feed'], 2]);
  // One that the group has is enough, for a single item. This one is to do now: so is the one of the group.
  add(ids[1], {});
  joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-03-05');
  equal([tasksAbout(home, group).map(({ name, due }) => [name, due]), ids.map((id) => tasksAbout(home, id).length)], [[['Prune', '2026-03-05'], ['Feed', '2026-04-01']], [0, 0, 1]]);
});
await test('joining tasks keeps their trade and their part of the plan apart', () => {
  const { home, group, ids } = roses();
  for (const [i, kind] of ['plumbing', 'plumbing', 'heating'].entries()) saveTask(home, null, { ...PRUNE, itemId: ids[i], kind }, '2026-03-01');
  equal(sharedTasks(home, group).map(({ count }) => count), [2]);
  joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-03-01');
  equal([tasksAbout(home, group)[0].kind, tasksAbout(home, ids[2]).length], ['plumbing', 1]);
});
await test('joined tasks of a season wait for the next one only if all were done', () => {
  for (const [count, expected] of [[3, 'later 2027-02-01'], [2, 'now 2026-03-31']]) {
    const { home, group, ids } = roses();
    for (const id of ids) saveTask(home, null, { ...PRUNE, repeat: null, season: { from: 2, to: 3 }, itemId: id }, '2026-01-01');
    home.tasks.slice(0, count).forEach(({ id }) => completeTask(home, id, '2026-02-10'));
    joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-02-20');
    equal([when(home, '2026-02-20'), tasksAbout(home, group)[0].due], [expected, null]);
    if (count === 3) equal(when(home, '2027-02-01'), 'now 2027-03-31');
  }
});
await test('an entry that comes late, or whose date is corrected, stays in its round', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, itemId: group }, '2026-03-01');
  completeTask(home, id, '2026-03-10', [ids[0]]);
  completeTask(home, id, '2026-03-10');
  saveEntry(home, home.entries[1].id, { date: '2026-03-08', comment: '', about: null }, '2026-03-10');
  equal([left(home, id, '2027-03-10').length, when(home, '2026-03-11')], [3, 'later 2027-03-10']);
});
await test('a task that was done before today is counted from that day, and stays in the round of today', () => {
  const home = createHome();
  const id = saveTask(home, null, { areaId: 'garden', itemId: null, name: 'Mow', notes: '', repeat: { every: 1, unit: 'week' }, season: null, due: '2026-05-10' }, '2026-05-01');
  throws(() => completeTask(home, id, '2026-05-13', null, '', '2026-05-12'), 'dateFuture');
  throws(() => completeTask(home, id, '', null, '', '2026-05-12'), 'dateInvalid');
  completeTask(home, id, '2026-05-09', null, '', '2026-05-12');
  equal(nextDue(home.tasks[0], lastEntries(home).get(id)), '2026-05-16');
  // The rest of a group, done by the end of the season before: still the round that was shown.
  const group = saveItem(home, null, { areaId: 'garden', name: 'Roses', notes: '', gathers: true });
  const [red, white] = ['Red', 'White'].map((name) => saveItem(home, null, { areaId: 'garden', name, notes: '', groupId: group }));
  const prune = saveTask(home, null, { areaId: 'garden', itemId: group, name: 'Prune', notes: '', repeat: null, season: { from: 3, to: 4 }, due: null }, '2026-01-01');
  completeTask(home, prune, '2027-02-02', [red]);
  completeTask(home, prune, '2027-01-20', [white], '', '2027-02-03');
  equal(home.entries.slice(-2).map(({ round, taskId }) => [round, taskId === prune]), [[0, false], [0, true]]);
});
await test('an entry deleted from a round opens it again for its items', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, itemId: group }, '2026-03-01');
  const first = completeTask(home, id, '2026-03-01', [ids[0]]);
  completeTask(home, id, '2026-03-10');
  deleteEntry(home, first);
  equal([left(home, id, '2026-03-11'), when(home, '2026-03-11')], [['Rose A'], 'now null']);
  completeTask(home, id, '2026-03-12');
  equal([left(home, id, '2026-03-12').length, when(home, '2026-03-12')], [3, 'later 2027-03-12']);
  // Once the next round has started, a former one does not come back.
  completeTask(home, id, '2027-03-12', [ids[1]]);
  deleteEntry(home, home.entries[1].id);
  equal([left(home, id, '2027-03-13'), when(home, '2027-03-13')], [['Rose A', 'Rose C'], 'late 2027-03-12']);
});
await test('an item added to a group waits for the next round of what is over', () => {
  const { home, group, ids } = roses();
  const id = saveTask(home, null, { ...PRUNE, itemId: group }, '2026-03-01');
  completeTask(home, id, '2026-03-10', ids.slice(0, 2));
  deleteItem(home, ids[2]);
  equal(when(home, '2026-06-01'), 'later 2027-03-10');
  saveItem(home, null, { ...HEDGE, name: 'Rose D', groupId: group });
  equal([when(home, '2026-06-01'), left(home, id, '2027-03-10')], ['later 2027-03-10', ['Rose A', 'Rose B', 'Rose D']]);
});
await test('a group that is moved leaves the rooms that stay', () => {
  const { home, group, ids, item } = roses();
  const room = saveItem(home, null, { ...HEDGE, name: 'Greenhouse', holds: true });
  saveItem(home, ids[0], { ...HEDGE, name: 'Rose A', insideId: room });
  equal(item(ids[0]).heldIn, 'garden');
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  saveItem(home, group, { ...HEDGE, name: 'Roses', areaId: house });
  equal(['insideId' in item(ids[0]), item(ids[0]).heldIn === house, membersIn(home, item(group)).length], [false, true, 3]);
  // A room takes an item away from a group that stays.
  saveItem(home, room, { ...HEDGE, name: 'Greenhouse', areaId: house });
  saveItem(home, ids[0], { ...HEDGE, name: 'Rose A', areaId: house, insideId: room });
  saveItem(home, room, { ...HEDGE, name: 'Greenhouse' });
  equal([roomOf(home, item(ids[0])).id, 'groupId' in item(ids[0]), membersIn(home, item(group))], [room, false, ['Rose B', 'Rose C']]);
  saveItem(home, ids[0], { ...HEDGE, name: 'Rose A', insideId: '' });
  equal('heldIn' in item(ids[0]), false);
});
await test('an item that the form of a group did not show stays in it', () => {
  const { home, group, ids, item } = roses();
  saveMembers(home, group, [ids[0]], ids.slice(0, 2));
  equal(membersIn(home, item(group)), ['Rose A', 'Rose C']);
});
await test('joining tasks keeps the earliest date and the notes, whatever the group has', () => {
  const today = '2026-03-20';
  const joined = (fields, prepare) => {
    const { home, group, ids } = roses();
    const own = saveTask(home, null, { ...PRUNE, notes: 'Dry day', ...fields, itemId: group }, '2026-01-01');
    completeTask(home, own, '2026-03-10');
    const id = saveTask(home, null, { ...PRUNE, notes: 'Gloves', ...fields, itemId: ids[0] }, '2026-01-01');
    prepare(home, id);
    joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), today);
    return [when(home, today), home.tasks[0].notes];
  };
  equal(joined({}, (home, id) => postponeTask(home, id, '2026-04-01')), ['coming 2026-04-01', 'Dry day\nGloves']);
  equal(joined({ notes: '' }, () => {}), ['now 2026-03-20', '']);
  equal(joined({}, (home, id) => postponeTask(home, id, '2028-01-01')), ['later 2027-03-10', 'Dry day\nGloves']);
  const season = { repeat: null, season: { from: 2, to: 3 } };
  equal(joined(season, () => {})[0], 'now 2026-03-20');
  equal(joined(season, (home, id) => completeTask(home, id, '2026-03-01'))[0], 'later 2027-02-01');
});
await test('a task done for a part of a group, then moved to another group, is to do for all of it', () => {
  const { home, group, ids } = roses();
  const other = saveItem(home, null, { ...HEDGE, name: 'Hedges', gathers: true });
  const hedge = saveItem(home, null, { ...HEDGE, groupId: other });
  const once = { ...PRUNE, repeat: null, itemId: group };
  const id = saveTask(home, null, once, '2026-03-01');
  completeTask(home, id, '2026-03-01', [ids[0]]);
  saveTask(home, id, { ...once, itemId: other }, '2026-03-02');
  equal([when(home, '2026-03-02'), left(home, id, '2026-03-02')], ['now null', ['Haie']]);
  completeTask(home, id, '2026-03-02', [hedge]);
  equal(when(home, '2026-03-02'), 'done null');
});
await test('joining tasks does not put off the one that the group already has', () => {
  const { home, group, ids } = roses();
  const own = saveTask(home, null, { ...PRUNE, itemId: group }, '2026-05-01');
  const add = () => { for (const id of ids.slice(0, 2)) saveTask(home, null, { ...PRUNE, itemId: id, due: '2026-12-01' }, '2026-05-01'); };
  const join = (fresh) => { add(); joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-05-01', fresh); return when(home, '2026-05-01'); };
  equal(join(), 'now null');
  // One that was only just added with the group takes the dates of its items.
  equal(join([own]), 'later 2026-12-01');
});
await test('joining tasks never cuts their notes', () => {
  const { home, group, ids } = roses();
  const notes = ['a', 'b'].map((letter) => letter.repeat(1500));
  notes.forEach((text, i) => saveTask(home, null, { ...PRUNE, itemId: ids[i], notes: text }, '2026-03-01'));
  joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-03-01');
  equal(tasksAbout(home, group)[0].notes, notes.join('\n'));
});
await test('joining the tasks of a season keeps the date that one was put off to', () => {
  const joined = (due) => {
    const { home, group, ids } = roses();
    const [a, b] = ids.map((itemId) => saveTask(home, null, { ...PRUNE, repeat: null, season: { from: 3, to: 4 }, itemId }, '2026-01-01'));
    deleteTask(home, home.tasks[2].id);
    completeTask(home, b, '2026-04-01');
    postponeTask(home, a, due);
    joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-05-10');
    return when(home, '2026-05-10');
  };
  equal([joined('2026-06-01'), joined('2028-06-01')], ['coming 2026-06-01', 'later 2027-03-01']);
});
await test('a task of a season is planned on a day, or no longer', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...PRUNE, repeat: null, season: { from: 2, to: 3 } }, '2026-01-01');
  postponeTask(home, id, '2026-02-20');
  equal([when(home, '2026-02-05'), when(home, '2026-02-21')], ['coming 2026-02-20', 'now 2026-03-31']);
  postponeTask(home, id, null);
  equal(when(home, '2026-02-05'), 'now 2026-03-31');
  postponeTask(home, id, '2026-02-20');
  completeTask(home, id, '2026-02-20');
  equal(when(home, '2026-02-21'), 'later 2027-02-01');
});
const PRUNING = { ...PRUNE, repeat: null, season: { from: 2, to: 3 } };
await test('skipping a late date after the season gives up this one, and not the next one', () => {
  const home = createHome();
  const id = saveTask(home, null, PRUNING, '2026-01-01');
  postponeTask(home, id, '2026-04-15');
  equal(when(home, '2027-01-20'), 'late 2026-04-15');
  skipTask(home, id, '2027-01-20');
  equal([when(home, '2027-01-20'), when(home, '2027-02-05')], ['coming 2027-02-01', 'now 2027-03-31']);
});
await test('what is skipped before its season, once its day went by, comes back the next year', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...PRUNING, season: { from: 4, to: 5 } }, '2026-01-01');
  postponeTask(home, id, '2026-03-10');
  equal(when(home, '2026-03-12'), 'now 2026-05-31');
  skipTask(home, id, '2026-03-12');
  equal(when(home, '2026-04-02'), 'later 2027-04-01');
});
await test('what was skipped still counts for the same time of the year when the season changes', () => {
  // The season, the day it is skipped, the new season, and when it is then to do.
  const changed = (former, day, season) => {
    const home = createHome();
    const id = saveTask(home, null, { ...PRUNING, season: { from: former[0], to: former[1] } }, '2026-01-01');
    skipTask(home, id, day);
    saveTask(home, id, { ...PRUNING, season: { from: season[0], to: season[1] } }, day);
    return when(home, day);
  };
  equal(changed([3, 4], '2026-03-10', [11, 12]), 'later 2026-11-01');
  equal(changed([3, 4], '2026-03-10', [3, 5]), 'later 2027-03-01');
  equal(changed([2, 3], '2027-01-20', [2, 4]), 'coming 2027-02-01'); // the one of 2026 was given up, late
  equal(changed([11, 2], '2027-01-10', [1, 2]), 'later 2028-01-01');
});
await test('a season chosen again after another repetition forgets the one that was skipped', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...PRUNING, season: { from: 3, to: 4 } }, '2026-01-01');
  skipTask(home, id, '2026-03-10');
  saveTask(home, id, { ...PRUNING, season: null, repeat: { every: 1, unit: 'year' } }, '2026-03-11');
  saveTask(home, id, { ...PRUNING, season: { from: 11, to: 12 } }, '2026-03-11');
  equal(when(home, '2026-03-11'), 'later 2026-11-01');
});
await test('the trade of a newer version is kept when tasks are joined, and in the journal', () => {
  const { home, group, ids } = roses();
  for (const itemId of ids) saveTask(home, null, { ...PRUNE, itemId }, '2026-03-01');
  for (const task of home.tasks) task.kind = 'chimney';
  joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-03-05');
  const [task] = tasksAbout(home, group);
  completeTask(home, task.id, '2026-03-05');
  equal([task.kind, home.entries[0].kind], ['chimney', 'chimney']);
});
await test('a second time planned in a season is to do until its end too', () => {
  const home = createHome();
  const id = saveTask(home, null, PRUNING, '2026-01-01');
  completeTask(home, id, '2026-02-05');
  postponeTask(home, id, '2026-03-10');
  equal(['2026-03-10', '2026-03-11', '2026-03-31', '2026-04-01'].map((day) => when(home, day)), ['now 2026-03-10', 'now 2026-03-31', 'now 2026-03-31', 'later 2027-02-01']); // the season itself was done
  completeTask(home, id, '2026-03-12');
  equal(when(home, '2026-03-12'), 'later 2027-02-01');
});
await test('changing the season of a task forgets the day it was planned', () => {
  const home = createHome();
  const id = saveTask(home, null, PRUNING, '2026-01-01');
  postponeTask(home, id, '2026-02-20');
  saveTask(home, id, { ...PRUNING, name: 'Prune well', due: '2026-02-20' }, '2026-01-10');
  equal(when(home, '2026-01-10'), 'later 2026-02-20'); // the same season
  saveTask(home, id, { ...PRUNING, season: { from: 9, to: 10 }, due: '2026-02-20' }, '2026-01-10');
  equal([when(home, '2026-01-10'), when(home, '2026-02-21')], ['later 2026-09-01', 'later 2026-09-01']);
});
await test('joined tasks that are no longer planned remember that their season was done', () => {
  const joined = (count) => {
    const { home, group, ids } = roses();
    for (const itemId of ids) {
      const id = saveTask(home, null, { ...PRUNING, itemId }, '2026-01-01');
      if (ids.indexOf(itemId) < count) completeTask(home, id, '2026-02-10');
      postponeTask(home, id, '2027-02-20');
    }
    joinTasks(home, group, sharedTasks(home, group).map(({ key }) => key), '2026-06-01');
    const planned = when(home, '2026-06-01');
    postponeTask(home, tasksAbout(home, group)[0].id, null);
    return [planned, when(home, '2026-06-01')];
  };
  equal([joined(3), joined(2)], [['later 2027-02-20', 'later 2027-02-01'], ['later 2027-02-20', 'late 2026-03-31']]);
});
await test('a group that is named from an item is the one of the area that has this name, or a new one', () => {
  const home = createHome();
  const house = saveArea(home, null, { name: 'House', icon: 'house' });
  const first = groupNamed(home, 'garden', ' Roses ');
  equal([home.items[0].name, home.items[0].gathers, home.items[0].areaId], ['Roses', true, 'garden']);
  equal([groupNamed(home, 'garden', 'roses') === first, groupNamed(home, house, 'Roses') === first, home.items.length], [true, false, 2]);
  throws(() => groupNamed(home, 'garden', ' '), 'nameRequired');
  equal(groupNamed(home, 'garden', 'Roses', first) === first, false); // never itself
  for (const one of home.items) deleteItem(home, one.id);
  equal(groupNamed(home, 'garden', 'Roses') === first, false);
});
await test('an item becomes a group, and lets go of what it contained once it is no longer one', () => {
  const home = createHome();
  const fields = { areaId: 'garden', name: 'Automatic watering', place: '', notes: '' };
  const id = saveItem(home, null, fields);
  const part = saveItem(home, null, { ...fields, name: 'Sprinkler' });
  saveItem(home, id, { ...fields, holds: false, gathers: true });
  saveMembers(home, id, [part]);
  saveItem(home, id, { ...fields, name: 'Watering' }); // nothing is said about it
  equal(home.items.map(({ gathers, groupId, heldIn }) => [gathers, groupId === id, heldIn]), [[true, false, undefined], [undefined, true, 'garden']]);
  saveItem(home, id, { ...fields, holds: false, gathers: false });
  saveItem(home, id, { ...fields, holds: false, gathers: true });
  equal(home.items.map(({ gathers, groupId, heldIn }) => [gathers, groupId, heldIn]), [[true, undefined, undefined], [undefined, undefined, undefined]]);
});
await test('a group that becomes a room in another area, or the other way round, leaves what it contained where it was', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Pool', icon: 'pool' });
  const fields = { areaId: 'garden', name: 'Well', notes: '' };
  const id = saveItem(home, null, { ...fields, gathers: true });
  saveItem(home, null, { ...fields, name: 'Pump', groupId: id });
  saveItem(home, id, { ...fields, areaId: pool, holds: true, gathers: false });
  const tank = saveItem(home, null, { ...fields, areaId: pool, name: 'Tank', gathers: true, insideId: id });
  saveItem(home, null, { ...fields, areaId: pool, name: 'Valve', groupId: tank });
  saveItem(home, id, { ...fields, holds: false, gathers: true });
  equal(home.items.map((one) => [one.name, one.areaId === 'garden', one.insideId, one.groupId === tank]), [['Well', true, undefined, false], ['Pump', true, undefined, false], ['Tank', false, undefined, false], ['Valve', false, undefined, true]]);
});

const SKIM = { areaId: 'garden', itemId: null, name: 'Skim', notes: '', repeat: { every: 1, unit: 'week' }, season: null, months: { from: 5, to: 9 }, due: null };
await test('a repeated task keeps the months it is limited to, which make no sense once or every year', () => {
  const home = createHome();
  const id = saveTask(home, null, SKIM, '2026-06-01');
  const [task] = home.tasks;
  equal(task.months, { from: 5, to: 9 });
  saveTask(home, id, { ...SKIM, months: undefined, name: 'Skimmers' }, '2026-06-01');
  equal(task.months, { from: 5, to: 9 });
  throws(() => saveTask(home, null, { ...SKIM, months: { from: 0, to: 9 } }, '2026-06-01'), 'repeatInvalid');
  for (const fields of [{ months: null }, { repeat: null }, { repeat: { every: 1, unit: 'year' } }, { season: { from: 5, to: 9 } }, { months: { from: 1, to: 12 } }]) {
    saveTask(home, id, SKIM, '2026-06-01');
    saveTask(home, id, { ...SKIM, ...fields }, '2026-06-01');
    equal('months' in task, false);
  }
});
await test('limiting a repeated task to some months takes its date with it, unless it is another one that is chosen', () => {
  const home = createHome();
  const id = saveTask(home, null, { ...SKIM, months: null, due: '2026-12-15' }, '2026-12-01');
  const due = () => nextDue(home.tasks[0], lastEntries(home).get(id));
  saveTask(home, id, { ...SKIM, due: '2026-12-15' }, '2026-12-01');
  equal([due(), plan(home, '2026-12-01').later[0].day], [null, '2027-05-01']);
  saveTask(home, id, { ...SKIM, due: '2027-04-20' }, '2026-12-01');
  equal(due(), '2027-04-20');
});
await test('the tasks of a group are only joined with the same months, and what was left of the period before is forgotten', () => {
  const home = createHome();
  const group = saveItem(home, null, { areaId: 'garden', name: 'Pools', notes: '', gathers: true });
  const items = ['Large', 'Small', 'Paddling'].map((name) => saveItem(home, null, { areaId: 'garden', name, notes: '', groupId: group }));
  items.forEach((itemId, i) => saveTask(home, null, { ...SKIM, itemId, months: i === 2 ? null : SKIM.months }, '2026-06-01'));
  const shared = sharedTasks(home, group);
  equal(shared.map(({ count }) => count), [2]);
  joinTasks(home, group, shared.map(({ key }) => key), '2026-06-01');
  const task = home.tasks.find(({ itemId }) => itemId === group);
  equal(task.months, { from: 5, to: 9 });
  completeTask(home, task.id, '2026-09-28', [items[0]]);
  equal([leftOf(home, task, '2026-09-30').length, leftOf(home, task, '2027-05-02').length], [2, 3]);
});

await test('a task is given to someone, then to nobody, and nothing else of it changes', () => {
  const home = createHome();
  const id = saveTask(home, null, { areaId: 'garden', itemId: null, name: 'Mow', notes: 'Short', repeat: null, season: null, due: '2026-05-20' }, '2026-05-01') ?? home.tasks[0].id;
  const { updatedAt, ...before } = structuredClone(home.tasks[0]);
  assignTask(home, id, 'p1');
  const { updatedAt: changed, ...given } = home.tasks[0];
  equal([given, changed >= updatedAt], [{ ...before, forId: 'p1' }, true]);
  assignTask(home, id, '');
  equal('forId' in home.tasks[0], false);
  throws(() => assignTask(home, 'none', 'p1'), 'notFound');
});
