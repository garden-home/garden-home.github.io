// The storage of the browser, with an expected error when it is full.
import { AppError } from './errors.js';

/**
 * @param {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} storage
 * @returns {DeviceStorage}
 */
export const deviceStorage = (storage) => ({
  getItem: (key) => storage.getItem(key),
  setItem(key, value) { try { storage.setItem(key, value); } catch { throw new AppError('storageFull'); } },
  removeItem: (key) => storage.removeItem(key),
});
