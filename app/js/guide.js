// The maintenance guide: the usual tasks of the most common appliances, trees and plants. The names are in i18n.js, as "guide.<entry>" and
// "care.<task>", with the words an entry is found by. The sources are in docs/templates.md.
import { fold } from './text.js';

// "noted": the note of the entry goes with the task. "later": it is only to do after a whole period.
/** @type {Record<string, { icon: string, noted?: true, tasks: Care[] }>} the ids are stored values */
export const GUIDE = {
  boiler: { icon: 'boiler', noted: true, tasks: [
    { id: 'boilerService', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  chimney: { icon: 'stove', noted: true, tasks: [
    { id: 'sweep', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  heatPump: { icon: 'fan', noted: true, tasks: [
    { id: 'heatPumpService', repeat: { every: 2, unit: 'year' }, noted: true },
  ] },
  smokeDetector: { icon: 'alarm', tasks: [
    { id: 'smokeTest', repeat: { every: 1, unit: 'month' } },
    { id: 'smokeReplace', repeat: { every: 10, unit: 'year' }, later: true },
  ] },
  ventilation: { icon: 'fan', tasks: [
    { id: 'ventOutlets', repeat: { every: 3, unit: 'month' } },
    { id: 'ventInlets', repeat: { every: 6, unit: 'month' } },
  ] },
  waterHeater: { icon: 'tap', tasks: [
    { id: 'safetyGroup', repeat: { every: 1, unit: 'month' } },
    { id: 'heaterDescale', repeat: { every: 2, unit: 'year' } },
  ] },
  washer: { icon: 'appliance', tasks: [
    { id: 'washerClean', repeat: { every: 2, unit: 'month' } },
    { id: 'washerDescale', repeat: { every: 6, unit: 'month' } },
  ] },
  dishwasher: { icon: 'appliance', tasks: [
    { id: 'dishwasherClean', repeat: { every: 6, unit: 'month' } },
  ] },
  fridge: { icon: 'appliance', tasks: [
    { id: 'fridgeClean', repeat: { every: 1, unit: 'month' } },
  ] },
  mower: { icon: 'mower', tasks: [
    { id: 'mower', season: { from: 12, to: 2 } },
  ] },
  fir: { icon: 'tree', tasks: [
    { id: 'firWater', season: { from: 4, to: 5 } },
    { id: 'firWood', repeat: { every: 1, unit: 'year' } },
  ] },
  cypress: { icon: 'hedge', tasks: [
    { id: 'cypress', season: { from: 9, to: 9 } },
  ] },
  hedge: { icon: 'hedge', tasks: [
    { id: 'hedge', season: { from: 9, to: 11 } },
  ] },
  papyrus: { icon: 'flower', tasks: [
    { id: 'papyrusWater', season: { from: 6, to: 8 } },
    { id: 'papyrusCut', season: { from: 11, to: 11 } },
  ] },
  banana: { icon: 'tree', tasks: [
    { id: 'bananaProtect', season: { from: 11, to: 12 } },
    { id: 'bananaUnwrap', season: { from: 3, to: 4 } },
  ] },
  feijoa: { icon: 'tree', tasks: [
    { id: 'feijoaHarvest', season: { from: 10, to: 11 } },
    { id: 'feijoaMulch', season: { from: 11, to: 11 } },
    { id: 'feijoaThin', season: { from: 3, to: 4 } },
  ] },
  catalpa: { icon: 'tree', tasks: [
    { id: 'catalpa', season: { from: 2, to: 3 } },
  ] },
  rose: { icon: 'flower', tasks: [
    { id: 'roses', season: { from: 2, to: 3 } },
    { id: 'rosesFeed', season: { from: 3, to: 3 } },
    { id: 'rosesDeadhead', season: { from: 6, to: 9 } },
  ] },
  crapeMyrtle: { icon: 'tree', tasks: [
    { id: 'crapeMyrtle', season: { from: 2, to: 3 } },
  ] },
  palm: { icon: 'tree', tasks: [
    { id: 'palmCut', season: { from: 11, to: 2 } },
    { id: 'palmPests', repeat: { every: 1, unit: 'month' } },
  ] },
  silkTree: { icon: 'tree', tasks: [
    { id: 'silkPrune', season: { from: 3, to: 3 } },
    { id: 'silkPsyllid', season: { from: 6, to: 8 } },
  ] },
  maple: { icon: 'tree', tasks: [
    { id: 'mapleWood', season: { from: 11, to: 2 } },
    { id: 'mapleMulch', season: { from: 4, to: 4 } },
  ] },
  oleander: { icon: 'flower', noted: true, tasks: [
    { id: 'oleanderPrune', season: { from: 10, to: 11 }, noted: true },
    { id: 'oleanderProtect', season: { from: 11, to: 11 } },
  ] },
  trumpetVine: { icon: 'flower', tasks: [
    { id: 'trumpetPrune', season: { from: 2, to: 3 } },
    { id: 'trumpetSuckers', season: { from: 5, to: 9 } },
  ] },
  fourOClock: { icon: 'flower', noted: true, tasks: [
    { id: 'fourSow', season: { from: 4, to: 6 }, noted: true },
    { id: 'fourWeed', season: { from: 6, to: 7 }, noted: true },
    { id: 'fourMulch', season: { from: 11, to: 11 } },
  ] },
  apple: { icon: 'tree', tasks: [
    { id: 'fruit', season: { from: 12, to: 2 } },
  ] },
  hydrangea: { icon: 'flower', tasks: [
    { id: 'hydrangeas', season: { from: 3, to: 4 } },
  ] },
  lavender: { icon: 'flower', tasks: [
    { id: 'lavender', season: { from: 8, to: 9 } },
  ] },
};

const plain = (/** @type {string} */ text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();

// The entry that a name is about, such as "Old boiler", or null. Each word can be plural. The longest words win: a cypress hedge is not any hedge.
/** @type {(name: string, wordsOf: (entry: string) => string) => string | null} */
export function entryFor(name, wordsOf) {
  const text = ` ${plain(name)} `;
  const found = Object.keys(GUIDE).flatMap((entry) => wordsOf(entry).split(',').map(plain).filter((word) => new RegExp(` ${word.split(' ').map((one) => `${one}[sx]?`).join(' ')} `).test(text)).map((word) => ({ entry, word })));
  return found.sort((a, b) => b.word.length - a.word.length)[0]?.entry ?? null;
}
