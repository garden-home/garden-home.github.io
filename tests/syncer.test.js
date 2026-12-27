// When synchronization runs, with a fake exchange.
import { AppError } from '../app/js/errors.js';
import { saveArea } from '../app/js/model.js';
import { areas } from '../app/js/records.js';
import { createStore, KEY } from '../app/js/store.js';
import { createSyncer } from '../app/js/syncer.js';
import { equal, test, throws } from './harness.js';
import { memory } from './memory.js';

const config = { repo: 'example/home-data', token: 'fake-token' };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const add = (name) => (home) => { saveArea(home, null, { name, icon: 'other' }); };
const withArea = (home, name) => { const next = structuredClone(home); add(name)(next); return next; };
const count = (store) => areas(store.state).length;

function setUp(synchronize) {
  const { browser, storage, items } = memory();
  const store = createStore(storage);
  return { browser, items, store, syncer: createSyncer({ store, storage, synchronize, delay: 1 }) };
}

await test('nothing is exchanged until it is set up', async () => {
  let calls = 0;
  const { items, store, syncer } = setUp(async (home) => { calls++; return home; });
  store.change(add('A'));
  await syncer.run();
  items.set('garden-home-sync', '{damaged');
  await syncer.run();
  syncer.schedule();
  await wait(20);
  equal([calls, syncer.config], [0, null]);
});
await test('a change of the person is sent, what is received is not sent back', async () => {
  let calls = 0;
  const { store, syncer } = setUp(async (home) => { calls++; return calls === 1 ? withArea(home, 'Received') : home; });
  const origins = [];
  store.subscribe((origin) => origins.push(origin));
  await syncer.configure(config);
  await wait(20);
  equal([calls, count(store), origins], [1, 2, ['sync']]);
  store.change(add('A'));
  await wait(20);
  equal([calls, count(store), origins], [2, 3, ['sync', 'user']]);
});
await test('a change made during an exchange is kept, then sent', async () => {
  const sent = [];
  const { store, syncer } = setUp(async (home) => { const copy = structuredClone(home); sent.push(areas(copy).length); await wait(10); return copy; });
  const running = syncer.configure(config);
  store.change(add('A'));
  await running;
  await wait(40);
  equal([count(store), sent], [2, [1, 2]]);
});
await test('an error is kept until the next success', async () => {
  let fails = true;
  const { syncer } = setUp(async (home) => { if (fails) throw new AppError('unreachable'); return home; });
  await syncer.configure(config);
  equal([syncer.error.code, syncer.last, syncer.running], ['unreachable', null, false]);
  fails = false;
  await syncer.run();
  equal([syncer.error, syncer.last instanceof Date], [null, true]);
});
await test('stopping erases the token and ignores what arrives', async () => {
  const { items, store, syncer } = setUp(async (home) => { await wait(10); return withArea(home, 'Received'); });
  const running = syncer.configure(config);
  equal(items.has('garden-home-sync'), true);
  syncer.stop();
  await running;
  equal([syncer.config, syncer.last, syncer.error, count(store), [...items.values()].join().includes('fake-token')], [null, null, null, 1, false]);
});
await test('data of a newer app on this device is mixed with nothing', async () => {
  let calls = 0;
  const { items, store, syncer } = setUp(async (home) => { calls++; return home; });
  items.set(KEY, '{"version":99}');
  store.reload();
  await syncer.configure(config);
  equal([store.blocked, calls, items.get(KEY)], [true, 0, '{"version":99}']);
});
await test('without room on the device, nothing received is lost silently', async () => {
  const { browser, store, syncer } = setUp(async (home) => withArea(home, 'Received'));
  browser.full = KEY;
  await syncer.configure(config);
  equal([syncer.error.code, count(store)], ['storageFull', 1]);
  browser.full = true;
  throws(() => syncer.configure(config), 'storageFull');
});
await test('a wrong repository name is not saved', () => {
  const { items, syncer } = setUp(async (home) => home);
  throws(() => syncer.configure({ ...config, repo: 'x' }), 'repoFormat');
  equal(items.size, 0);
});
await test('the start, the end and the stop are told', async () => {
  const { syncer } = setUp(async (home) => home);
  const told = [];
  syncer.subscribe(() => told.push([syncer.running, Boolean(syncer.last)]));
  await syncer.configure(config);
  syncer.stop();
  equal(told, [[true, false], [false, true], [false, false]]);
});
await test('the photos come once the data is safe, and their failure loses nothing', async () => {
  const { storage } = memory();
  const store = createStore(storage);
  const seen = [];
  let fails = true;
  const synchronizePhotos = async (home) => { seen.push(areas(home).length); if (fails) throw new AppError('busy'); };
  const syncer = createSyncer({ store, storage, synchronize: async (home) => (areas(home).length > 1 ? home : withArea(home, 'Received')), synchronizePhotos, delay: 1 });
  await syncer.configure(config);
  equal([seen, count(store), syncer.error.code], [[2], 2, 'busy']);
  fails = false;
  await syncer.run();
  equal([syncer.error, Boolean(syncer.last)], [null, true]);
});
