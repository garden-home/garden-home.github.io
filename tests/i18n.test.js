// Translations: every language must cover every text used by the app.
import { LANGUAGES, MESSAGES, preferredLanguage, setLanguage, t } from '../app/js/i18n.js';
import { KINDS, STYLES } from '../app/js/drawing.js';
import { ACTIONS, ICONS, ITEM_ICONS, PRIORITIES, TRADES, UNITS } from '../app/js/records.js';
import { FORMS } from '../app/js/roofs.js';
import { FITTINGS, GUIDE, RENAMED, ROOMS, SECTIONS } from '../app/js/guide.js';
import { TEMPLATES } from '../app/js/templates.js';
import { equal, read, test } from './harness.js';
import { modules } from './modules.js';

await test('every language has the same messages, with the same parameters', () => {
  const shape = (code) => Object.entries(MESSAGES[code]).map(([key, m]) => `${key}/${typeof m === 'function' ? m.length : m.trim() ? 'text' : 'EMPTY'}`).sort();
  equal(Object.keys(MESSAGES), Object.keys(LANGUAGES));
  for (const code of Object.keys(LANGUAGES)) equal(shape(code), shape('en'));
});
await test('every message used exists, and every message is used', async () => {
  const files = [...(await modules()).keys()].filter((f) => f !== 'js/i18n.js');
  const sources = (await Promise.all(['index.html', ...files].map((f) => read(`../app/${f}`)))).join('\n');
  const used = new Set([...sources.matchAll(/\bt\('([^']+)'|data-i18n(?:-label)?="([^"]+)"/g)].map((m) => m[1] ?? m[2]));
  for (const [, code] of sources.matchAll(/new AppError\('(\w+)'/g)) used.add(`error.${code}`);
  for (const names of Object.values(FITTINGS)) for (const name of Object.keys(names)) used.add(`fitting.${name}`);
  for (const icon of [...ICONS, ...ITEM_ICONS]) used.add(`icon.${icon}`);
  for (const { id } of Object.values(TEMPLATES).flat()) used.add(`template.${id}`);
  for (const [entry, { noted, tasks }] of Object.entries(GUIDE)) {
    used.add(`guide.${entry}`).add(`guide.${entry}.words`);
    if (noted) used.add(`guide.${entry}.note`);
    for (const { id } of tasks) used.add(`care.${id}`);
  }
  for (const id of RENAMED) used.add(`care.${id}.former`);
  for (const section of Object.keys(SECTIONS)) used.add(`care.section.${section}`);
  for (const room of Object.keys(ROOMS)) used.add(`room.${room}`).add(`room.${room}.words`);
  for (const kind of KINDS) used.add(`drawing.kind.${kind}`);
  for (const form of FORMS) used.add(`drawing.roof.${form}`);
  for (const style of Object.keys(STYLES)) used.add(`drawing.${style}`);
  for (const action of ACTIONS) used.add(`problem.action.${action}`);
  for (const priority of PRIORITIES) used.add(`problem.priority.${priority}`);
  for (const trade of TRADES) used.add(`trade.${trade}`);
  used.add('unit.season');
  for (const unit of UNITS) used.add(`unit.${unit}`).add(`task.every.${unit}`);
  equal([...used].sort(), Object.keys(MESSAGES.en).sort());
});
await test('language chosen from the preferences, English by default', () => {
  equal([['fr-CA', 'en'], ['de', 'en-US'], ['de', 'fr'], ['es'], []].map(preferredLanguage), ['fr', 'en', 'fr', 'en', 'en']);
});
await test('an unknown language is ignored', () => {
  setLanguage('en');
  setLanguage('toString');
  equal(t('tab.settings'), 'Settings');
  setLanguage('fr');
});
