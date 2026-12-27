// The picture under a level of the plan, such as an aerial photo. It stays on this device: neither in the backup nor synchronized.
import { AppError } from './errors.js';

const STORE = 'pictures';

/** @type {<T>(request: IDBRequest<T>) => Promise<T>} */
const answer = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

// Its own storage: "localStorage" is too small, and is kept for the data.
/** @type {(database: IDBFactory) => PictureStorage} */
export function pictureStorage(database) {
  /** @type {Promise<IDBDatabase> | null} */
  let opened = null;
  const open = () => {
    opened ??= (() => {
      const request = database.open('garden-home-pictures', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'levelId' });
      return answer(request);
    })().catch((error) => { opened = null; throw error; });
    return opened;
  };
  /** @type {<T>(mode: IDBTransactionMode, work: (all: IDBObjectStore) => IDBRequest<T>) => Promise<T>} */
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
    get: (levelId) => use('readonly', (all) => all.get(levelId)),
    async put(picture) { try { await use('readwrite', (all) => all.put(picture)); } catch { throw new AppError('storageFull'); } },
    async remove(levelId) { await use('readwrite', (all) => all.delete(levelId)); },
  };
}
