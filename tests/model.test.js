// The changes a person can make.
import { deleteArea, saveArea } from '../app/js/model.js';
import { areas, createHome } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const names = (home) => areas(home).map((area) => area.name);

await test('an area is added, changed and deleted', () => {
  const home = createHome();
  const id = saveArea(home, null, { name: '  Local   piscine ', icon: 'pool' });
  equal([names(home), home.areas[1].icon], [['', 'Local piscine'], 'pool']);
  const before = home.areas[1].updatedAt;
  equal(saveArea(home, id, { name: 'Piscine', icon: 'unknown' }), id);
  equal([names(home), home.areas[1].icon, home.areas[1].updatedAt > before], [['', 'Piscine'], 'other', true]);
  deleteArea(home, id);
  equal([names(home), home.areas[1].deletedAt === home.areas[1].updatedAt], [[''], true]);
  throws(() => saveArea(home, id, { name: 'A', icon: 'pool' }), 'notFound');
});
await test('an area needs a name of its own', () => {
  const home = createHome();
  const id = saveArea(home, null, { name: 'Été', icon: 'garden' });
  throws(() => saveArea(home, null, { name: ' ', icon: 'pool' }), 'nameRequired');
  throws(() => saveArea(home, null, { name: 'ete', icon: 'pool' }), 'areaExists');
  saveArea(home, id, { name: 'ÉTÉ', icon: 'garden' });
  deleteArea(home, id);
  saveArea(home, null, { name: 'Été', icon: 'garden' });
  equal(names(home), ['', 'Été']);
});
await test('the last area cannot be deleted', () => throws(() => deleteArea(createHome(), 'garden'), 'lastArea'));
