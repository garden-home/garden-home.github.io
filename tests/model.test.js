// The changes a person can make.
import { deleteArea, deleteItem, saveArea, saveItem } from '../app/js/model.js';
import { areaOf, areas, createHome, searchItems } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const names = (home) => areas(home).map((area) => area.name);

await test('an area is added, changed and deleted', () => {
  const home = createHome();
  const id = saveArea(home, null, { name: '  Local   piscine ', icon: 'pool' });
  equal([names(home), home.areas[1].icon], [['', 'Local piscine'], 'pool']);
  const before = home.areas[1].updatedAt;
  equal(saveArea(home, id, { name: 'Piscine', icon: 'unknown' }), id);
  equal([names(home), home.areas[1].icon, home.areas[1].updatedAt > before], [['', 'Piscine'], 'other', true]);
  home.areas[1].updatedAt = '2999-01-01T00:00:00.000Z';
  deleteArea(home, id);
  equal([names(home), home.areas[1].deletedAt, home.areas[1].updatedAt], [[''], '2999-01-01T00:00:00.001Z', '2999-01-01T00:00:00.001Z']);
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

const HEDGE = { areaId: 'garden', name: 'Haie', place: '', notes: '' };
const found = (home, area = null, query = '') => searchItems(home, area, query).map((item) => item.name);

await test('an item is added, changed, moved and deleted', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  const id = saveItem(home, null, { areaId: 'garden', name: ' La  haie ', place: ' Côté   nord ', notes: ' Une ligne\nUne autre ' });
  const { updatedAt, ...item } = home.items[0];
  equal(item, { id, areaId: 'garden', name: 'La haie', place: 'Côté nord', notes: 'Une ligne\nUne autre' });
  saveItem(home, id, { ...HEDGE, name: 'Pompe', areaId: pool });
  equal([home.items.length, found(home, 'garden'), found(home, pool), home.items[0].updatedAt > updatedAt, areaOf(home, home.items[0]).id], [1, [], ['Pompe'], true, pool]);
  deleteItem(home, id);
  equal(found(home), []);
  throws(() => saveItem(home, id, HEDGE), 'notFound');
});
await test('an item needs a name and an area that exists', () => {
  const home = createHome();
  throws(() => saveItem(home, null, { ...HEDGE, name: ' ' }), 'nameRequired');
  throws(() => saveItem(home, null, { ...HEDGE, areaId: 'gone' }), 'areaRequired');
});
await test('items are searched by all their words, and sorted by name', () => {
  const home = createHome();
  for (const [name, place, notes] of [['Tondeuse', 'Garage', ''], ['Érable', 'Au fond', 'Planté en 2020'], ['haie', 'Fond du jardin', '']]) saveItem(home, null, { ...HEDGE, name, place, notes });
  equal([found(home), found(home, null, 'FOND'), found(home, null, ' fond plante '), found(home, null, 'rosier')], [['Érable', 'haie', 'Tondeuse'], ['Érable', 'haie'], ['Érable'], []]);
});
await test('deleting an area deletes its items only', () => {
  const home = createHome();
  const pool = saveArea(home, null, { name: 'Piscine', icon: 'pool' });
  saveItem(home, null, HEDGE);
  saveItem(home, null, { ...HEDGE, name: 'Pompe', areaId: pool });
  deleteArea(home, pool);
  equal([found(home), home.items[1].deletedAt === home.items[1].updatedAt], [['Haie'], true]);
});
