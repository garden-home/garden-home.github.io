// What a place changes to the guide, and what its weather asks for.
import { adviceOf, frostsOf, monthsAt, seasonAt } from '../app/js/climate.js';
import { GUIDE } from '../app/js/guide.js';
import { removeCard, saveCard } from '../app/js/guides.js';
import { saveItem, saveMembers } from '../app/js/model.js';
import { createHome } from '../app/js/records.js';
import { equal, test } from './harness.js';

const task = (entry, id) => GUIDE[entry].tasks.find((one) => one.id === id);
const months = (entry, id, place) => { const { season } = seasonAt(task(entry, id), place); return [season.from, season.to]; };
const north = (last, first) => ({ latitude: 45, longitude: 5, frosts: { last, first } });

await test('the usual frosts are the latest before the summer and the earliest after it, in both hemispheres', () => {
  const days = [['2024-01-10', -5], ['2024-04-12', 0], ['2024-07-02', 9], ['2024-11-20', -1], ['2025-04-02', -2], ['2025-05-01', 0.1], ['2025-10-30', -0.5]].map(([day, min]) => ({ day, min }));
  equal(frostsOf(days, 45), { last: '04-12', first: '10-30' });
  equal(frostsOf([['2024-05-20', -1], ['2024-06-25', -4], ['2024-09-10', -1]].map(([day, min]) => ({ day, min })), -35), { last: '09-10', first: '05-20' });
  equal(frostsOf([{ day: '2024-01-10', min: 3 }], 45), { last: null, first: null });
});
await test('the tasks about frost follow the usual frosts, and the others do not move', () => {
  const mild = north('03-05', '12-10');
  const cold = north('05-12', '10-04');
  equal([null, mild, cold].map((place) => months('dahlia', 'dahliaPlant', place)), [[5, 6], [4, 5], [6, 7]]);
  equal([null, mild, cold].map((place) => months('dahlia', 'dahliaLift', place)), [[10, 11], [12, 1], [10, 11]]);
  equal([null, mild, cold].map((place) => months('outdoorTap', 'tapDrain', place)), [[10, 11], [11, 12], [9, 10]]);
  equal(months('banana', 'bananaUnwrap', cold), [6, 7]);
  equal([null, mild, cold].map((place) => months('apple', 'fruit', place)), [[11, 2], [11, 2], [11, 2]]);
  equal(seasonAt(task('boiler', 'boilerService'), cold), { season: null, useless: false });
});
await test('what a frost kills never goes out before the usual last one', () => {
  for (let day = 1; day < 180; day += 1) {
    const last = new Date(Date.UTC(2025, 0, day)).toISOString().slice(5, 10);
    const [from] = months('pelargonium', 'pelargoniumOut', north(last, '11-10'));
    equal([last, `${String(from).padStart(2, '0')}-01` > last], [last, true]);
  }
});
await test('a protection is useless where it never freezes', () => {
  const place = north(null, null);
  equal(seasonAt(task('banana', 'bananaProtect'), place).useless, true);
  equal(seasonAt(task('dahlia', 'dahliaPlant'), place), { season: { from: 5, to: 6 }, useless: false });
});
await test('the seasons are the other way round in the south, and wait for the frosts to be known', () => {
  const place = { latitude: -35, longitude: 150 };
  equal(months('apple', 'fruit', place), [5, 8]);
  equal(months('dahlia', 'dahliaPlant', place), [11, 12]);
  equal(months('dahlia', 'dahliaPlant', { ...place, frosts: { last: '09-20', first: '05-20' } }), [11, 12]);
  equal(months('dahlia', 'dahliaPlant', { latitude: 45, longitude: 5 }), [5, 6]);
});
await test('the weather tells about a frost and a dry spell only for the items concerned', () => {
  const home = createHome();
  for (const [name, guide] of [['Bananier', 'banana'], ['Dahlia', 'dahlia'], ['Pommier', 'apple'], ['Banc', '']]) saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', guide });
  const today = '2026-05-10';
  const days = (change) => Array.from({ length: 14 }, (_, i) => ({ day: `2026-05-${String(3 + i).padStart(2, '0')}`, min: 8, max: 24, rain: 0, ...change(i) }));
  const summary = (forecast, areaId) => { const { frost, dry } = adviceOf(home, forecast, today, areaId); return [frost && [frost.day, frost.min, ...frost.items.map(({ name }) => name)], dry.map(({ name }) => name)]; };
  equal(summary(days(() => ({}))), [null, ['Bananier']]);
  // Yesterday's frost is over. The next one counts.
  equal(summary(days((i) => ({ min: i === 6 ? -3 : i === 9 ? -1.4 : 5, max: 12 }))), [['2026-05-12', -1.4, 'Bananier', 'Dahlia'], []]);
  equal(summary(days((i) => ({ rain: i === 8 ? 12 : 0 }))), [null, []]);
  equal(summary(days(() => ({ min: -1 })), 'elsewhere'), [null, []]);
  // Received a week ago, or cut short: it says nothing.
  equal(summary(days(() => ({ min: 4 })).slice(0, 8)), [null, []]);
  equal(summary([]), [null, []]);
});
await test('the weather names a group rather than each of its items', () => {
  const home = createHome();
  const add = (name, guide, more) => saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', guide, ...more });
  const ids = [add('Dahlia A', 'dahlia'), add('Dahlia B', 'dahlia')];
  const group = add('Dahlias', 'dahlia', { gathers: true });
  const cold = [{ day: '2026-05-10', min: -2, max: 10, rain: 5 }];
  const told = () => adviceOf(home, cold, '2026-05-10').frost.items.map(({ name }) => name);
  saveMembers(home, group, [ids[0]]);
  equal(told(), ['Dahlia B', 'Dahlias']);
  saveItem(home, group, { areaId: 'garden', name: 'Dahlias', place: '', notes: '', guide: '' }); // it says nothing by itself
  equal(told(), ['Dahlia A', 'Dahlia B']);
});
await test('the weather tells about the entries that the person added and marked', () => {
  const home = createHome();
  const card = (name, more) => saveCard(home, null, { name, section: 'trees', icon: 'tree', tasks: [{ name: 'Look at it', repeat: null, season: null }], ...more });
  const [lemon, fern, bench] = [card('Lemon', { tender: true }), card('Fern', { thirsty: true, tender: false }), card('Bench')];
  for (const [name, guide] of [['A lemon', lemon], ['A fern', fern], ['A bench', bench]]) saveItem(home, null, { areaId: 'garden', name, place: '', notes: '', guide });
  const days = Array.from({ length: 14 }, (_, i) => ({ day: `2026-05-${String(3 + i).padStart(2, '0')}`, min: i === 9 ? -1 : 5, max: 24, rain: 0 }));
  const told = () => { const { frost, dry } = adviceOf(home, days, '2026-05-10'); return [frost?.items.map(({ name }) => name) ?? null, dry.map(({ name }) => name)]; };
  equal(told(), [['A lemon'], ['A fern']]);
  // Once the entry is deleted, nothing tells it any more.
  removeCard(home, lemon);
  equal(told(), [null, ['A fern']]);
});
await test('the months of a repetition only change with the half of the earth', () => {
  const pool = { from: 5, to: 10 };
  equal([monthsAt(pool, null), monthsAt(pool, { latitude: 45, longitude: 5 }), monthsAt(pool, { latitude: -33, longitude: 151 }), monthsAt(undefined, { latitude: -33, longitude: 151 })], [pool, pool, { from: 11, to: 4 }, undefined]);
});
