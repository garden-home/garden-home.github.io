// The changes a person can make.
import { parseHome } from '../app/js/format.js';
import { addTasks, completeTask, deleteArea, deleteEntry, deleteItem, deleteTask, postponeTask, saveArea, saveEntry, saveItem, saveTask } from '../app/js/model.js';
import { plan } from '../app/js/planning.js';
import { areaOf, areas, createHome, arranged, iconOf, ICONS, ITEM_ICONS, itemsInside, journal, roomOf, searchItems } from '../app/js/records.js';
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
  const id = saveItem(home, null, { areaId: 'garden', name: ' La  haie ', place: ' Côté   nord ', notes: ' Une ligne\nUne autre ' });
  const { updatedAt, ...item } = home.items[0];
  equal(item, { id, areaId: 'garden', name: 'La haie', place: 'Côté nord', notes: 'Une ligne\nUne autre' });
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
  for (const [name, place, notes] of [['Tondeuse', 'Garage', ''], ['Érable', 'Au fond', 'Planté en 2020'], ['haie', 'Fond du jardin', '']]) saveItem(home, null, { ...HEDGE, name, place, notes });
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
  const lines = (query) => arranged(home, searchItems(home, null, query)).map(({ item: { name }, room: around }) => [name, around?.name ?? null]);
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
