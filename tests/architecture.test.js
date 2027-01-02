// Keeps the structure described in docs/technical.md: a broken rule fails here instead of slowly spreading.
import { equal, read, readBytes, test } from './harness.js';
import { importsOf, modules } from './modules.js';

const graph = await modules();
const name = (path) => path.slice(3, -3);

await test('no import escapes these checks', () => {
  equal(importsOf('x', "import { a } from './a.js';\nimport {\n  b,\n  c as d,\n} from './b.js';\nimport './c.js';\nimport * as e from \"./e.js\";\nexport { f } from './f.js';\n// import './no.js'"),
    ['js/a.js', 'js/b.js', 'js/c.js', 'js/e.js', 'js/f.js']);
  for (const source of ["const a = await import('./a.js');", "import a from 'package';", "import { a } from '../other/a.js';"]) {
    let refused = false;
    try { importsOf('x', source); } catch { refused = true; }
    equal([source, refused], [source, true]);
  }
});

// From the lowest layer to the highest, as in the table of docs/technical.md. A module only uses its own layer and those below.
const LAYERS = {
  base: ['errors', 'version', 'text', 'days', 'durations', 'geometry', 'templates', 'guide', 'dxf', 'outlines', 'snapping'],
  logic: ['records', 'climate', 'planning', 'agenda', 'format', 'model', 'problems', 'drawing', 'solid', 'roofs', 'guides', 'calendar', 'planfile', 'merge', 'photos', 'people', 'filter', 'slots', 'places', 'updates'],
  services: ['storage', 'store', 'sync', 'syncer', 'pictures', 'openmeteo', 'weather'],
  tools: ['dom', 'i18n', 'components', 'download'],
  shared: ['context'],
  parts: ['sheets', 'subject', 'placelist', 'edits', 'plancanvas', 'modelcanvas'],
  screens: ['agendaview', 'areadialogs', 'caredialogs', 'filedialogs', 'filterbar', 'guideview', 'itemdialogs', 'itemlist', 'journaldialogs', 'modelstage', 'peopledialogs', 'photodialogs', 'plandialogs', 'planscreens', 'problemdialogs', 'slotdialogs', 'syncdialogs', 'taskdialogs', 'templatedialog', 'updatedialogs', 'views', 'weatherdialogs'],
  startup: ['main'],
};
// The layers that know nothing about the page.
const HIDDEN = [...LAYERS.base, ...LAYERS.logic, ...LAYERS.services];

await test('every module has a layer, and only uses those below', () => {
  equal(Object.values(LAYERS).flat().sort(), [...graph.keys()].map(name).sort());
  const names = Object.keys(LAYERS);
  const height = new Map(names.flatMap((layer, i) => LAYERS[layer].map((module) => [module, i])));
  const wrong = [...graph].flatMap(([path, imports]) => imports.filter((other) => height.get(name(other)) > height.get(name(path))).map((other) => `${name(path)} > ${name(other)}`));
  equal(wrong, []);
});
await test('the diagram of the layers in docs/technical.md is the one of the code', async () => {
  const [, diagram] = (await read('../docs/technical.md')).match(/```mermaid\n(classDiagram[^`]+)```/);
  const drawn = [...diagram.matchAll(/class (\w+)\[[^\]]+\] \{\s+<<layer>>([^}]+)\}/g)].map(([, layer, text]) => [layer, text.trim().split(/\s+/).sort()]);
  equal(drawn, Object.entries(LAYERS).reverse().map(([layer, names]) => [layer, names.map((module) => `${module}.js`).sort()]));
  const layerOf = (path) => Object.keys(LAYERS).find((layer) => LAYERS[layer].includes(name(path)));
  const used = new Set([...graph].flatMap(([path, imports]) => imports.filter((other) => layerOf(other) !== layerOf(path)).map((other) => `${layerOf(path)} ..> ${layerOf(other)}`)));
  equal([...diagram.matchAll(/\w+ \.\.> \w+/g)].map(([arrow]) => arrow).sort(), [...used].sort());
});
await test('the logic knows nothing about the interface or the language', () => {
  const allowed = { errors: [], version: [], dom: [], calendar: ['days', 'planning'], i18n: [], storage: ['errors'], pictures: ['errors'],
    geometry: [], snapping: ['geometry'], dxf: ['errors'], outlines: ['errors', 'geometry'], planfile: ['dxf', 'errors', 'geometry', 'outlines', 'text'], drawing: ['errors', 'geometry', 'model', 'records', 'roofs', 'text'], roofs: ['geometry'], solid: ['drawing', 'geometry'],
    problems: ['days', 'errors', 'model', 'records', 'text'], photos: ['errors', 'model', 'records'], filter: ['guides', 'people', 'planning', 'records'], slots: ['model', 'people', 'planning', 'records'], places: ['records'], updates: ['model', 'planning', 'records', 'text'], people: ['errors', 'model', 'records', 'text'], guides: ['errors', 'guide', 'model', 'records', 'text'],
    templates: [], durations: [], guide: ['text'], text: [], records: ['text'], days: [], planning: ['days', 'records', 'text'], agenda: ['days', 'planning', 'records', 'text'], format: ['days', 'errors', 'records'], model: ['days', 'errors', 'guide', 'planning', 'records', 'text'], store: ['errors', 'format', 'records'],
    merge: ['records', 'text'], sync: ['errors', 'format', 'merge'], syncer: ['errors', 'merge', 'sync'],
    climate: ['days', 'errors', 'guides', 'records'], openmeteo: ['climate', 'errors'], weather: ['days'] };
  for (const [module, imports] of Object.entries(allowed)) equal([module, graph.get(`js/${module}.js`).map(name).sort()], [module, imports]);
  // None is forgotten above.
  equal(HIDDEN.filter((module) => !(module in allowed)), []);
});
await test('only synchronization and the weather use the network, and only GitHub and Open-Meteo', async () => {
  const sources = await Promise.all([...graph.keys()].map((path) => read(`../app/${path}`)));
  equal(sources.flatMap((source) => source.match(/https:\/\/[\w-]*api\.[\w.-]+/g) ?? []).sort(), ['https://api.github.com', 'https://api.open-meteo.com', 'https://archive-api.open-meteo.com']);
  for (const path of [...graph.keys()].filter((other) => !['js/sync.js', 'js/openmeteo.js'].includes(other))) {
    const source = (await read(`../app/${path}`)).replace(/(^|\s)\/\/.*$/gm, '');
    equal([path, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(source)], [path, false]);
  }
});
await test('no circular import', () => {
  const visit = (path, trail) => {
    if (trail.includes(path)) throw new Error([...trail, path].map(name).join(' > '));
    graph.get(path).forEach((next) => visit(next, [...trail, path]));
  };
  visit('js/main.js', []);
});
await test('the browser page and storage are only used where expected', async () => {
  for (const module of [...HIDDEN, 'i18n']) {
    const source = (await read(`../app/js/${module}.js`)).replace(/\/\/.*$/gm, '');
    equal([module, /\b(document|window|localStorage)\.|\b(alert|confirm)\(/.test(source)], [module, false]);
  }
});
await test('questions and errors are shown inside the app', async () => {
  for (const path of graph.keys()) {
    const source = (await read(`../app/${path}`)).replace(/\/\/.*$/gm, '');
    equal([path, /\b(alert|confirm|prompt)\(/.test(source)], [path, false]);
  }
});
await test('no module interprets text as HTML or code', async () => {
  for (const path of graph.keys()) {
    const source = (await read(`../app/${path}`)).replace(/\/\/.*$/gm, '');
    equal([path, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(source)], [path, false]);
  }
});
await test('every module is available offline', async () => {
  const files = JSON.parse(await read('../app/files.json'));
  equal(files.filter((file) => file.startsWith('js/')).sort(), [...graph.keys()].sort());
  // So is everything the page uses, and each file exists: with one missing, the app would never be updated.
  const page = [...(await read('../app/index.html')).matchAll(/(?:href|src)="([^":]+)"/g)].map((m) => m[1]);
  const icons = JSON.parse(await read('../app/manifest.webmanifest')).icons.map(({ src }) => src);
  for (const file of ['index.html', ...page, ...icons]) equal([file, files.includes(file)], [file, true]);
  for (const file of files) equal([file, (await readBytes(`../app/${file}`)).byteLength > 0], [file, true]);
  equal(new Set(files).size, files.length);
});
await test('the Content-Security-Policy stays strict', async () => {
  const policy = (await read('../app/index.html')).match(/Content-Security-Policy" content="([^"]+)"/)[1];
  equal(policy, "default-src 'self'; connect-src 'self' https://api.github.com https://api.open-meteo.com https://archive-api.open-meteo.com; base-uri 'none'; form-action 'none'");
});
