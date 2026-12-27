// Keeps the data on the device. Every change goes through here: it either succeeds and is saved, or changes nothing.
import { AppError, codeOf } from './errors.js';
import { parseHome } from './format.js';
import { createHome } from './records.js';

export const KEY = 'garden-home';

/**
 * @param {DeviceStorage} storage
 * @returns {Store}
 */
export function createStore(storage) {
  /** @type {((origin: ChangeOrigin) => void)[]} */
  const listeners = [];
  const notify = (/** @type {ChangeOrigin} */ origin) => listeners.forEach((listener) => listener(origin));

  /** @type {Store} */
  const store = {
    state: createHome(),
    problem: null, // error met while reading the saved data
    // Neither data saved by a newer app, nor an original that could not be copied, may be overwritten.
    get blocked() { return ['newerData', 'storageFull'].includes(codeOf(store.problem) ?? ''); },
    subscribe(listener) { listeners.push(listener); },

    // Applies an action to the state and saves it. If it fails, nothing changes and the error is passed on.
    change(action) {
      checkWritable();
      const before = JSON.stringify(store.state);
      try {
        action(store.state);
        storage.setItem(KEY, JSON.stringify(store.state));
      } catch (error) {
        store.state = JSON.parse(before);
        throw error;
      }
      notify('user');
    },

    // Puts other data, already checked, in place of everything.
    replace(next, origin) {
      checkWritable();
      storage.setItem(KEY, JSON.stringify(next));
      store.state = next;
      notify(origin);
    },

    // Reads the data again, when another tab has changed it.
    reload() {
      read();
      notify('reload');
    },
  };

  function checkWritable() {
    if (store.blocked) throw store.problem;
  }

  // Whatever is read, the app starts. An original is copied before anything is written over it: without that copy, nothing is.
  function read() {
    const saved = storage.getItem(KEY);
    store.problem = null;
    store.state = createHome();
    if (!saved) return;
    const keep = (/** @type {string} */ name) => {
      try { storage.setItem(name, saved); } catch { store.problem = new AppError('storageFull'); }
    };
    try {
      store.state = parseHome(saved);
      const { version } = JSON.parse(saved);
      if (version < store.state.version) keep(`${KEY}-v${version}`);
    } catch (error) {
      store.problem = codeOf(error) === 'newerData' ? new AppError('newerData') : new AppError('unreadableData');
      if (codeOf(store.problem) === 'unreadableData') keep(`${KEY}-unreadable`);
    }
  }

  read();
  return store;
}
