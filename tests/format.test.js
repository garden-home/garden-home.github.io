// Reading the saved data, whatever its version.
import { FORMAT, migrate, parseHome } from '../app/js/format.js';
import { areas, createHome } from '../app/js/records.js';
import { equal, read, test, throws } from './harness.js';

const changed = (change) => {
  const home = createHome();
  home.items.push({ id: 'i', areaId: 'garden', name: 'Haie', place: '', notes: '', updatedAt: '2026-12-01T10:00:00.000Z' });
  const dates = { createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' };
  home.tasks.push({ id: 't', areaId: 'garden', itemId: 'i', name: 'Tailler', notes: '', repeat: { every: 1, unit: 'week' }, season: null, due: '2026-12-01', dueFrom: null, ...dates });
  home.entries.push({ id: 'e', taskId: 't', areaId: 'garden', itemId: null, name: 'Tailler', date: '2026-12-01', comment: '', ...dates });
  change(home);
  return JSON.stringify(home);
};

await test('every format ever published is still read', async () => {
  for (let n = 1; n <= FORMAT; n++) {
    const home = parseHome(await read(`formats/v${n}.json`));
    equal([home.version, areas(home).map((a) => a.name), home.items.length, home.tasks.length, home.entries.length], [FORMAT, ['', 'Piscine fictive'], 1, 2, 2]);
  }
});
await test('what this version does not know is kept', () => {
  const text = changed((home) => { home.later = [1]; home.areas[0].later = 'a'; });
  equal(JSON.stringify(parseHome(text)), text);
});
await test('damaged data is refused', () => {
  for (const text of ['', 'null', '[]', '{}', '{"version":0}', '{"version":1}', '{"version":1,"areas":[]}',
    changed((home) => { home.version = '1'; }),
    changed((home) => { home.areas = {}; }),
    ...['items', 'tasks', 'entries'].map((key) => changed((home) => { delete home[key]; })),
    ...['id', 'areaId', 'itemId', 'name', 'notes', 'repeat', 'season', 'due', 'dueFrom', 'createdAt', 'updatedAt'].map((key) => changed((home) => { delete home.tasks[0][key]; })),
    ...['id', 'taskId', 'areaId', 'itemId', 'name', 'date', 'comment', 'createdAt', 'updatedAt'].map((key) => changed((home) => { delete home.entries[0][key]; })),
    ...[{ every: 0, unit: 'day' }, { every: 1.5, unit: 'day' }, { every: 1, unit: 'hour' }].map((repeat) => changed((home) => { home.tasks[0].repeat = repeat; })),
    ...[{ from: 0, to: 3 }, { from: 2, to: 13 }, { from: 2.5, to: 3 }, { from: 2 }, { from: 2, to: 3, since: '' }].map((season) => changed((home) => { home.tasks[0].season = { since: '2026-01-01', ...season }; })),
    ...[null, 5, { from: 5 }, { from: 0, to: 9 }, { from: 5, to: 13 }].map((months) => changed((home) => { home.tasks[0].months = months; })),
    changed((home) => { home.tasks[0].due = '2026-02-30'; }),
    ...['id', 'areaId', 'name', 'place', 'notes', 'updatedAt'].map((key) => changed((home) => { delete home.items[0][key]; })),
    changed((home) => { home.areas[0] = null; }),
    changed((home) => { home.areas[0].id = ''; }),
    changed((home) => { home.areas[0].name = null; }),
    changed((home) => { home.areas[0].icon = 3; }),
    changed((home) => { home.areas[0].updatedAt = '2026-99-01T10:00:00.000Z'; }),
    changed((home) => { home.areas[0].updatedAt = 'yesterday'; }),
    changed((home) => { home.areas.push({ ...home.areas[0], id: 'b', deletedAt: true }); }),
    changed((home) => { home.areas[0].deletedAt = '2026-12-01T10:00:00.000Z'; })]) throws(() => parseHome(text), 'invalidData');
});
const drawn = (change = () => {}) => changed((home) => {
  const { updatedAt } = home.items[0];
  home.items[0].spot = { levelId: 'ground', x: 1, y: 2.5 };
  home.plan = {
    levels: [{ id: 'outside', name: '', floor: null, updatedAt }, { id: 'ground', name: '', floor: 0, updatedAt }],
    shapes: [{ id: 's', levelId: 'ground', kind: 'room', name: 'Pièce fictive', points: [[0, 0], [4, 0], [4, 3]], updatedAt }],
    openings: [{ id: 'o', levelId: 'ground', kind: 'door', x: 2, y: 0, angle: 0, width: 0.9, updatedAt }],
  };
  change(home.plan, home);
});
await test('a plan is accepted, with the kinds of a newer version', () => {
  for (const text of [drawn(), drawn((plan) => { plan.shapes[0].group = 'g'; }), drawn((plan) => { plan.shapes[0].kind = 'cave'; plan.openings[0].kind = 'hatch'; plan.later = 1; }), drawn((plan) => { Object.assign(plan.openings[0], { kind: 'gate', style: 'electricGate' }); }), drawn((plan) => { plan.openings[0].style = 'revolving'; })]) equal(JSON.stringify(parseHome(text)), text);
});
await test('a damaged plan is refused', () => {
  for (const text of [
    ...['levels', 'shapes', 'openings'].map((key) => drawn((plan) => { delete plan[key]; })),
    ...['', 1, null].map((group) => drawn((plan) => { plan.shapes[0].group = group; })),
    ...['id', 'name', 'floor', 'updatedAt'].map((key) => drawn((plan) => { delete plan.levels[0][key]; })),
    ...['id', 'levelId', 'kind', 'name', 'points', 'updatedAt'].map((key) => drawn((plan) => { delete plan.shapes[0][key]; })),
    ...['id', 'levelId', 'kind', 'x', 'y', 'angle', 'width', 'updatedAt'].map((key) => drawn((plan) => { delete plan.openings[0][key]; })),
    ...[[], [[0, 0], [1, 1]], [[0, 0], [1, 1], [1]], [[0, 0], [1, 1], [1, '2']], [[0, 0], [1, 1], null]].map((points) => drawn((plan) => { plan.shapes[0].points = points; })),
    drawn((plan) => { plan.levels[1].floor = 0.5; }),
    drawn((plan) => { plan.openings[0].width = 0; }),
    drawn((plan) => { plan.openings[0].style = ''; }),
    drawn((plan, home) => { home.plan = null; }),
    ...[null, {}, { levelId: 'ground', x: 1 }, { levelId: '', x: 1, y: 1 }].map((spot) => drawn((plan, home) => { home.items[0].spot = spot; })), ...['', 1, null].map((id) => drawn((plan, home) => { home.items[0].insideId = id; })), drawn((plan, home) => { home.items[0].shapeId = 1; }), drawn((plan, home) => { home.items[0].groupId = ''; }), drawn((plan, home) => { home.items[0].heldIn = 1; }), drawn((plan, home) => { home.items[0].gathers = 1; }),
    ...[{ partOf: 1 }, { doneIds: 'a' }, { doneIds: [1] }, { leftIds: 1 }, { round: -1 }, { round: 1.5 }, { skipped: 1 }, { season: '2026' }].map((fields) => drawn((plan, home) => { Object.assign(home.entries[0], fields); })), ...[1, null, 'yes'].map((holds) => drawn((plan, home) => { home.items[0].holds = holds; })), ...['', 1, null].map((icon) => drawn((plan, home) => { home.items[0].icon = icon; }))]) throws(() => parseHome(text), 'invalidData');
});
await test('data from a newer version is refused, and said so', () => throws(() => parseHome(changed((home) => { home.version = FORMAT + 1; })), 'newerData'));
await test('the first and last months are accepted', () => {
  for (const text of [changed((home) => { home.tasks[0].season = { from: 12, to: 1, since: '2026-01-01' }; }), changed((home) => { home.tasks[0].months = { from: 12, to: 1 }; })]) equal(JSON.stringify(parseHome(text)), text);
});
await test('migrations follow each other, without changing the original', () => {
  const data = { version: 1, list: [] };
  const step = (n) => (d) => { d.list.push(n); return d; };
  equal([migrate(data, { 1: step(1), 2: step(2) }, 3), data], [{ version: 3, list: [1, 2] }, { version: 1, list: [] }]);
});
const troubled = (change = () => {}) => changed((home) => {
  const { updatedAt } = home.items[0];
  home.problems = [{ id: 'p', areaId: 'garden', itemId: null, name: 'Fuite fictive', notes: '', action: 'repair', priority: 'normal', since: '2026-12-01', solved: null, createdAt: updatedAt, updatedAt }];
  change(home.problems[0], home);
});
await test('problems are accepted, with the action and the priority of a newer version', () => {
  for (const text of [troubled(), troubled((problem) => { problem.action = 'later'; problem.priority = 'later'; problem.kind = 'later'; problem.part = { id: 'gone', side: 1, at: 0.5 }; problem.solved = '2026-12-02'; problem.spot = { levelId: 'gone', x: 1, y: 2 }; problem.photo = 1; })]) equal(JSON.stringify(parseHome(text)), text);
});
await test('damaged problems are refused', () => {
  for (const text of [
    ...['id', 'areaId', 'itemId', 'name', 'notes', 'action', 'priority', 'since', 'solved', 'createdAt', 'updatedAt'].map((key) => troubled((problem) => { delete problem[key]; })),
    troubled((problem) => { problem.since = '2026-02-30'; }),
    ...[1, {}, { id: '' }, { id: 's', side: -1, at: 0 }, { id: 's', side: 0 }, { id: 's', side: 0, at: 2 }, { id: 's', at: 0 }].map((part) => troubled((problem) => { problem.part = part; })), troubled((problem) => { problem.kind = ''; }),
    troubled((problem) => { problem.solved = ''; }),
    troubled((problem) => { problem.spot = null; }),
    troubled((problem, home) => { home.problems = null; }),
    troubled((problem, home) => { home.problems = {}; })]) throws(() => parseHome(text), 'invalidData');
});
await test('a photo is checked: its id is the name of a file', () => {
  const pictured = (change = () => {}) => changed((home) => {
    const photo = { id: 'p-1_a', about: 'i1', width: 4, height: 3, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' };
    change(photo);
    home.photos = [photo];
  });
  for (const text of [pictured(), pictured((photo) => { photo.about = 'gone'; photo.later = 1; photo.deletedAt = photo.updatedAt; })]) equal(JSON.stringify(parseHome(text)), text);
  for (const wrong of [{ id: '../x' }, { id: 'a/b' }, { id: '' }, { id: 'a.b' }, { id: 'x'.repeat(65) }, { about: null }, { width: 0 }, { height: 1.5 }, { width: '4' }, { createdAt: 'x' }]) throws(() => parseHome(pictured((photo) => Object.assign(photo, wrong))), 'invalidData');
  throws(() => parseHome(changed((home) => { home.photos = {}; })), 'invalidData');
});
await test('the data at the limits of what is accepted can still be read', () => {
  const updatedAt = '2026-12-01T10:00:00.000Z';
  const base = { updatedAt, createdAt: updatedAt, name: 'X', notes: '', areaId: 'garden', itemId: null };
  const item = (id, more) => ({ id, areaId: 'garden', name: 'X', place: '', notes: '', updatedAt, ...more });
  const entry = (id, skipped) => ({ ...base, id, taskId: null, date: '2026-12-01', comment: '', skipped, byId: 'h1' });
  const home = {
    ...createHome(),
    items: [item('i1', { part: { id: 's1', side: 0, at: 0 }, holds: false, gathers: false }), item('i2', { part: { id: 's1', side: 0, at: 1 } }), item('i3', { part: { id: 'w1' } })],
    entries: [entry('e1', true), entry('e2', false)],
    people: [{ id: 'h1', name: 'A', outside: false, updatedAt }, { id: 'h2', name: 'B', outside: true, trade: '', updatedAt }],
    guides: [{ id: 'bed', name: '', tasks: [{ id: 'a', name: '', repeat: null, season: null }, { id: 'b', name: '', season: { from: 1, to: 12 } }], updatedAt }],
  };
  equal(parseHome(JSON.stringify(home)), home);
  const wrong = [{ items: [item('i1', { part: { id: 's1', side: 0, at: 1.1 } })] }, { items: [item('i1', { part: { id: 's1', side: -1, at: 0 } })] }, { items: [item('i1', { part: { id: 's1', side: 0, at: '0' } })] },
    { guides: [{ ...home.guides[0], tasks: [{ id: 'a', name: '', season: { from: 1, to: 13 } }] }] }];
  for (const more of wrong) throws(() => parseHome(JSON.stringify({ ...home, ...more })), 'invalidData');
});
