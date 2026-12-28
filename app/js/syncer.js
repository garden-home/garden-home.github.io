// Decides when to synchronize and keeps track of the result. The exchange itself is in sync.js.
import { AppError } from './errors.js';
import { canonical, merge } from './merge.js';
import { isRepo } from './sync.js';

const KEY = 'garden-home-sync'; // repository and token, on this device only
const DELAY_AFTER_CHANGE = 3000; // ms

/**
 * @param {object} options
 * @param {Store} options.store
 * @param {DeviceStorage} options.storage
 * @param {(home: Home, config: SyncConfig) => Promise<Home>} options.synchronize
 * @param {(home: Home, config: SyncConfig) => Promise<void>} [options.synchronizePhotos]
 * @param {number} [options.delay]
 * @returns {Syncer}
 */
export function createSyncer({ store, storage, synchronize, synchronizePhotos = async () => {}, delay = DELAY_AFTER_CHANGE }) {
  /** @type {(() => void)[]} */
  const listeners = [];
  const notify = () => listeners.forEach((listener) => listener());
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let again = false;

  /** @type {Syncer} */
  const syncer = {
    running: false,
    error: null,
    last: null,
    // Damaged settings are like none: they are entered again.
    get config() { try { return JSON.parse(storage.getItem(KEY) ?? 'null'); } catch { return null; } },
    subscribe(listener) { listeners.push(listener); },

    configure(config) {
      if (!isRepo(config.repo)) throw new AppError('repoFormat');
      storage.setItem(KEY, JSON.stringify(config));
      return syncer.run();
    },

    stop() {
      clearTimeout(timer);
      storage.removeItem(KEY);
      Object.assign(syncer, { error: null, last: null });
      notify();
    },

    schedule(wait = 0) {
      if (!syncer.config) return;
      clearTimeout(timer);
      timer = setTimeout(syncer.run, wait);
    },

    async run() {
      const { config } = syncer;
      if (!config || store.blocked) return;
      if (syncer.running) { again = true; return; }
      syncer.running = true;
      notify();
      /** @type {unknown} */
      let error = null;
      // Whatever happens, the next synchronization has to be able to start.
      try {
        const result = await synchronize(store.state, config);
        // Synchronization may have been stopped meanwhile, or the data changed: it is merged rather than replaced.
        if (syncer.config && !store.blocked) {
          const next = merge(store.state, result);
          if (canonical(next) !== canonical(store.state)) store.replace(next, 'sync');
          // Once the data is safe: a photo that fails is sent the next time.
          await synchronizePhotos(store.state, config);
        }
      } catch (caught) {
        error = caught;
      } finally {
        syncer.running = false;
      }
      if (syncer.config) Object.assign(syncer, { error, last: error ? syncer.last : new Date() });
      notify();
      if (again) { again = false; syncer.schedule(); }
    },
  };

  store.subscribe((origin) => { if (origin === 'user') syncer.schedule(delay); });
  return syncer;
}
