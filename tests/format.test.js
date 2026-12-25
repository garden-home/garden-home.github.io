// Reading the saved data, whatever its version.
import { FORMAT, migrate, parseHome } from '../app/js/format.js';
import { areas, createHome } from '../app/js/records.js';
import { equal, read, test, throws } from './harness.js';

const changed = (change) => {
  const home = createHome();
  change(home);
  return JSON.stringify(home);
};

await test('every format ever published is still read', async () => {
  for (let n = 1; n <= FORMAT; n++) {
    const home = parseHome(await read(`formats/v${n}.json`));
    equal([home.version, areas(home).map((a) => a.name)], [FORMAT, ['', 'Piscine fictive']]);
  }
});
await test('what this version does not know is kept', () => {
  const text = changed((home) => { home.later = [1]; home.areas[0].later = 'a'; });
  equal(JSON.stringify(parseHome(text)), text);
});
await test('damaged data is refused', () => {
  for (const text of ['', 'null', '[]', '{}', '{"version":0}', '{"version":1}', '{"version":1,"areas":[]}',
    changed((home) => { home.version = '1'; }),
    changed((home) => { home.areas = {}; }),
    changed((home) => { home.areas[0] = null; }),
    changed((home) => { home.areas[0].id = ''; }),
    changed((home) => { home.areas[0].name = null; }),
    changed((home) => { home.areas[0].icon = 3; }),
    changed((home) => { home.areas[0].updatedAt = '2026-99-01T10:00:00.000Z'; }),
    changed((home) => { home.areas[0].updatedAt = 'yesterday'; }),
    changed((home) => { home.areas.push({ ...home.areas[0], id: 'b', deletedAt: true }); }),
    changed((home) => { home.areas[0].deletedAt = '2026-12-01T10:00:00.000Z'; })]) throws(() => parseHome(text), 'invalidData');
});
await test('data from a newer version is refused, and said so', () => throws(() => parseHome(changed((home) => { home.version = FORMAT + 1; })), 'newerData'));
await test('migrations follow each other, without changing the original', () => {
  const data = { version: 1, list: [] };
  const step = (n) => (d) => { d.list.push(n); return d; };
  equal([migrate(data, { 1: step(1), 2: step(2) }, 3), data], [{ version: 3, list: [1, 2] }, { version: 1, list: [] }]);
});
