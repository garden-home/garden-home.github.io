// The photos of the items, the problems and what was done.
import { parseHome } from '../app/js/format.js';
import { deleteArea, deleteEntry, deleteItem, saveArea, saveEntry, saveItem } from '../app/js/model.js';
import { addPhoto, deletedPhotos, deletePhoto, MOST, presentPhotos } from '../app/js/photos.js';
import { deleteProblem, saveProblem } from '../app/js/problems.js';
import { createHome, newId, photosAbout } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const TODAY = '2026-12-20';
const item = (home, areaId = 'garden') => saveItem(home, null, { areaId, name: 'Hedge', place: '', notes: '' });
const problem = (home, more = {}) => saveProblem(home, null, { areaId: 'garden', itemId: null, name: 'Leak', notes: '', action: 'repair', priority: 'normal', since: TODAY, ...more }, TODAY);
const entry = (home) => saveEntry(home, null, { date: TODAY, comment: '', about: { name: 'Mow', areaId: 'garden', itemId: null } }, TODAY);
const photo = (home, about) => { const id = newId(); addPhoto(home, { id, about, width: 4, height: 3 }); return id; };

await test('an item, a problem and an entry have photos, that can be read again', () => {
  const home = createHome();
  entry(home);
  for (const about of [item(home), problem(home), home.entries[0].id]) {
    const added = [photo(home, about), photo(home, about)];
    equal(photosAbout(home, about).map(({ id }) => id).sort(), added.sort());
    deletePhoto(home, added[0]);
    equal(photosAbout(home, about).map(({ id }) => id), [added[1]]);
  }
  equal([presentPhotos(home).length, deletedPhotos(home).length], [3, 3]);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
});
await test('there is a limit, and nothing is added to what does not exist', () => {
  const home = createHome();
  const about = item(home);
  for (let i = 0; i < MOST; i++) photo(home, about);
  throws(() => photo(home, about), 'tooManyPhotos');
  deletePhoto(home, home.photos[0].id);
  photo(home, about);
  throws(() => photo(home, 'gone'), 'notFound');
  deleteItem(home, about);
  throws(() => photo(home, about), 'notFound');
  throws(() => deletePhoto(home, 'gone'), 'notFound');
});
await test('what is deleted takes its photos, and what stays keeps them', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Pool', icon: 'pool' });
  const [pump, hedge] = [item(home, pool), item(home)];
  const [leak, crack, other] = [problem(home, { areaId: pool, itemId: pump }), problem(home, { itemId: hedge }), problem(home)];
  entry(home);
  const done = home.entries[0].id;
  for (const about of [pump, hedge, leak, crack, other, done]) photo(home, about);
  const left = () => presentPhotos(home).map(({ about }) => [pump, hedge, leak, crack, other, done].indexOf(about));
  deleteArea(home, pool);
  equal(left(), [1, 3, 4, 5]);
  deleteItem(home, hedge);
  equal(left(), [4, 5]);
  deleteProblem(home, other);
  deleteEntry(home, done);
  equal(left(), []);
});
