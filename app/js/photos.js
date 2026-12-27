// The photos of the items, the problems and what was done. The pictures themselves are not in the data: only what they are about.
import { AppError } from './errors.js';
import { erase, find } from './model.js';
import { now, photosAbout, present } from './records.js';

export const MOST = 10; // for each item, problem or entry

// Its picture is kept first, under the same id.
/** @type {(home: Home, fields: { id: string, about: string, width: number, height: number }) => void} */
export function addPhoto(home, { id, about, width, height }) {
  if (![...home.items, ...home.entries, ...(home.problems ?? [])].some((record) => record.id === about && !record.deletedAt)) throw new AppError('notFound');
  if (photosAbout(home, about).length >= MOST) throw new AppError('tooManyPhotos', MOST);
  (home.photos ??= []).push({ id, about, width, height, createdAt: now(), updatedAt: now() });
}

/** @type {(home: Home, id: string) => void} */
export const deletePhoto = (home, id) => erase(find(home.photos ?? [], id));

/** @type {(home: Home) => Photo[]} */
export const presentPhotos = (home) => present(home.photos ?? []);
/** @type {(home: Home) => Photo[]} */
export const deletedPhotos = (home) => (home.photos ?? []).filter(({ deletedAt }) => deletedAt);
