// The entries of the guide that the person changed or added.
import { parseHome } from '../app/js/format.js';
import { entryFor, GUIDE } from '../app/js/guide.js';
import { cardsOf, removeCard, saveCard, usesOf } from '../app/js/guides.js';
import { merge } from '../app/js/merge.js';
import { MESSAGES } from '../app/js/i18n.js';
import { completeTask, deleteItem, followEntry, followsEntry, saveItem, saveTask, stepsToFollow } from '../app/js/model.js';
import { planned } from '../app/js/planning.js';
import { createHome, tasksAbout } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const card = (home, id) => cardsOf(home).find((one) => one.id === id);
const fields = (home, id) => card(home, id).tasks.map(({ id: task, name, repeat, season }) => ({ id: task, name, repeat, season }));
const MONTH = { every: 1, unit: 'month' };
const VACUUM = { name: ' Vacuum  cleaner ', words: 'hoover', section: 'house', icon: 'appliance', note: 'Unplug it.', tasks: [{ name: 'Empty it', repeat: MONTH, season: null }] };

await test('without any change, the entries are those of the app', () => {
  const home = createHome();
  equal([cardsOf(home).length, cardsOf(home).some(({ changed, own }) => changed || own)], [Object.keys(GUIDE).length, false]);
  equal(fields(home, 'smokeDetector'), [{ id: 'smokeTest', name: '', repeat: MONTH, season: null }, { id: 'smokeReplace', name: '', repeat: { every: 10, unit: 'year' }, season: null }]);
});
await test('an entry of the app is changed, and only what differs is saved', () => {
  const home = createHome();
  const [first, second] = fields(home, 'smokeDetector');
  equal(saveCard(home, 'smokeDetector', { tasks: [{ ...first, repeat: { every: 2, unit: 'month' } }, second, { name: 'Dust it', repeat: null, season: { from: 3, to: 4 } }] }), 'smokeDetector');
  const { changed, own, name, note, tasks } = card(home, 'smokeDetector');
  equal([changed, own, name, note, tasks.map(({ state, later, fixed }) => [state, later ?? false, fixed ?? false])], [true, false, '', undefined, [['changed', false, true], [null, true, false], ['added', false, true]]]);
  equal(home.guides[0].tasks[1], { id: 'smokeReplace', name: '' }); // it still follows the app
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  // Its note, and the name of a task.
  saveCard(home, 'smokeDetector', { note: 'On the ceiling.', tasks: [{ ...first, name: 'Press the button' }] });
  equal([card(home, 'smokeDetector').note, fields(home, 'smokeDetector')], ['On the ceiling.', [{ ...first, name: 'Press the button' }]]);
});
await test('an entry goes back to what it was, by asking it or by undoing each change', () => {
  const home = createHome();
  const before = fields(home, 'rose');
  const change = () => saveCard(home, 'rose', { tasks: before.slice(1) });
  change();
  removeCard(home, 'rose');
  equal([card(home, 'rose').changed, fields(home, 'rose')], [false, before]);
  change();
  equal([card(home, 'rose').changed, home.guides.length], [true, 1]);
  saveCard(home, 'rose', { tasks: before });
  equal([card(home, 'rose').changed, Boolean(home.guides[0].deletedAt)], [false, true]);
  // As it was from the start: nothing is saved.
  const other = createHome();
  saveCard(other, 'rose', { tasks: before });
  equal(other.guides, undefined);
});
await test('the months of the app follow the climate, and those that were chosen do not', () => {
  const home = createHome();
  const [first] = card(home, 'dahlia').tasks;
  equal([first.frost, first.fixed], ['after', undefined]);
  saveCard(home, 'dahlia', { tasks: fields(home, 'dahlia').map((task, i) => (i ? task : { ...task, season: { from: 4, to: 4 } })) });
  equal(card(home, 'dahlia').tasks.map(({ frost, fixed }) => [frost ?? null, fixed ?? false]), [[null, true], ['first', false]]);
});
await test('an added entry is found by its names, given to an item, changed and deleted', () => {
  const home = createHome();
  const id = saveCard(home, null, VACUUM);
  const own = card(home, id);
  equal([own.own, own.name, own.section, own.icon, own.note, own.tasks.length], [true, 'Vacuum cleaner', 'house', 'appliance', 'Unplug it.', 1]);
  const found = (name) => entryFor(name, (entry) => { const one = card(home, entry); return one.own ? `${one.name},${one.words}` : 'boiler'; }, [id, 'boiler']);
  equal(['Old hoover', 'Vacuum cleaners', 'Boiler', 'Sofa', ''].map(found), [id, id, 'boiler', null, null]);
  const item = saveItem(home, null, { areaId: 'garden', name: 'Hoover', place: '', notes: '', guide: id });
  equal(home.items[0].guide, id);
  saveCard(home, id, { ...VACUUM, words: '', tasks: fields(home, id) });
  equal([card(home, id).words, card(home, id).tasks[0].id === own.tasks[0].id], ['', true]);
  removeCard(home, id);
  equal([card(home, id), home.items[0].id === item, home.items[0].guide], [undefined, true, id]);
  throws(() => saveCard(home, id, VACUUM), 'notFound');
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('an entry needs a name, and tasks that make sense', () => {
  const home = createHome();
  throws(() => saveCard(home, null, { ...VACUUM, name: ' ' }), 'nameRequired');
  throws(() => saveCard(home, null, { ...VACUUM, tasks: [] }), 'guideTasks');
  throws(() => saveCard(home, null, { ...VACUUM, tasks: [{ name: ' ', repeat: MONTH, season: null }] }), 'nameRequired');
  throws(() => saveCard(home, null, { ...VACUUM, tasks: [{ name: 'a', repeat: { every: 0, unit: 'month' }, season: null }] }), 'repeatInvalid');
  throws(() => saveCard(home, null, { ...VACUUM, tasks: [{ name: 'a', repeat: null, season: { from: 0, to: 13 } }] }), 'repeatInvalid');
  equal(home.guides, undefined);
});
await test('what a newer version added to the entries is kept, and does not break the list', () => {
  const home = createHome();
  const updatedAt = '2026-12-01T10:00:00.000Z';
  home.guides = [{ id: 'spaceship', name: '', tasks: [{ id: 'x', name: '' }], updatedAt }, { id: 'g1', name: 'Kite', section: 'sky', icon: 'kite', color: 'red', tasks: [{ id: 'y', name: 'Fly', repeat: null, season: null }], updatedAt }, { id: 'boiler', name: '', tasks: [{ id: 'unknown', name: '' }, { id: 'boilerService', name: '' }], updatedAt }];
  const read = parseHome(JSON.stringify(home));
  equal([cardsOf(read).length, card(read, 'g1').section, card(read, 'g1').icon, card(read, 'boiler').tasks.length], [Object.keys(GUIDE).length + 1, 'other', 'other', 1]);
  saveCard(read, 'g1', { name: 'Kite', section: 'house', icon: 'tools', tasks: fields(read, 'g1') });
  equal(read.guides[1].color, 'red');
  for (const wrong of [{ guides: 1 }, { guides: [{ id: 'g', name: '', updatedAt }] }, { guides: [{ id: 'g', name: '', tasks: [{ id: 'x', name: 'a', repeat: 1 }], updatedAt }] }, { guides: [{ id: 'g', name: '', note: 1, tasks: [], updatedAt }] }]) throws(() => parseHome(JSON.stringify({ ...home, ...wrong })), 'invalidData');
});
await test('two devices that change the same entry keep the latest, and what each one added', () => {
  const [a, b] = [createHome(), createHome()];
  saveCard(a, 'rose', { tasks: fields(a, 'rose').slice(1) });
  const mine = saveCard(a, null, VACUUM);
  saveCard(b, 'rose', { note: 'Later', tasks: fields(b, 'rose') });
  b.guides[0].updatedAt = '2099-01-01T00:00:00.000Z';
  for (const both of [merge(a, b), merge(b, a)]) equal([card(both, 'rose').note, card(both, mine).name, both.guides.length], ['Later', 'Vacuum cleaner', 2]);
  equal(merge(a, createHome()).guides.length, 2); // a device that has none yet
});
await test('the items that are chosen follow an entry that changed, and the others keep their tasks', () => {
  const home = createHome();
  const areaId = home.areas[0].id;
  const TODAY = '2026-06-10';
  const WEEK = { every: 1, unit: 'week' };
  const task = (id, name, repeat = null, season = null) => ({ id, name, repeat, season });
  const before = [task('a', 'Sheets', WEEK), task('b', 'Vacuum', MONTH), task('c', 'Rotate', { every: 6, unit: 'month' }), task('d', 'Prune', null, { from: 3, to: 4 })];
  const after = [task('a', 'Sheets', { every: 2, unit: 'week' }), task('b', 'Vacuum the bed', MONTH), task('d', 'Prune', null, { from: 9, to: 10 }), task('e', 'Screws', { every: 1, unit: 'year' })];
  const add = (name, tasks) => {
    const id = saveItem(home, null, { areaId, name, place: '', notes: '' });
    for (const { name: text, repeat, season } of tasks) saveTask(home, null, { areaId, itemId: id, name: text, notes: 'Mine', repeat, season, due: null }, TODAY);
    return id;
  };
  const shown = (id) => tasksAbout(home, id).map(({ name, repeat, season, notes }) => [name, repeat?.every ?? null, season?.from ?? null, notes]);
  const [one, other] = [add('Bed', before), add('Other bed', before)];
  // A period of the person that the entry did not touch stays, and a task that was left out is not added.
  const own = add('Cot', [task('', 'vacuum', { every: 3, unit: 'month' }), task('', 'Wax', MONTH)]);
  const done = completeTask(home, tasksAbout(home, one)[0].id, '2026-06-08');
  const kept = shown(other);
  equal([followsEntry(home, one, before), followsEntry(home, one, after), followsEntry(home, own, before)], [true, false, false]);
  followEntry(home, [one, own], before, after, TODAY);
  equal(shown(one), [['Sheets', 2, null, 'Mine'], ['Vacuum the bed', 1, null, 'Mine'], ['Prune', null, 9, 'Mine'], ['Screws', 1, null, '']]);
  equal(shown(own), [['Vacuum the bed', 3, null, 'Mine'], ['Wax', 1, null, 'Mine'], ['Screws', 1, null, '']]);
  equal(shown(other), kept);
  equal(planned(tasksAbout(home, one)[0], home.entries[0], TODAY).day, '2026-06-22'); // two weeks after it was done
  equal([followsEntry(home, one, after), stepsToFollow(home, one, before, after).length, home.entries.find(({ id }) => id === done).name], [true, 0, 'Sheets']);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('what a newer version saved in an entry stays when it is changed here', () => {
  const home = createHome();
  const updatedAt = '2026-12-01T10:00:00.000Z';
  home.guides = [{ id: 'smokeDetector', name: '', tasks: [{ id: 'smokeNew', name: '' }, { id: 'smokeTest', name: '' }], updatedAt }, { id: 'own', name: 'Robot', section: 'robots', icon: 'robot', tasks: [{ id: 'r1', name: 'Clean' }], updatedAt }];
  saveCard(home, 'smokeDetector', { note: 'High.', tasks: fields(home, 'smokeDetector') });
  equal(home.guides[0].tasks.map(({ id }) => id).sort(), ['smokeNew', 'smokeTest']);
  const change = (more) => saveCard(home, 'own', { name: 'Robot', tasks: fields(home, 'own'), section: 'other', icon: '', ...more });
  change({});
  equal([home.guides[1].section, home.guides[1].icon, card(home, 'own').section], ['robots', 'robot', 'other']);
  change({ section: 'house', icon: 'tools' });
  equal([home.guides[1].section, home.guides[1].icon], ['house', 'tools']);
});
await test('following an entry: the date of a repetition is not the one of a season', () => {
  const home = createHome();
  const id = saveItem(home, null, { areaId: 'garden', name: 'Hedge', place: '', notes: '' });
  const plain = { id: 'a', name: 'Cut', repeat: { every: 1, unit: 'year' }, season: null };
  saveTask(home, null, { areaId: 'garden', itemId: id, name: 'Cut', notes: '', repeat: plain.repeat, season: null, due: '2027-06-10' }, '2026-06-10');
  followEntry(home, [id], [plain], [{ ...plain, repeat: null, season: { from: 9, to: 10 } }], '2026-06-10');
  equal([home.tasks[0].due, planned(home.tasks[0], undefined, '2026-06-10').day], [null, '2026-09-01']);
});
await test('following an entry: a new task goes to the group once, and the language of the names does not matter', () => {
  const home = createHome();
  const add = (name, more) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', guide: 'rose', ...more });
  const group = add('Roses', { gathers: true });
  const [red, white] = [add('Red', { groupId: group }), add('White', { groupId: group })];
  const prune = { id: 'p', name: 'Prune', names: ['Tailler', 'Prune'], repeat: MONTH, season: null };
  saveTask(home, null, { areaId: 'garden', itemId: group, name: 'Tailler', notes: '', repeat: MONTH, season: null, due: null }, '2026-06-10');
  equal([group, red, white].map((id) => followsEntry(home, id, [prune])), [true, true, true]);
  const after = [{ ...prune, repeat: { every: 2, unit: 'month' } }, { id: 'f', name: 'Feed', repeat: MONTH, season: null }];
  equal([group, red, white].map((id) => stepsToFollow(home, id, [prune], after).length), [2, 0, 0]);
  followEntry(home, [group, red, white], [prune], after, '2026-06-10');
  equal(home.tasks.map(({ name, itemId, repeat }) => [name, itemId === group, repeat.every]), [['Tailler', true, 2], ['Feed', true, 1]]);
});
await test('an entry that was added comes back as it was saved, up to the limits of its dates', () => {
  const home = createHome();
  const YEARS = { every: 999, unit: 'year' };
  const id = saveCard(home, null, { ...VACUUM, tasks: [{ name: 'Empty it', repeat: YEARS, season: null }, { name: 'Sort it', repeat: null, season: { from: 12, to: 1 } }, { name: 'Dry it', repeat: null, season: { from: 1, to: 12 } }] });
  equal(fields(home, id).map(({ name, repeat, season }) => [name, repeat, season]), [['Empty it', YEARS, null], ['Sort it', null, { from: 12, to: 1 }], ['Dry it', null, { from: 1, to: 12 }]]);
  const { own, changed, noted, section, icon, words } = card(home, id);
  equal([own, changed, noted, section, icon, words], [true, false, false, 'house', 'appliance', 'hoover']);
  for (const wrong of [{ repeat: { every: 1000, unit: 'day' }, season: null }, { repeat: null, season: { from: 0, to: 4 } }, { repeat: null, season: { from: 3, to: 13 } }]) throws(() => saveCard(home, null, { ...VACUUM, tasks: [{ name: 'X', ...wrong }] }), 'repeatInvalid');
  // An unknown section or icon only stays if there was one.
  saveCard(home, id, { name: 'Vacuum', tasks: fields(home, id), section: 'other', icon: '' });
  equal([home.guides[0].section, home.guides[0].icon], ['other', '']);
});
await test('an item only follows an entry with the same task and the same dates', () => {
  const home = createHome();
  const id = saveItem(home, null, { areaId: 'garden', name: 'Bed', place: '', notes: '' });
  saveTask(home, null, { areaId: 'garden', itemId: id, name: 'Sheets', notes: '', repeat: MONTH, season: null, due: null }, '2026-06-10');
  const wanted = { id: 'a', name: 'Sheets', repeat: MONTH, season: null };
  equal([wanted, { ...wanted, repeat: null }, { ...wanted, name: 'Pillows' }].map((task) => followsEntry(home, id, [task])), [true, false, false]);
});
await test('an added entry tells if it fears frost or dryness, and those of the app keep theirs', () => {
  const home = createHome();
  equal([card(home, 'dahlia'), card(home, 'fir'), card(home, 'bed')].map(({ tender, thirsty }) => [tender, thirsty]), [[true, false], [false, true], [false, false]]);
  const id = saveCard(home, null, { ...VACUUM, tender: true, thirsty: true });
  const needs = () => [card(home, id).tender, card(home, id).thirsty];
  equal([needs(), JSON.stringify(parseHome(JSON.stringify(home))) === JSON.stringify(home)], [[true, true], true]);
  saveCard(home, id, { ...VACUUM, thirsty: false }); // what is not told stays
  equal([needs(), 'thirsty' in home.guides[0]], [[true, false], false]);
  saveCard(home, 'dahlia', { note: 'X', tender: false, tasks: fields(home, 'dahlia') });
  equal([card(home, 'dahlia').tender, 'tender' in home.guides[1]], [true, false]);
  throws(() => parseHome(JSON.stringify({ ...home, guides: [{ ...home.guides[0], tender: 'yes' }] })), 'invalidData');
});
await test('each entry tells how many items have it, without counting a group on top of them', () => {
  const home = createHome();
  const add = (guide, more) => saveItem(home, null, { areaId: 'garden', name: 'X', place: '', notes: '', guide, ...more });
  const [first] = [add('bed'), add('bed'), add('')];
  const roses = add('rose', { gathers: true });
  equal([...usesOf(home)], [['bed', 2], ['rose', 1]]); // a group alone counts
  for (const guide of ['rose', 'rose', 'lavender']) add(guide, { groupId: roses });
  deleteItem(home, first);
  equal([...usesOf(home)].sort(), [['bed', 1], ['lavender', 1], ['rose', 2]]);
});
await test('a task that the app adds later is shown in an entry that was changed, and one that was removed stays so', () => {
  const ids = (home) => card(home, 'pool').tasks.map(({ id }) => id);
  const all = GUIDE.pool.tasks.map(({ id }) => id);
  // Changed before 0.15, without the winter: the four weekly tasks came since.
  const home = createHome();
  home.guides = [{ id: 'pool', name: '', note: 'Mine', tasks: [{ id: 'poolStart', name: '' }], updatedAt: '2026-12-29T10:00:00.000Z' }];
  equal([ids(home), card(home, 'pool').note], [all.filter((id) => id !== 'poolWinter'), 'Mine']);
  // One of them is removed: it does not come back.
  saveCard(home, 'pool', { note: 'Mine', tasks: fields(home, 'pool').filter(({ id }) => id !== 'poolWater') });
  equal([ids(home).includes('poolWater'), ids(home).includes('poolWinter'), home.guides[0].known], [false, false, all]);
  // One that a later version adds, and what a newer version knew is kept.
  home.guides[0].known = ['poolWater', 'poolWinter', 'later'];
  home.guides[0].tasks = [{ id: 'poolStart', name: '' }];
  equal(ids(home), all.filter((id) => !['poolWater', 'poolWinter'].includes(id)));
  saveCard(home, 'pool', { tasks: fields(home, 'pool') });
  equal(home.guides[0].known.includes('later'), true);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  throws(() => parseHome(JSON.stringify({ ...home, guides: [{ ...home.guides[0], known: 'all' }] })), 'invalidData');
  // An entry that was added has no such list.
  const id = saveCard(home, null, VACUUM);
  equal('known' in home.guides.find((one) => one.id === id), false);
});
const withMonths = (home, id) => card(home, id).tasks.map(({ id: task, name, repeat, season, months = null }) => ({ id: task, name, repeat, season, months }));
await test('the months of a repetition are those of the app until the person changes them, apart from the task', () => {
  const home = createHome();
  const change = (months, more = {}) => saveCard(home, 'palm', { tasks: withMonths(home, 'palm').map((task) => (task.id === 'palmPests' ? { ...task, months, ...more } : task)) });
  const pests = () => { const { months, ownMonths, state } = card(home, 'palm').tasks[1]; return [months, Boolean(ownMonths), state]; };
  const usual = { from: 3, to: 10 };
  equal(pests(), [usual, false, null]);
  change(usual);
  equal(home.guides, undefined);
  change({ from: 4, to: 9 });
  equal([pests(), home.guides[0].periods, home.guides[0].tasks.find(({ id }) => id === 'palmPests')], [[{ from: 4, to: 9 }, true, 'changed'], { palmPests: { from: 4, to: 9 } }, { id: 'palmPests', name: '' }]);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  // A change that says nothing about them leaves them.
  saveCard(home, 'palm', { note: 'Look up.', tasks: fields(home, 'palm') });
  equal(pests()[0], { from: 4, to: 9 });
  change(null);
  equal([pests(), home.guides[0].periods], [[undefined, true, 'changed'], { palmPests: null }]);
  // Another repetition keeps the months of the app.
  change(usual, { repeat: { every: 2, unit: 'week' } });
  equal([pests(), 'periods' in home.guides[0]], [[usual, false, 'changed'], false]);
  throws(() => change({ from: 0, to: 9 }), 'repeatInvalid');
  for (const periods of [null, [], 'x', { palmPests: {} }, { palmPests: { from: 1, to: 13 } }]) throws(() => parseHome(JSON.stringify({ ...home, guides: [{ ...home.guides[0], periods }] })), 'invalidData');
});
await test('an item that has the tasks of an entry follows it, whatever is in their names', () => {
  for (const messages of Object.values(MESSAGES)) {
    for (const [entry, { tasks }] of Object.entries(GUIDE)) {
      const home = createHome();
      const id = saveItem(home, null, { areaId: 'garden', name: 'Any', place: '', notes: '' });
      const plain = tasks.map(({ id: task, repeat = null, season = null, months }) => ({ id: task, name: messages[`care.${task}`], repeat, season, months }));
      for (const task of plain) saveTask(home, null, { areaId: 'garden', itemId: id, notes: '', due: null, ...task }, '2026-06-10');
      equal([entry, followsEntry(home, id, plain)], [entry, true]);
    }
  }
});
await test('the items that follow an entry get its months, and lose them with it', () => {
  const home = createHome();
  const id = saveItem(home, null, { areaId: 'garden', name: 'Pool', place: '', notes: '' });
  const plain = { id: 'a', name: 'Skim', repeat: { every: 1, unit: 'week' }, season: null };
  const limited = { ...plain, months: { from: 5, to: 10 } };
  const once = { ...plain, repeat: null, season: { from: 5, to: 10 } };
  followEntry(home, [id], [], [once], '2026-06-10');
  const steps = (before, after) => { const count = stepsToFollow(home, id, [before], [after]).length; followEntry(home, [id], [before], [after], '2026-06-10'); return [count, home.tasks[0].months, followsEntry(home, id, [after])]; };
  equal([steps(once, limited), steps(limited, limited), steps(limited, plain)], [[1, limited.months, true], [0, limited.months, true], [1, undefined, true]]);
  equal(followsEntry(home, id, [limited]), false);
});
