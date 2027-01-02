// The maintenance guide: the usual tasks of the most common appliances, trees and plants. The names are in i18n.js, as "guide.<entry>" and
// "care.<task>", with the words an entry is found by. The sources are in docs/templates.md.
import { fold } from './text.js';

// "months": what is repeated is only to do during them.
// "noted": the note of the entry goes with the task. "later": it is only to do after a whole period.
// "frost": the usual frosts of a place move its months: see MARGIN in climate.js.
// An entry that is "general" gives way to any other one that is found: a bed of roses is about the roses.
// Of an entry, "tender" is for what a frost damages, and "thirsty" for what suffers first from a dry spell.
/** @type {Record<string, { icon: string, general?: true, noted?: true, tender?: true, thirsty?: true, tasks: Care[] }>} the ids are stored values */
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
  toilet: { icon: 'toilet', noted: true, tasks: [
    { id: 'toiletDescale', repeat: { every: 3, unit: 'month' }, noted: true },
    { id: 'toiletBrush', repeat: { every: 6, unit: 'month' }, later: true },
  ] },
  shower: { icon: 'shower', tasks: [
    { id: 'showerHead', repeat: { every: 1, unit: 'month' } },
    { id: 'showerDrain', repeat: { every: 1, unit: 'month' } },
    { id: 'showerSealant', repeat: { every: 5, unit: 'year' }, later: true },
  ] },
  bath: { icon: 'bath', tasks: [
    { id: 'bathDrain', repeat: { every: 1, unit: 'month' } },
    { id: 'bathSealant', repeat: { every: 5, unit: 'year' }, later: true },
  ] },
  washbasin: { icon: 'tap', tasks: [
    { id: 'basinTrap', repeat: { every: 1, unit: 'year' } },
  ] },
  toothbrush: { icon: 'toothbrush', tasks: [
    { id: 'toothbrushReplace', repeat: { every: 3, unit: 'month' }, later: true },
  ] },
  towels: { icon: 'towel', noted: true, tasks: [
    { id: 'towelsChange', repeat: { every: 1, unit: 'week' } },
  ] },
  bed: { icon: 'bed', noted: true, tasks: [
    { id: 'bedSheets', repeat: { every: 1, unit: 'week' } },
    { id: 'bedVacuum', repeat: { every: 1, unit: 'month' } },
    { id: 'bedProtector', repeat: { every: 2, unit: 'month' } },
    { id: 'bedPillows', repeat: { every: 6, unit: 'month' } },
    { id: 'bedDuvet', repeat: { every: 6, unit: 'month' } },
    { id: 'bedRotate', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
  sink: { icon: 'tap', tasks: [
    { id: 'sinkTrap', repeat: { every: 1, unit: 'year' } },
  ] },
  tap: { icon: 'tap', tasks: [
    { id: 'tapAerator', repeat: { every: 6, unit: 'month' } },
  ] },
  oven: { icon: 'appliance', tasks: [
    { id: 'ovenClean', repeat: { every: 3, unit: 'month' } },
  ] },
  freezer: { icon: 'appliance', noted: true, tasks: [
    { id: 'freezerDefrost', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  dryer: { icon: 'appliance', noted: true, tasks: [
    { id: 'dryerCondenser', repeat: { every: 3, unit: 'month' }, noted: true },
  ] },
  mower: { icon: 'mower', tasks: [
    { id: 'mower', season: { from: 11, to: 12 } },
  ] },
  fir: { icon: 'tree', thirsty: true, tasks: [
    { id: 'firWater', repeat: { every: 1, unit: 'week' }, months: { from: 6, to: 8 } },
    { id: 'firCones', season: { from: 10, to: 11 } },
  ] },
  cypress: { icon: 'hedge', noted: true, tasks: [
    { id: 'cypress', season: { from: 8, to: 8 }, noted: true },
  ] },
  hedge: { icon: 'hedge', noted: true, tasks: [
    { id: 'hedge', season: { from: 8, to: 9 }, noted: true },
  ] },
  papyrus: { icon: 'flower', thirsty: true, tender: true, noted: true, tasks: [
    { id: 'papyrusWater', repeat: { every: 1, unit: 'week' }, months: { from: 6, to: 8 } },
    { id: 'papyrusCut', season: { from: 10, to: 11 }, frost: 'before', noted: true },
  ] },
  banana: { icon: 'tree', thirsty: true, tender: true, tasks: [
    { id: 'bananaProtect', season: { from: 11, to: 12 }, frost: 'first' },
    { id: 'bananaUnwrap', season: { from: 4, to: 5 }, frost: 'last' },
  ] },
  feijoa: { icon: 'tree', thirsty: true, tasks: [
    { id: 'feijoaHarvest', season: { from: 10, to: 11 } },
    { id: 'feijoaMulch', season: { from: 11, to: 11 } },
    { id: 'feijoaPrune', season: { from: 5, to: 5 } },
  ] },
  catalpa: { icon: 'tree', tasks: [
    { id: 'catalpa', season: { from: 2, to: 3 } },
  ] },
  rose: { icon: 'flower', tasks: [
    { id: 'roses', season: { from: 2, to: 3 } },
    { id: 'rosesFeed', season: { from: 3, to: 4 } },
    { id: 'rosesDeadhead', repeat: { every: 2, unit: 'week' }, months: { from: 6, to: 9 } },
  ] },
  crapeMyrtle: { icon: 'tree', tasks: [
    { id: 'crapeMyrtle', season: { from: 2, to: 3 } },
  ] },
  palm: { icon: 'tree', tasks: [
    { id: 'palmCut', season: { from: 11, to: 2 } },
    { id: 'palmPests', repeat: { every: 1, unit: 'month' }, months: { from: 3, to: 10 } },
  ] },
  silkTree: { icon: 'tree', tasks: [
    { id: 'silkPrune', season: { from: 3, to: 3 } },
  ] },
  maple: { icon: 'tree', tasks: [
    { id: 'maplePrune', season: { from: 11, to: 12 } },
    { id: 'mapleMulch', season: { from: 4, to: 4 } },
  ] },
  oleander: { icon: 'flower', tender: true, noted: true, tasks: [
    { id: 'oleanderPrune', season: { from: 3, to: 3 }, noted: true },
    { id: 'oleanderProtect', season: { from: 11, to: 11 }, frost: 'first' },
  ] },
  trumpetVine: { icon: 'flower', tasks: [
    { id: 'trumpetPrune', season: { from: 2, to: 3 } },
    { id: 'trumpetSuckers', repeat: { every: 1, unit: 'month' }, months: { from: 5, to: 9 } },
  ] },
  fourOClock: { icon: 'flower', tender: true, noted: true, tasks: [
    { id: 'fourSow', season: { from: 5, to: 6 }, frost: 'after', noted: true },
    { id: 'fourThin', season: { from: 6, to: 7 }, frost: 'later', noted: true },
    { id: 'fourMulch', season: { from: 11, to: 11 }, frost: 'first' },
  ] },
  apple: { icon: 'tree', tasks: [
    { id: 'fruit', season: { from: 11, to: 2 } },
  ] },
  hydrangea: { icon: 'flower', thirsty: true, tasks: [
    { id: 'hydrangeas', season: { from: 3, to: 4 } },
  ] },
  lavender: { icon: 'flower', tasks: [
    { id: 'lavender', season: { from: 8, to: 9 } },
  ] },
  pelletStove: { icon: 'stove', noted: true, tasks: [
    { id: 'pelletService', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  roof: { icon: 'roof', noted: true, tasks: [
    { id: 'roofCheck', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'roofAttic', repeat: { every: 1, unit: 'year' } },
    { id: 'roofMoss', repeat: { every: 5, unit: 'year' }, noted: true, later: true },
  ] },
  gutters: { icon: 'gutter', tasks: [
    { id: 'guttersClean', repeat: { every: 6, unit: 'month' } },
    { id: 'guttersDrain', repeat: { every: 1, unit: 'year' } },
  ] },
  softener: { icon: 'tap', tasks: [
    { id: 'softenerSalt', repeat: { every: 1, unit: 'month' } },
    { id: 'softenerFilter', repeat: { every: 6, unit: 'month' } },
    { id: 'softenerService', repeat: { every: 1, unit: 'year' } },
  ] },
  septicTank: { icon: 'tools', noted: true, tasks: [
    { id: 'septicEmpty', repeat: { every: 4, unit: 'year' }, noted: true },
  ] },
  solarPanels: { icon: 'socket', tasks: [
    { id: 'solarCheck', repeat: { every: 1, unit: 'year' } },
  ] },
  cookerHood: { icon: 'fan', tasks: [
    { id: 'hoodClean', repeat: { every: 1, unit: 'month' } },
    { id: 'hoodCharcoal', repeat: { every: 6, unit: 'month' } },
  ] },
  lawn: { icon: 'mower', tasks: [
    { id: 'lawnMow', repeat: { every: 2, unit: 'week' }, months: { from: 3, to: 10 } },
    { id: 'lawnLeaves', season: { from: 10, to: 12 } },
    { id: 'lawnFeed', season: { from: 3, to: 3 } },
    { id: 'lawnScarify', season: { from: 10, to: 10 } },
  ] },
  flowerBed: { icon: 'flower', general: true, noted: true, tasks: [
    { id: 'flowerBedWeed', repeat: { every: 2, unit: 'week' }, months: { from: 3, to: 8 } },
    { id: 'flowerBedMulch', season: { from: 2, to: 3 } },
    { id: 'flowerBedDivide', season: { from: 9, to: 10 }, noted: true },
    { id: 'flowerBedBulbs', season: { from: 9, to: 11 } },
  ] },
  gardenTools: { icon: 'tools', tasks: [
    { id: 'gardenToolsClean', season: { from: 12, to: 2 } },
  ] },
  pool: { icon: 'pool', tasks: [
    { id: 'poolStart', season: { from: 4, to: 5 } },
    { id: 'poolWinter', season: { from: 10, to: 11 } },
    { id: 'poolWater', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 } },
    { id: 'poolSkimmers', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 } },
    { id: 'poolClean', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 } },
    { id: 'poolSafety', repeat: { every: 1, unit: 'week' } },
  ] },
  deck: { icon: 'tools', tasks: [
    { id: 'deckClean', repeat: { every: 6, unit: 'month' } },
    { id: 'deckOil', repeat: { every: 1, unit: 'year' } },
  ] },
  irrigation: { icon: 'watering', tender: true, tasks: [
    { id: 'irrigationDrain', season: { from: 10, to: 11 }, frost: 'before' },
  ] },
  outdoorTap: { icon: 'tap', tender: true, tasks: [
    { id: 'tapDrain', season: { from: 10, to: 11 }, frost: 'before' },
  ] },
  hedgeTrimmer: { icon: 'tools', tasks: [
    { id: 'trimmerStore', season: { from: 11, to: 11 } },
  ] },
  chainsaw: { icon: 'tools', tasks: [
    { id: 'chainsawCheck', repeat: { every: 1, unit: 'month' } },
  ] },
  wisteria: { icon: 'flower', tasks: [
    { id: 'wisteriaSummer', season: { from: 7, to: 8 } },
    { id: 'wisteriaWinter', season: { from: 1, to: 2 } },
  ] },
  camellia: { icon: 'flower', thirsty: true, tasks: [
    { id: 'camelliaFeed', season: { from: 3, to: 4 } },
    { id: 'camelliaPrune', season: { from: 4, to: 5 } },
    { id: 'camelliaWater', repeat: { every: 1, unit: 'week' }, months: { from: 6, to: 8 } },
  ] },
  rhododendron: { icon: 'flower', tasks: [
    { id: 'rhodoMulch', season: { from: 3, to: 4 } },
    { id: 'rhodoDeadhead', season: { from: 5, to: 6 } },
  ] },
  lilac: { icon: 'flower', tasks: [
    { id: 'lilacPrune', season: { from: 5, to: 6 } },
  ] },
  forsythia: { icon: 'flower', tasks: [
    { id: 'forsythiaPrune', season: { from: 4, to: 4 } },
  ] },
  boxwood: { icon: 'hedge', tasks: [
    { id: 'boxTrim', season: { from: 8, to: 8 } },
  ] },
  bamboo: { icon: 'tree', tasks: [
    { id: 'bambooFeed', season: { from: 3, to: 4 } },
  ] },
  clematis: { icon: 'flower', noted: true, tasks: [
    { id: 'clematisPrune', season: { from: 2, to: 2 }, noted: true },
  ] },
  dahlia: { icon: 'flower', tender: true, tasks: [
    { id: 'dahliaPlant', season: { from: 5, to: 6 }, frost: 'after' },
    { id: 'dahliaLift', season: { from: 10, to: 11 }, frost: 'first' },
  ] },
  pelargonium: { icon: 'flower', tender: true, tasks: [
    { id: 'pelargoniumOut', season: { from: 5, to: 6 }, frost: 'after' },
    { id: 'pelargoniumIn', season: { from: 10, to: 10 }, frost: 'before' },
  ] },
  buddleja: { icon: 'flower', tasks: [
    { id: 'buddlejaPrune', season: { from: 3, to: 4 } },
  ] },
  hibiscus: { icon: 'flower', tasks: [
    { id: 'hibiscusPrune', season: { from: 3, to: 4 } },
  ] },
  hebe: { icon: 'flower', tasks: [
    { id: 'hebeTidy', season: { from: 4, to: 5 } },
  ] },
  cooker: { icon: 'appliance', noted: true, tasks: [
    { id: 'cookerBurners', repeat: { every: 1, unit: 'month' }, noted: true },
    { id: 'cookerHose', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  hob: { icon: 'appliance', tasks: [
    { id: 'hobClean', repeat: { every: 1, unit: 'month' } },
  ] },
  microwave: { icon: 'appliance', tasks: [
    { id: 'microwaveClean', repeat: { every: 1, unit: 'month' } },
  ] },
  coffeeMachine: { icon: 'appliance', tasks: [
    { id: 'coffeeDescale', repeat: { every: 3, unit: 'month' } },
  ] },
  kettle: { icon: 'appliance', tasks: [
    { id: 'kettleDescale', repeat: { every: 3, unit: 'month' } },
  ] },
  radiator: { icon: 'radiator', tasks: [
    { id: 'radiatorBleed', season: { from: 8, to: 9 } },
    { id: 'radiatorDust', season: { from: 9, to: 9 } },
  ] },
  windows: { icon: 'shutter', tasks: [
    { id: 'windowsClean', repeat: { every: 6, unit: 'month' } },
    { id: 'windowsGrease', repeat: { every: 1, unit: 'year' } },
  ] },
  rollerShutter: { icon: 'shutter', noted: true, tasks: [
    { id: 'shutterClean', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  pottedLemon: { icon: 'tree', thirsty: true, tender: true, noted: true, tasks: [
    { id: 'lemonRepot', season: { from: 3, to: 4 } },
    { id: 'lemonFeed', season: { from: 3, to: 4 } },
    { id: 'lemonOut', season: { from: 5, to: 6 }, frost: 'after' },
    { id: 'lemonIn', season: { from: 10, to: 10 }, frost: 'before', noted: true },
    { id: 'lemonWinterFeed', season: { from: 11, to: 11 } },
  ] },
  pottedFicus: { icon: 'flower', noted: true, tasks: [
    { id: 'ficusRepot', season: { from: 3, to: 4 } },
    { id: 'ficusFeed', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 8 } },
  ] },
  pottedMonstera: { icon: 'flower', noted: true, tasks: [
    { id: 'monsteraFeed', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 9 } },
    { id: 'monsteraLeaves', repeat: { every: 1, unit: 'month' } },
    { id: 'monsteraRepot', repeat: { every: 3, unit: 'year' }, later: true, noted: true },
  ] },
  pottedAloe: { icon: 'flower', noted: true, tasks: [
    { id: 'aloeFeed', repeat: { every: 1, unit: 'month' }, months: { from: 5, to: 8 } },
    { id: 'aloeDry', season: { from: 11, to: 11 } },
  ] },
  pottedPapyrus: { icon: 'flower', thirsty: true, tender: true, tasks: [
    { id: 'pottedPapyrusWater', repeat: { every: 1, unit: 'week' } },
    { id: 'pottedPapyrusFeed', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 9 } },
    { id: 'pottedPapyrusIn', season: { from: 10, to: 10 }, frost: 'before' },
  ] },
  orchid: { icon: 'flower', tasks: [
    { id: 'orchidWater', repeat: { every: 1, unit: 'week' } },
    { id: 'orchidRepot', repeat: { every: 2, unit: 'year' }, later: true },
  ] },
  peaceLily: { icon: 'flower', noted: true, tasks: [
    { id: 'peaceLilyRepot', season: { from: 3, to: 4 }, noted: true },
    { id: 'peaceLilyFeed', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 10 } },
  ] },
  gate: { icon: 'gate', general: true, tasks: [
    { id: 'gateCheck', repeat: { every: 1, unit: 'year' } },
  ] },
  electricGate: { icon: 'gate', noted: true, tasks: [
    { id: 'electricGateCheck', repeat: { every: 1, unit: 'year' } },
    { id: 'electricGateGrease', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'electricGateSafety', repeat: { every: 6, unit: 'month' } },
    { id: 'electricGateBox', repeat: { every: 6, unit: 'month' }, noted: true },
    { id: 'electricGateRail', repeat: { every: 1, unit: 'month' } },
  ] },
  frontDoor: { icon: 'lock', general: true, tasks: [
    { id: 'frontDoorCare', repeat: { every: 1, unit: 'year' } },
  ] },
  patioDoor: { icon: 'shutter', tasks: [
    { id: 'patioDoorClean', repeat: { every: 6, unit: 'month' } },
    { id: 'patioDoorGrease', repeat: { every: 1, unit: 'year' } },
  ] },
  garageDoor: { icon: 'garage', noted: true, tasks: [
    { id: 'garageDoorCheck', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'garageDoorOil', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'garageDoorWash', repeat: { every: 6, unit: 'month' } },
  ] },
  sprinkler: { icon: 'watering', tasks: [
    { id: 'sprinklerFlush', season: { from: 4, to: 4 } },
    { id: 'sprinklerCheck', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 9 } },
  ] },
  solenoidValve: { icon: 'watering', tasks: [
    { id: 'solenoidValveBox', repeat: { every: 1, unit: 'year' } },
  ] },
  dripIrrigation: { icon: 'watering', general: true, tasks: [
    { id: 'dripFlush', season: { from: 4, to: 4 } },
    { id: 'dripCheck', repeat: { every: 1, unit: 'month' }, months: { from: 4, to: 9 } },
  ] },
  irrigationController: { icon: 'watering', tasks: [
    { id: 'controllerStart', season: { from: 3, to: 4 } },
  ] },
  well: { icon: 'tap', general: true, tasks: [
    { id: 'wellTest', repeat: { every: 1, unit: 'year' } },
    { id: 'wellInspect', repeat: { every: 1, unit: 'year' } },
  ] },
  wellPump: { icon: 'tap', tender: true, noted: true, tasks: [
    { id: 'wellPumpDrain', season: { from: 10, to: 11 }, frost: 'before', noted: true },
  ] },
  pressureTank: { icon: 'tap', noted: true, tasks: [
    { id: 'tankPressure', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
  poolFiltration: { icon: 'pool', tender: true, tasks: [
    { id: 'filtrationWinter', season: { from: 10, to: 11 }, frost: 'before' },
  ] },
  poolPump: { icon: 'pool', noted: true, tasks: [
    { id: 'poolPumpBasket', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 }, noted: true },
    { id: 'poolPumpMotor', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
  sandFilter: { icon: 'pool', tasks: [
    { id: 'sandBackwash', repeat: { every: 2, unit: 'week' }, months: { from: 5, to: 10 } },
    { id: 'sandClean', repeat: { every: 6, unit: 'month' } },
    { id: 'sandReplace', repeat: { every: 5, unit: 'year' }, later: true },
  ] },
  car: { icon: 'vehicle', general: true, noted: true, tasks: [
    { id: 'carCheck', repeat: { every: 1, unit: 'month' } },
    { id: 'carWipers', repeat: { every: 1, unit: 'year' } },
    { id: 'carWinter', season: { from: 10, to: 11 } },
    { id: 'carService', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'carInspection', repeat: { every: 2, unit: 'year' }, noted: true },
  ] },
  dog: { icon: 'animal', general: true, noted: true, tasks: [
    { id: 'dogVet', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'dogWorms', repeat: { every: 3, unit: 'month' }, noted: true },
    { id: 'dogFleas', repeat: { every: 1, unit: 'month' }, noted: true },
    { id: 'dogBrush', repeat: { every: 1, unit: 'week' } },
    { id: 'dogTeeth', repeat: { every: 3, unit: 'day' } },
  ] },
  cat: { icon: 'animal', general: true, noted: true, tasks: [
    { id: 'catVet', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'catWorms', repeat: { every: 3, unit: 'month' }, noted: true },
    { id: 'catFleas', repeat: { every: 1, unit: 'month' }, noted: true },
  ] },
  litterBox: { icon: 'animal', noted: true, tasks: [
    { id: 'litterScoop', repeat: { every: 1, unit: 'day' }, noted: true },
    { id: 'litterChange', repeat: { every: 1, unit: 'month' }, noted: true },
  ] },
  cartridgeFilter: { icon: 'pool', tasks: [
    { id: 'cartridgeClean', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 } },
  ] },
  poolRobot: { icon: 'pool', tasks: [
    { id: 'poolRobotFilter', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 10 } },
    { id: 'poolRobotBrushes', repeat: { every: 1, unit: 'year' } },
  ] },
  saltCell: { icon: 'pool', noted: true, tasks: [
    { id: 'saltCellDescale', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
  phController: { icon: 'pool', tasks: [
    { id: 'phCalibrate', repeat: { every: 3, unit: 'month' }, months: { from: 5, to: 10 } },
  ] },
  poolCover: { icon: 'shutter', tasks: [
    { id: 'poolCoverClean', repeat: { every: 6, unit: 'month' } },
  ] },
  poolHeatPump: { icon: 'fan', tender: true, noted: true, tasks: [
    { id: 'poolHeatPumpClean', repeat: { every: 6, unit: 'month' }, noted: true },
    { id: 'poolHeatPumpService', repeat: { every: 1, unit: 'year' } },
    { id: 'poolHeatPumpDrain', season: { from: 10, to: 11 }, frost: 'before', noted: true },
  ] },
  poolLiner: { icon: 'pool', noted: true, tasks: [
    { id: 'linerStains', repeat: { every: 1, unit: 'month' }, months: { from: 5, to: 10 }, noted: true },
    { id: 'linerCheck', repeat: { every: 1, unit: 'year' } },
  ] },
  bubbleCover: { icon: 'pool', noted: true, tasks: [
    { id: 'bubbleCoverClean', repeat: { every: 1, unit: 'week' }, months: { from: 5, to: 9 } },
    { id: 'bubbleCoverStore', season: { from: 9, to: 10 }, noted: true },
  ] },
  fence: { icon: 'fence', general: true, noted: true, tasks: [
    { id: 'fenceCheck', season: { from: 3, to: 4 }, noted: true },
    { id: 'fenceWash', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  gardenWall: { icon: 'wall', general: true, noted: true, tasks: [
    { id: 'wallCheck', repeat: { every: 1, unit: 'year' }, noted: true },
  ] },
  railing: { icon: 'fence', general: true, noted: true, tasks: [
    { id: 'railingCheck', repeat: { every: 1, unit: 'year' }, noted: true },
    { id: 'railingWash', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
  tiledTerrace: { icon: 'tools', noted: true, tasks: [
    { id: 'tilesClean', repeat: { every: 6, unit: 'month' }, noted: true },
  ] },
};

// What the older versions proposed for the tasks whose dates changed since, by the id of the task, or of the usual one in templates.js. A task that still has
// these dates was not changed by the person: it can be brought up to date. Add the former dates here whenever those of a task change.
/** @type {Record<string, { repeat?: Repeat, season?: Season, months?: Season }[]>} */
export const FORMER = {
  firWater: [{ season: { from: 6, to: 8 } }],
  papyrusWater: [{ season: { from: 6, to: 8 } }],
  rosesDeadhead: [{ season: { from: 6, to: 9 } }],
  palmPests: [{ repeat: { every: 1, unit: 'month' } }],
  trumpetSuckers: [{ season: { from: 5, to: 9 } }],
  lawnMow: [{ repeat: { every: 2, unit: 'week' } }],
  flowerBedWeed: [{ repeat: { every: 2, unit: 'week' } }],
  poolWater: [{ repeat: { every: 1, unit: 'week' } }],
  poolSkimmers: [{ repeat: { every: 1, unit: 'week' } }],
  poolClean: [{ repeat: { every: 1, unit: 'week' } }],
  camelliaWater: [{ season: { from: 6, to: 8 } }],
  ficusFeed: [{ season: { from: 4, to: 4 } }],
  monsteraFeed: [{ season: { from: 4, to: 4 } }],
  aloeFeed: [{ season: { from: 5, to: 5 } }],
  pottedPapyrusFeed: [{ season: { from: 4, to: 4 } }],
  peaceLilyFeed: [{ season: { from: 4, to: 4 } }],
  sprinklerCheck: [{ repeat: { every: 1, unit: 'month' } }],
  dripCheck: [{ repeat: { every: 1, unit: 'month' } }],
  poolPumpBasket: [{ repeat: { every: 1, unit: 'week' } }],
  sandBackwash: [{ repeat: { every: 2, unit: 'week' } }],
  cartridgeClean: [{ repeat: { every: 1, unit: 'week' } }],
  poolRobotFilter: [{ repeat: { every: 1, unit: 'week' } }],
  phCalibrate: [{ repeat: { every: 3, unit: 'month' } }],
  linerStains: [{ repeat: { every: 1, unit: 'month' } }],
  bubbleCoverClean: [{ repeat: { every: 1, unit: 'week' } }],
  mow: [{ repeat: { every: 2, unit: 'week' } }],
  weed: [{ repeat: { every: 2, unit: 'week' } }],
  mulch: [{ season: { from: 5, to: 6 } }],
};
// The tasks that had another name, which is in i18n.js as "care.<task>.former".
export const RENAMED = ['ficusFeed', 'monsteraFeed', 'aloeFeed', 'pottedPapyrusFeed', 'peaceLilyFeed'];

const plain = (/** @type {string} */ text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();

const SMALL = ['de', 'la', 'le', 'les', 'l', 'd', 'du', 'des', 'pour', 'of', 'the', 'for']; // they only bind two words together
const WITH = ['avec', 'et', 'a', 'au', 'with', 'and']; // what comes after them is not what the name is about

// Whether a name is about another thing that is told beside a word: before it, or just after it, with at most one word between them.
// A car battery is not a car, but a car with a trailer is one, and so is a car with 5 seats.
/** @type {(text: string, from: number, to: number, other: [number, number]) => boolean} */
function isBeside(text, from, to, [start, end]) {
  if (end <= from + 1) return true;
  if (start < to - 1) return false;
  const between = text.slice(to, start + 1).split(' ').filter((word) => word && !SMALL.includes(word));
  return between.length <= 1 && !between.some((word) => WITH.includes(word) || /^\d/.test(word));
}

// The entry that a name is about, such as "Old boiler", or null. Each word can be plural. The longest words win: a cypress hedge is not any hedge.
// A word that starts with "!" rules its entry out when it is beside it: a cat flap is not a cat.
/** @type {(name: string, wordsOf: (entry: string) => string, entries?: string[]) => string | null} */
export function entryFor(name, wordsOf, entries = Object.keys(GUIDE)) {
  const text = ` ${plain(name)} `;
  /** @type {(word: string) => [number, number][]} where it is, with the spaces around it */
  const placesOf = (word) => (word ? [...text.matchAll(new RegExp(`(?= (${word.split(' ').map((one) => `${one}[sx]?`).join(' ')}) )`, 'g'))].map(({ index, 1: { length } }) => [index, index + length + 2]) : []);
  const found = entries.flatMap((entry) => {
    const words = wordsOf(entry).split(',');
    const others = words.filter((word) => word.trim().startsWith('!')).flatMap((word) => placesOf(plain(word)));
    return words.filter((word) => !word.trim().startsWith('!')).map(plain)
      .filter((word) => placesOf(word).some(([from, to]) => !others.some((other) => isBeside(text, from, to, other)))).map((word) => ({ entry, word }));
  });
  const isGeneral = (/** @type {string} */ entry) => Number(Object.hasOwn(GUIDE, entry) && Boolean(GUIDE[entry].general));
  return found.sort((a, b) => isGeneral(a.entry) - isGeneral(b.entry) || b.word.length - a.word.length)[0]?.entry ?? null;
}

// The rooms that are proposed, with their icon. Only the whole name tells one: the door of the garage is not a room.
/** @type {Record<string, string>} */
export const ROOMS = { garage: 'garage', shed: 'shed', poolRoom: 'pool', sauna: 'sauna' };

// The usual groups, by the entry they have, with the entries of their parts: they are proposed in the group.
/** @type {Record<string, string[]>} */
export const GROUPS = {
  irrigation: ['sprinkler', 'dripIrrigation', 'solenoidValve', 'irrigationController'],
  well: ['wellPump', 'pressureTank'],
  poolFiltration: ['poolPump', 'sandFilter', 'cartridgeFilter', 'saltCell', 'phController', 'poolHeatPump'],
};
/** @type {(entry: string) => string[]} */
export const partsOfGroup = (entry) => (Object.hasOwn(GROUPS, entry) ? GROUPS[entry] : []);

/** @type {(entry: string) => string | null} the usual group that an entry is a part of */
export const groupWith = (entry) => Object.keys(GROUPS).find((group) => GROUPS[group].includes(entry)) ?? null;

// What a part of the plan usually has, with their icon. Their names are in i18n.js, as "fitting.<name>".
/** @type {Record<string, Record<string, string>>} */
export const FITTINGS = {
  wall: { socket: 'socket', switch: 'lamp', radiator: 'radiator', picture: 'picture' },
  window: { shutter: 'shutter', blind: 'shutter', screen: '' },
  door: { lock: 'lock', doorShutter: 'shutter' },
  gate: { lock: 'lock', intercom: '' },
  roof: { solarPanel: 'socket', skylight: '', antenna: '' },
};

/** @type {(name: string, wordsOf: (room: string) => string) => string | null} */
export const roomFor = (name, wordsOf) => Object.keys(ROOMS).find((room) => wordsOf(room).split(',').map(plain).includes(plain(name))) ?? null;

/** @type {(name: string, wordsOf: (entry: string) => string) => string | null} the usual group that has this name, also only the whole one */
export const groupFor = (name, wordsOf) => Object.keys(GROUPS).find((group) => wordsOf(group).split(',').filter((word) => !word.trim().startsWith('!')).map(plain).includes(plain(name))) ?? null;

// Where each entry is in the list, in the order of the sections. Their names are in i18n.js, as "care.section.<section>".
/** @type {Record<string, string[]>} */
export const SECTIONS = {
  bathroom: ['toilet', 'shower', 'bath', 'washbasin', 'towels', 'toothbrush'],
  kitchen: ['sink', 'tap', 'oven', 'cooker', 'hob', 'microwave', 'coffeeMachine', 'kettle', 'fridge', 'freezer', 'dishwasher', 'cookerHood', 'washer', 'dryer'],
  heating: ['boiler', 'radiator', 'chimney', 'pelletStove', 'heatPump', 'waterHeater', 'softener', 'ventilation'],
  house: ['bed', 'frontDoor', 'garageDoor', 'windows', 'patioDoor', 'rollerShutter', 'smokeDetector', 'roof', 'gutters', 'solarPanels', 'septicTank'],
  potted: ['pottedLemon', 'pottedFicus', 'pottedMonstera', 'pottedAloe', 'pottedPapyrus', 'orchid', 'peaceLily'],
  outdoors: ['lawn', 'flowerBed', 'deck', 'tiledTerrace', 'gate', 'electricGate', 'fence', 'gardenWall', 'railing', 'outdoorTap', 'mower', 'hedgeTrimmer', 'chainsaw', 'gardenTools'],
  water: ['irrigation', 'sprinkler', 'dripIrrigation', 'solenoidValve', 'irrigationController', 'well', 'wellPump', 'pressureTank', 'pool', 'poolFiltration', 'poolPump', 'sandFilter', 'cartridgeFilter', 'saltCell', 'phController', 'poolHeatPump', 'poolRobot', 'poolLiner', 'poolCover', 'bubbleCover'],
  trees: ['fir', 'apple', 'banana', 'feijoa', 'catalpa', 'crapeMyrtle', 'palm', 'silkTree', 'maple'],
  shrubs: ['hedge', 'cypress', 'boxwood', 'bamboo', 'oleander', 'camellia', 'rhododendron', 'lilac', 'forsythia', 'buddleja', 'hibiscus', 'hebe', 'hydrangea'],
  flowers: ['rose', 'lavender', 'dahlia', 'pelargonium', 'fourOClock', 'papyrus', 'clematis', 'trumpetVine', 'wisteria'],
  vehicle: ['car'],
  pets: ['dog', 'cat', 'litterBox'],
};
