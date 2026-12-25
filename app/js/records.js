// What the app holds, and how to read it. Every record carries "updatedAt", and deletions are marked ("deletedAt"), so that two
// phones can be merged later. Records are only changed in model.js.

export const ICONS = ['garden', 'house', 'pool', 'garage', 'tools', 'vehicle', 'animal', 'other']; // stored values

// The area every device starts with. It has the same id and date everywhere: two phones share it once they are synchronized.
export const FIRST_AREA = 'garden';

/** @returns {Home} */
export const createHome = () => ({
  version: 1,
  areas: [{ id: FIRST_AREA, name: '', icon: 'garden', updatedAt: '1970-01-01T00:00:00.000Z' }],
});

export const now = () => new Date().toISOString();

// Always later than the previous change, even if a phone's clock is behind.
/** @param {Dated} record changed in place */
export function stamp(record) {
  const next = new Date(Date.parse(record.updatedAt) + 1).toISOString();
  record.updatedAt = now() > next ? now() : next;
}

export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

/**
 * @template {Dated} T
 * @param {T[]} records
 */
export const present = (records) => records.filter((record) => !record.deletedAt);

/** @param {Home} home */
export const areas = (home) => present(home.areas);
