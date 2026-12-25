// The storage of the browser, and what happens when the device is full.
import { deviceStorage } from '../app/js/storage.js';
import { equal, test, throws } from './harness.js';

await test('what is saved is read again', () => {
  const items = new Map();
  const storage = deviceStorage({ getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) });
  equal(storage.getItem('a'), null);
  storage.setItem('a', '1');
  equal(storage.getItem('a'), '1');
});
await test('a full device gives an expected error', () => {
  const storage = deviceStorage({ getItem: () => null, setItem() { throw new Error('QuotaExceededError'); } });
  throws(() => storage.setItem('a', '1'), 'storageFull');
});
