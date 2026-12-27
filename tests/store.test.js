// Saving on the device: a change succeeds and is saved, or changes nothing.
import { codeOf } from '../app/js/errors.js';
import { saveArea } from '../app/js/model.js';
import { createStore, KEY } from '../app/js/store.js';
import { equal, test, throws } from './harness.js';
import { memory } from './memory.js';

const addPool = (home) => { saveArea(home, null, { name: 'Piscine', icon: 'pool' }); };
const count = (store) => store.state.areas.length;

await test('a change is saved, told, and read again', () => {
  const { storage, items } = memory();
  const store = createStore(storage);
  let told = 0;
  store.subscribe(() => { told++; });
  equal([items.size, store.problem], [0, null]);
  store.change(addPool);
  equal([told, count(createStore(storage))], [1, 2]);
});
await test('a change that fails leaves nothing behind', () => {
  const { browser, storage } = memory();
  const store = createStore(storage);
  let told = 0;
  store.subscribe(() => { told++; });
  throws(() => store.change((home) => { addPool(home); saveArea(home, null, { name: '', icon: '' }); }), 'nameRequired');
  browser.full = true;
  throws(() => store.change(addPool), 'storageFull');
  equal([told, count(store)], [0, 1]);
});
await test('the changes of another tab are read', () => {
  const { storage } = memory();
  const [store, other] = [createStore(storage), createStore(storage)];
  let told = 0;
  store.subscribe(() => { told++; });
  other.change(addPool);
  store.reload();
  equal([told, count(store)], [1, 2]);
});
await test('unreadable data is copied before starting afresh', () => {
  const { storage, items } = memory({ [KEY]: '{broken' });
  const store = createStore(storage);
  equal([codeOf(store.problem), items.get(`${KEY}-unreadable`)], ['unreadableData', '{broken']);
  store.change(addPool);
  equal([count(createStore(storage)), items.get(`${KEY}-unreadable`)], [2, '{broken']);
});
await test('without room for the copy, unreadable data is not replaced', () => {
  const { browser, storage, items } = memory({ [KEY]: '{broken' });
  browser.full = `${KEY}-unreadable`;
  const store = createStore(storage);
  throws(() => store.change(addPool), 'storageFull');
  equal(items.get(KEY), '{broken');
});
await test('data from a newer version is never replaced', () => {
  const { storage, items } = memory({ [KEY]: '{"version":99}' });
  const store = createStore(storage);
  throws(() => store.change(addPool), 'newerData');
  equal([...items], [[KEY, '{"version":99}']]);
});
await test('a backup replaces everything, or nothing if it cannot be saved', () => {
  const { browser, storage, items } = memory();
  const store = createStore(storage);
  let told = 0;
  store.subscribe(() => { told++; });
  store.change(addPool);
  const backup = JSON.parse(JSON.stringify(store.state));
  const addHouse = (home) => { saveArea(home, null, { name: 'Maison', icon: 'house' }); };
  store.change(addHouse);
  store.replace(backup, 'user');
  equal([told, count(store), count(createStore(storage))], [3, 2, 2]);
  store.change(addHouse);
  browser.full = true;
  throws(() => store.replace(backup, 'user'), 'storageFull');
  equal([told, count(store)], [4, 3]);
  browser.full = false;
  const newer = JSON.stringify({ version: 99 });
  items.set(KEY, newer);
  throws(() => createStore(storage).replace(backup, 'user'), 'newerData');
  equal(items.get(KEY), newer);
});
