// The pictures kept on this device, out of the data and of the backup: the one under a level of the plan, such as an aerial photo, and the photos.
import { AppError } from './errors.js';

const STORE = 'pictures';

/** @type {<T>(request: IDBRequest<T>) => Promise<T>} */
const answer = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

// Their own storage: "localStorage" is too small, and is kept for the data.
/**
 * @template T
 * @param {IDBFactory} database
 * @param {string} name
 * @param {string} key the field that identifies each of them
 * @returns {{ get(id: string): Promise<T | undefined>, put(picture: T): Promise<void>, remove(id: string): Promise<void> }}
 */
function keptIn(database, name, key) {
  /** @type {Promise<IDBDatabase> | null} */
  let opened = null;
  const open = () => {
    opened ??= (() => {
      const request = database.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: key });
      return answer(request);
    })().catch((error) => { opened = null; throw error; });
    return opened;
  };
  /** @type {<R>(mode: IDBTransactionMode, work: (all: IDBObjectStore) => IDBRequest<R>) => Promise<R>} */
  const use = async (mode, work) => {
    const transaction = (await open()).transaction(STORE, mode);
    const done = new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(undefined);
      transaction.onabort = () => reject(transaction.error);
    });
    const [result] = await Promise.all([answer(work(transaction.objectStore(STORE))), done]);
    return result;
  };
  return {
    get: (id) => use('readonly', (all) => all.get(id)),
    async put(picture) { try { await use('readwrite', (all) => all.put(picture)); } catch { throw new AppError('storageFull'); } },
    async remove(id) { await use('readwrite', (all) => all.delete(id)); },
  };
}

/** @type {(database: IDBFactory) => PictureStorage} */
export const pictureStorage = (database) => keptIn(database, 'garden-home-pictures', 'levelId');
// Those of the items, the problems and what was done. They are also shared, when synchronization is on.
/** @type {(database: IDBFactory) => PhotoStorage} */
export const photoStorage = (database) => keptIn(database, 'garden-home-photos', 'id');
