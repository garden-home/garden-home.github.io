// Runs every test file, one after another, or those named on the command line.
import { report } from './harness.js';

const chosen = globalThis.process?.argv.slice(2) ?? [];
const all = ['days', 'geometry', 'snapping', 'records', 'planning', 'agenda', 'model', 'problems', 'guide', 'guides', 'climate', 'weather', 'drawing', 'roofs', 'solid', 'planfile', 'calendar', 'format', 'merge', 'photos', 'people', 'filter', 'slots', 'places', 'updates', 'store', 'storage', 'sync', 'syncer', 'i18n', 'architecture'];
for (const name of chosen.length ? chosen : all) await import(`./${name}.test.js`);
report();
