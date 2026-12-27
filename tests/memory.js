// The storage of a browser, in memory. "full" makes it refuse to write: always, or only under a key.
import { deviceStorage } from '../app/js/storage.js';

export function memory(initial = {}) {
  const items = new Map(Object.entries(initial));
  const browser = {
    /** @type {boolean | string} */
    full: false,
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) { if (browser.full === true || browser.full === key) throw new Error('QuotaExceededError'); items.set(key, value); },
    removeItem: (key) => { items.delete(key); },
  };
  return { browser, items, storage: deviceStorage(browser) };
}
