// The maintenance guide.
import { parseHome } from '../app/js/format.js';
import { DURATIONS, PROFESSIONAL } from '../app/js/durations.js';
import { entryFor, groupFor, GROUPS, groupWith, GUIDE, partsOfGroup, roomFor, ROOMS, SECTIONS } from '../app/js/guide.js';
import { MESSAGES, setLanguage, t } from '../app/js/i18n.js';
import { addTasks, saveItem } from '../app/js/model.js';
import { createHome, ITEM_ICONS, tasksAbout } from '../app/js/records.js';
import { TEMPLATES } from '../app/js/templates.js';
import { equal, read, test } from './harness.js';

const words = (entry) => t(`guide.${entry}.words`);

await test('every entry can be used, and its tasks added to an item', () => {
  const ids = Object.values(GUIDE).flatMap(({ tasks }) => tasks.map(({ id }) => id));
  equal(new Set(ids).size, ids.length);
  for (const [guide, { icon, tasks }] of Object.entries(GUIDE)) {
    equal([guide, ITEM_ICONS.includes(icon), tasks.length > 0], [guide, true, true]);
    const home = createHome();
    const itemId = saveItem(home, null, { areaId: 'garden', name: guide, place: '', notes: '', icon, guide });
    addTasks(home, 'garden', tasks.map(({ id, repeat = null, season = null, months }) => ({ itemId, name: id, repeat, season, months })), '2026-05-01');
    for (const task of tasksAbout(home, itemId)) equal([task.name, Boolean(task.repeat) !== Boolean(task.season)], [task.name, true]);
    for (const { id, months } of tasks) equal([id, tasksAbout(home, itemId).find(({ name }) => name === id).months], [id, months]); // they make sense for it
    equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  }
});
await test('every task has its source in docs/templates.md, with the same dates', async () => {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const lines = (await read('../docs/templates.md')).matchAll(/^\|[^|]*\| `(\w+)` \| ([^|]+) \| .*\]\(https:\/\/[^)]+\).*\|$/gm);
  const during = ({ from, to }) => `${MONTHS[from - 1]} to ${MONTHS[to - 1]}`;
  equal([...lines].map(([, id, when]) => [id, when]), Object.values(GUIDE).flatMap(({ tasks }) => tasks.map(({ id, repeat, season, months }) => [id, repeat ? [`every ${repeat.every === 1 ? repeat.unit : `${repeat.every} ${repeat.unit}s`}`, months && during(months)].filter(Boolean).join(', ') : during(season)])));
});
await test('an entry is found from a name, whole words only, the most precise one first', () => {
  setLanguage('en');
  equal(['Old boiler', 'Roses', "Four o'clocks", 'Four o’clock by the gate', 'Smoke detector', 'Primrose', 'Bench', '', 'Garden tap', 'Bathroom', 'Bathroom sink', 'Shower room tap', 'Flower bed', 'Double bed', 'Toothbrushes', 'Towels', 'Towel rail'].map((name) => entryFor(name, words)), ['boiler', 'rose', 'fourOClock', 'fourOClock', 'smokeDetector', null, null, null, 'outdoorTap', null, 'washbasin', 'shower', 'flowerBed', 'bed', 'toothbrush', 'towels', null]);
  equal(['Gas hob', 'Induction hob', 'Microwave oven', 'Papyrus in a pot', 'Papyrus', 'Lemon tree', 'Roller shutters', 'Peace lily'].map((name) => entryFor(name, words)), ['cooker', 'hob', 'microwave', 'pottedPapyrus', 'papyrus', 'pottedLemon', 'rollerShutter', 'peaceLily']);
  equal(['Rose bed', 'Flower bed of lavender', 'Flower bed by the gate'].map((name) => entryFor(name, words)), ['rose', 'lavender', 'flowerBed']);
  for (const entry of Object.keys(GUIDE)) equal([entry, entryFor(t(`guide.${entry}`), words)], [entry, entry]);
  setLanguage('fr');
  equal(['Massif de roses', 'Parterre de rosiers', 'Massif de buis', 'Lit en chêne massif', 'Massif du fond'].map((name) => entryFor(name, words)), ['rose', 'rose', 'boxwood', 'bed', 'flowerBed']);
  equal(['Chaudière du garage', 'Haie de cyprès', 'Haie', 'Lauriers roses', 'Laurier-rose', 'ROSIER grimpant', 'Papirus', 'Lagerstromia', 'Sapins', 'Chauffe-eau', 'PAC', 'Pack de piles', 'Belles de nuit', 'Vache', 'Taille-haie', 'Haie de buis', 'Tondeuse à gazon', 'Poêle à granulés', 'Robinet de la cuisine', 'Géraniums', 'Robinet extérieur', 'WC du haut', 'Four à pizza', 'Fournil', 'Lave-linge', 'Sèche linge', 'Frigo congélateur', 'Salle de bain', 'Brosses à dents', 'Brosse', 'Lit de Zoé', 'Matelas', 'Litière', 'Serviettes de bain', 'Sèche-serviettes'].map((name) => entryFor(name, words)),
    ['boiler', 'cypress', 'hedge', 'oleander', 'oleander', 'rose', 'papyrus', 'crapeMyrtle', 'fir', 'waterHeater', 'heatPump', null, 'fourOClock', null, 'hedgeTrimmer', 'boxwood', 'mower', 'pelletStove', 'tap', 'pelargonium', 'outdoorTap', 'toilet', 'oven', null, 'washer', 'dryer', 'freezer', null, 'toothbrush', null, 'bed', 'bed', 'litterBox', 'towels', null]);
  equal(['Radiateur', 'Sèche-serviettes', 'Plaques de cuisson', 'Plaque de cuisson à gaz', 'Four à micro-ondes', 'Four', 'Citronnier', 'Papyrus', 'Papyrus en pot', 'Aloès', 'Volet', 'Volets roulants', 'Fenêtre du salon', 'Machine à laver', 'Cafetière'].map((name) => entryFor(name, words)),
    ['radiator', null, 'hob', 'cooker', 'microwave', 'oven', 'pottedLemon', 'papyrus', 'pottedPapyrus', 'pottedAloe', null, 'rollerShutter', 'windows', 'washer', 'coffeeMachine']);
  for (const entry of Object.keys(GUIDE)) equal([entry, entryFor(t(`guide.${entry}`), words)], [entry, entry]);
});
await test('the entry of an item is kept until another one is chosen, even if it is not known', () => {
  const home = createHome();
  const fields = { areaId: 'garden', name: 'Boiler', place: '', notes: '' };
  const id = saveItem(home, null, { ...fields, guide: 'boiler' });
  const [item] = home.items;
  saveItem(home, id, fields);
  saveItem(home, id, { ...fields, guide: 'toString' });
  equal(item.guide, 'boiler');
  item.guide = 'robot';
  saveItem(home, id, fields);
  equal(item.guide, 'robot');
  saveItem(home, id, { ...fields, guide: '' });
  equal('guide' in item, false);
});
await test('the watering gives way to what it waters, and to its parts', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  equal(found('fr', 'Rosiers goutte à goutte', 'Robinet goutte à goutte', 'Électrovanne zone goutte-à-goutte', 'Arrosage automatique'), ['rose', 'tap', 'solenoidValve', 'irrigation']);
  equal(found('en', 'Solenoid valve for drip irrigation', 'Drip irrigation solenoid valve', 'Drip irrigation', 'Irrigation'), ['solenoidValve', 'solenoidValve', 'dripIrrigation', 'irrigation']);
});
await test('only the whole name tells a usual room', () => {
  const room = (code) => (name) => roomFor(name, (id) => MESSAGES[code][`room.${id}.words`]);
  equal(['GARAGE', 'Abri de jardin', ' local  piscine', 'Sauna', 'Porte de garage', 'Piscine', ''].map(room('fr')), ['garage', 'shed', 'poolRoom', 'sauna', null, null, null]);
  equal(['Garage', 'Shed', 'pool house', 'Garage door'].map(room('en')), ['garage', 'shed', 'poolRoom', null]);
  for (const icon of Object.values(ROOMS)) equal(ITEM_ICONS.includes(icon), true);
});
await test('the equipment of a pool is told apart from the pool, from the house and from each other', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  equal(found('fr', 'Piscine au sel', 'Volet roulant piscine', 'Liner du bassin', 'Bâche à bulles de la piscine', 'Couverture de piscine à bulles', "Bâche de piscine pour l'hiver", "Bâche d'hivernage piscine"),
    ['pool', 'poolCover', null, 'bubbleCover', 'bubbleCover', null, null]);
  equal(found('en', 'Salt water pool', 'Heat pump of the pool', 'Heat pump for the pool', 'Heat pump', 'Cover of the pool', 'Robot of the pool', 'Pond liner', 'Pool liner', 'Solar pool cover', 'Bubble pool cover', 'Winter pool cover'),
    ['pool', 'poolHeatPump', 'poolHeatPump', 'heatPump', 'poolCover', 'poolRobot', null, 'poolLiner', 'bubbleCover', 'bubbleCover', null]);
});
await test('the equipment of a pool is found however it is told, and a pool with its equipment is a pool', () => {
  const found = (code, name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]);
  const french = { Liner: 'poolLiner', Robot: 'poolRobot', Volet: 'poolCover', 'Volet roulant': 'poolCover', PAC: 'poolHeatPump', 'Pompe à chaleur': 'poolHeatPump', Pompe: 'poolPump', Filtration: 'poolFiltration', 'Filtre à cartouche': 'cartridgeFilter', 'Électrolyseur': 'saltCell', 'Bâche à bulles': 'bubbleCover' };
  for (const [name, entry] of Object.entries(french)) for (const link of ['', 'de ', 'de la ', 'pour ', 'pour la ']) equal([name, link, found('fr', `${name} ${link}piscine`)], [name, link, entry]);
  const english = { liner: 'poolLiner', robot: 'poolRobot', cover: 'poolCover', 'heat pump': 'poolHeatPump', pump: 'poolPump', filtration: 'poolFiltration', 'sand filter': 'sandFilter', 'salt cell': 'saltCell', 'cartridge filter': 'cartridgeFilter', 'bubble cover': 'bubbleCover', 'solar blanket': 'bubbleCover' };
  for (const [name, entry] of Object.entries(english)) for (const pool of ['pool', 'swimming pool']) equal([name, pool, ...[`${pool} ${name}`, `${name} of the ${pool}`, `${name} for the ${pool}`].map((text) => found('en', text))], [name, pool, entry, entry, entry]);
  equal(['Piscine avec couverture', 'Piscine avec bâche', 'Piscine hors-sol et sa bâche', 'Couverture de piscine', 'Ancienne couverture pour la piscine'].map((name) => found('fr', name)), ['pool', 'pool', 'pool', null, null]);
  equal(['Swimming pool with cover', 'Pool with a cover', 'Pool winter cover', 'Winter cover of the swimming pool'].map((name) => found('en', name)), ['pool', 'pool', null, null]);
});
await test('an automatic watering is one, whatever it waters', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  equal(found('fr', 'Arrosage automatique de la pelouse', 'Arrosage automatique de la haie', "Électrovanne de l'arrosage automatique", "Programmateur de l'arrosage automatique", 'Goutte à goutte arrosage automatique'), ['irrigation', 'irrigation', 'solenoidValve', 'irrigationController', 'irrigation']);
  equal(found('en', 'Lawn irrigation', 'Automatic watering of the hedge', 'Drip irrigation of the lawn', 'Irrigation controller'), ['irrigation', 'irrigation', 'lawn', 'irrigationController']);
});
await test('what encloses a garden has its entry, and gives way to what is on it', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  // The names that the plan gives them.
  for (const style of ['garageDoor', 'leftWicketGarageDoor', 'rightWicketGarageDoor']) for (const code of ['fr', 'en']) equal([style, code, ...found(code, MESSAGES[code][`drawing.${style}`])], [style, code, 'garageDoor']);
  for (const [style, entry] of Object.entries({ fence: 'fence', lowWall: 'gardenWall', gardenWall: 'gardenWall', railing: 'railing', hedge: 'hedge' })) for (const code of ['fr', 'en']) equal([style, code, ...found(code, MESSAGES[code][`drawing.${style}`])], [style, code, entry]);
  equal(found('fr', 'Rosier de la clôture', 'Portail de la clôture', 'Clôture du fond', 'Cadre au mur', 'Terrasse en bois', 'Terrasse carrelée', 'Terrasse'), ['rose', 'gate', 'fence', null, 'deck', 'tiledTerrace', null]);
  equal(found('en', 'Rose on the garden wall', 'Gate in the fence', 'Patio', 'Patio door', 'Dog fence'), ['rose', 'gate', 'tiledTerrace', 'patioDoor', 'fence']);
});
await test('the roof gives way to what is on it, and is not the one of a car', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  equal(found('fr', 'Toit', 'Toiture de la maison', 'Toit terrasse', 'Toit du garage', 'Gouttières du toit', 'Fenêtre de toit', 'Panneaux solaires sur le toit', 'Cheminée', 'Toit ouvrant', 'Barres de toit', 'Coffre de toit'),
    ['roof', 'roof', 'roof', 'roof', 'gutters', 'windows', 'solarPanels', 'chimney', null, null, null]);
  equal(found('en', 'Roof', 'Flat roof', 'Roof of the shed', 'Roof gutter', 'Roof window', 'Solar panels on the roof', 'Roof rack', 'Roof box'), ['roof', 'roof', 'roof', 'gutters', 'windows', 'solarPanels', null, null]);
});
await test('what is made for an animal or a car is not one', () => {
  const found = (code, ...names) => names.map((name) => entryFor(name, (entry) => MESSAGES[code][`guide.${entry}.words`]));
  equal(found('fr', 'Arbre à chat', 'Niche du chien', 'Porte de garage voiture', 'Borne de recharge voiture', 'Gamelles du chat', 'Le chat', 'Rex le chien', 'Voiture de Léa'), [null, null, 'garageDoor', null, null, 'cat', 'dog', 'car']);
  equal(found('en', 'Cat flap', 'Dog bed', 'Car battery', 'Cat tree', 'Our dog Rex', 'Family car'), [null, null, null, null, 'dog', 'car']);
  // What a car has, or where it is, does not change what it is.
  equal(found('fr', 'Voiture 5 places', 'Voiture familiale 7 places', 'Voiture avec remorque', 'Place de parking voiture', 'Liner de la mare'), ['car', 'car', 'car', null, null]);
  equal(found('en', 'Car (charging at home)', 'Car with a trailer', 'Car charging station', 'Car key', 'Key of the car', 'Dog water bowl', 'Car roof rack'), ['car', 'car', null, null, null, null, null]);
});
await test('the usual groups and their parts are entries of the guide, found by their names', () => {
  for (const [group, parts] of Object.entries(GROUPS)) equal([group, ...parts].filter((entry) => !Object.hasOwn(GUIDE, entry)), []);
  equal(['poolPump', 'rose', ''].map(groupWith), ['poolFiltration', null, null]);
  equal(['Arrosage automatique', 'PUITS', 'Haie du puits', 'Piscine', 'Électrovanne', ''].map((name) => groupFor(name, (id) => MESSAGES.fr[`guide.${id}.words`])), ['irrigation', 'well', null, null, null, null]);
  equal([partsOfGroup('well'), partsOfGroup('rose'), partsOfGroup('toString')], [['wellPump', 'pressureTank'], [], []]);
  setLanguage('fr');
  equal(['Portail du fond', 'Portail électrique coulissant', 'Rosier du portail', "Porte d'entrée", 'Porte intérieure', 'Porte-fenêtre', 'Baie vitrée', 'Fenêtre coulissante', 'Pompe à chaleur', 'Pompe de piscine', 'Puits', 'Électrovannes', 'Vessie', 'Haie du puits', "Volet roulant porte d'entrée", 'Pompe de filtration de la piscine', 'Pompe de forage', 'Portail coulissant motorisé', 'Portail battant électrique', 'Goutte à goutte', 'Électrovanne du goutte-à-goutte', 'Électrovanne goutte à goutte', 'Goutte-à-goutte du potager', 'Ma voiture', 'Arrosage auto', 'Chatte Mina', 'Chiens', 'Litière du chat', 'Batterie de la voiture', 'Piscine', 'Robot de la piscine', 'Volet roulant de piscine', 'Volet roulant', 'Pompe à chaleur', 'Pompe à chaleur de la piscine', 'Électrolyseur', 'Filtre à cartouche', 'Liner', 'Liner de la piscine', 'Bâche de piscine', 'Bâche à bulles'].map((name) => entryFor(name, words)),
    ['gate', 'electricGate', 'rose', 'frontDoor', null, 'patioDoor', 'patioDoor', 'patioDoor', 'heatPump', 'poolPump', 'well', 'solenoidValve', 'pressureTank', 'hedge', 'rollerShutter', 'poolPump', 'wellPump', 'electricGate', 'electricGate', 'dripIrrigation', 'solenoidValve', 'solenoidValve', 'dripIrrigation', 'car', null, 'cat', 'dog', 'litterBox', null, 'pool', 'poolRobot', 'poolCover', 'rollerShutter', 'heatPump', 'poolHeatPump', 'saltCell', 'cartridgeFilter', 'poolLiner', 'poolLiner', 'bubbleCover', 'bubbleCover']);
});
await test('every entry is in one section of the list', () => {
  equal(Object.values(SECTIONS).flat().sort(), Object.keys(GUIDE).sort());
});
// An area that already has one is then not asked again: see careFields in caredialogs.js.
await test('a usual task that is also in the guide has the same name and the same dates there', () => {
  const pairs = { mow: 'lawnMow', leaves: 'lawnLeaves', weed: 'flowerBedWeed', mulch: 'flowerBedMulch', perennials: 'flowerBedDivide', bulbs: 'flowerBedBulbs', tools: 'gardenToolsClean' };
  const tasks = Object.values(GUIDE).flatMap((entry) => entry.tasks);
  for (const [id, care] of Object.entries(pairs)) {
    for (const messages of Object.values(MESSAGES)) equal(messages[`template.${id}`], messages[`care.${care}`]);
    const [usual, guided] = [TEMPLATES.garden.find((task) => task.id === id), tasks.find((task) => task.id === care)];
    equal([usual.repeat, usual.season, usual.months], [guided.repeat, guided.season, guided.months]);
  }
});
await test('every task that is proposed has a duration, except those of a professional', () => {
  const all = [...Object.values(GUIDE).flatMap(({ tasks }) => tasks.map(({ id }) => id)).filter((id) => !PROFESSIONAL.includes(id)).map((id) => `care.${id}`), ...Object.values(TEMPLATES).flat().map(({ id }) => `template.${id}`)];
  equal([...DURATIONS.keys()].sort(), all.sort());
  // Two tasks with the same name take the same time: only their name is known once they are added.
  for (const messages of Object.values(MESSAGES)) {
    const byName = new Map();
    for (const [key, minutes] of DURATIONS) equal([key, byName.get(messages[key]) ?? minutes], [key, (byName.set(messages[key], minutes), minutes)]);
  }
});
