// What every record relies on.
import { createHome, stamp } from '../app/js/records.js';
import { compare, fold, spaced } from '../app/js/text.js';
import { equal, test } from './harness.js';

await test('two devices start with the same area', () => equal(createHome(), createHome()));
await test('a change is always later than the one it replaces, even with a clock that is behind', () => {
  const record = { id: 'a', updatedAt: '2999-01-01T00:00:00.000Z' };
  stamp(record);
  equal(record.updatedAt, '2999-01-01T00:00:00.001Z');
  const old = { id: 'a', updatedAt: '2020-01-01T00:00:00.000Z' };
  stamp(old);
  equal(Math.abs(Date.now() - Date.parse(old.updatedAt)) < 5000, true);
});
await test('texts are compared without accents, capitals nor useless spaces', () => {
  equal([fold('Été'), spaced('  a \n b '), spaced(null)], ['ete', 'a b', '']);
  equal([compare('a', 'b'), compare('b', 'a'), compare('a', 'a')], [-1, 1, 0]);
});
