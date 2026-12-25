// Runs every test file, one after another, or those named on the command line.
import { report } from './harness.js';

const chosen = globalThis.process?.argv.slice(2) ?? [];
const all = ['records', 'model', 'format', 'store', 'storage', 'i18n', 'architecture'];
for (const name of chosen.length ? chosen : all) await import(`./${name}.test.js`);
report();
