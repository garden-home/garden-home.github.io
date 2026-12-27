// Reading a plan in a DXF file. The plans are invented.
import { addBlock, GROUND, laid, openingsOn, resized, shapesOn, startPlan } from '../app/js/drawing.js';
import { decode, readDxf } from '../app/js/dxf.js';
import { parseHome } from '../app/js/format.js';
import { bounds, rounded, surface } from '../app/js/geometry.js';
import { enclosed } from '../app/js/outlines.js';
import { readPlan } from '../app/js/planfile.js';
import { createHome } from '../app/js/records.js';
import { equal, test, throws } from './harness.js';

const pairs = (...values) => values.map(String).join('\n');
const line = (layer, x, y, u, v) => pairs(0, 'LINE', 8, layer, 10, x, 20, y, 11, u, 21, v);
const outline = (layer, points, closed = 1) => pairs(0, 'LWPOLYLINE', 8, layer, 90, points.length, 70, closed, ...points.flatMap(([x, y, bulge = 0]) => [10, x, 20, y, 42, bulge]));
const text = (x, y, value) => pairs(0, 'TEXT', 8, 'Names', 10, x, 20, y, 1, value);
const insert = (layer, name, x, y, ...more) => pairs(0, 'INSERT', 8, layer, 2, name, 10, x, 20, y, ...more);
const block = (name, ...content) => pairs(0, 'BLOCK', 8, 0, 2, name, 10, 0, 20, 0, ...content, 0, 'ENDBLK');
const file = (entities, { unit = 6, blocks = [], layers = [] } = {}) => pairs(
  0, 'SECTION', 2, 'HEADER', ...(unit === null ? [] : [9, '$INSUNITS', 70, unit]), 0, 'ENDSEC',
  0, 'SECTION', 2, 'TABLES', ...layers, 0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS', ...blocks, 0, 'ENDSEC',
  0, 'SECTION', 2, 'ENTITIES', ...entities, 0, 'ENDSEC', 0, 'EOF');
const box = (x, y, width, height) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
const sides = (x, y, width, height) => box(x, y, width, height).map((point, i, all) => [point, all[(i + 1) % 4]]);
const size = (points) => { const { left, top, right, bottom } = bounds(points); return [rounded(right - left), rounded(bottom - top)]; };
const sizes = (outlines) => outlines.map(size).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const shapeSizes = ({ shapes }) => sizes(shapes.map(({ points }) => points));
const DOOR = block('Leaf', line(0, 0, 0, 0, 0.9), pairs(0, 'ARC', 8, 0, 10, 0, 20, 0, 40, 0.9, 50, 0, 51, 90));

await test('rooms are found from lines that cross, whatever the way they are drawn', () => {
  equal(sizes(enclosed([...sides(0, 0, 7, 3), [[4, 0], [4, 3]]])), [[3, 3], [4, 3]]);
  equal(sizes(enclosed([[[-1, 0], [8, 0]], [[-1, 3], [8, 3]], [[0, -1], [0, 4]], [[7, -1], [7, 4]], [[4, 1], [4, 2]]])), [[7, 3]]); // beyond the corners, and a wall that stops
  equal(enclosed([[[0, 0], [4, 0]], [[4, 0], [4, 3]], [[4, 3], [0, 3]]]), []);
  equal(enclosed([...sides(0, 0, 4, 3), [[2, 0], [2, 0.004]]]).map((points) => points.length), [4]);
});
await test('neither the walls, nor the outline of the house, nor what stands in a room is a room', () => {
  const house = [...sides(0, 0, 8.2, 5), ...sides(0.2, 0.2, 4, 4.6), ...sides(4.4, 0.2, 3.6, 4.6)];
  equal(sizes(enclosed(house)), [[3.6, 4.6], [4, 4.6]]);
  equal(sizes(enclosed([...house, ...sides(1, 1, 1.5, 1)])), [[3.6, 4.6], [4, 4.6]]);
  equal(sizes(enclosed([...sides(0, 0, 4, 3), [[1, 1], [2, 1]], [[2, 1], [1.5, 2]], [[1.5, 2], [1, 1]], [[0, 0], [1, 1]]])), [[4, 3]]);
});
await test('a plan has the size told by its unit, or a likely one', () => {
  for (const [unit, meter, guessed] of [[6, 1, false], [4, 1000, false], [5, 100, false], [1, 1 / 0.0254, false], [0, 1000, true], [null, 1000, true], [0, 100, true], [null, 1, true]]) {
    const plan = readPlan(file([outline('Any', box(100 * meter, 0, 9 * meter, 6 * meter))], { unit }));
    equal([unit, plan.guessed, shapeSizes(plan)], [unit, guessed, [[9, 6]]]);
    equal(bounds(plan.shapes[0].points), { left: -4.5, top: -3, right: 4.5, bottom: 3 });
  }
});
await test('rooms take the name written in them, not their size', () => {
  const names = readPlan(file([outline('0', box(0, 0, 4, 3)), outline('0', box(4, 0, 4, 3)), outline('0', box(8, 0, 4, 3)), text(1, 1, '12.5 m²'), text(1, 2, 'Salon %%d'), text(50, 1, 'Loin'), text(9, 1, '3 x 4 m'),
    pairs(0, 'MTEXT', 8, 0, 10, 5, 20, 1, 1, "{\\fArial|b1;12 m²}\\P\\C1;Chambre d'\\U+00E9t\\U+00E9")])).shapes.map(({ name }) => name).sort();
  equal(names, ['', "Chambre d'été", 'Salon °']);
});
await test('the plan is seen from above: what is up in the file is up', () => {
  const { shapes } = readPlan(file([outline('0', box(0, 0, 4, 3)), outline('0', box(0, 3, 4, 3)), text(1, 5, 'Nord'), text(1, 1, 'Sud')]));
  equal(shapes.map(({ name, points }) => [name, bounds(points).top]).sort(), [['Nord', -3], ['Sud', 0]]);
});
await test('a wall cut by a door is closed, on both sides, and the door is put there', () => {
  const cut = [...[[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]].slice(1), [0, 0, 1, 0], [1.9, 0, 4, 0], [-0.2, -0.2, 1, -0.2], [1.9, -0.2, 4.2, -0.2], [4.2, -0.2, 4.2, 3.2], [4.2, 3.2, -0.2, 3.2], [-0.2, 3.2, -0.2, -0.2], [1, 0, 1, -0.2], [1.9, 0, 1.9, -0.2]]
    .map((points) => line('Walls', ...points));
  const leaf = [line('Doors', 1, 0, 1, 0.9), pairs(0, 'ARC', 8, 'Doors', 10, 1, 20, 0, 40, 0.9, 50, 0, 51, 90)];
  for (const plan of [readPlan(file([...cut, leaf[1]])), readPlan(file([...cut, insert('Doors', 'Leaf', 1, 0)], { blocks: [DOOR] })), readPlan(file([...cut, ...leaf]))]) {
    equal(plan.shapes.map(({ points }) => [points.length, size(points)]), [[4, [4, 3]]]);
    equal(plan.openings.map((o) => [o.kind, rounded(o.x), rounded(o.y), Math.abs(o.angle), rounded(o.width)]), [['door', -0.55, 1.5, 180, 0.9]]);
  }
  throws(() => readPlan(file(cut.slice(0, 5))), 'dxfNoRoom');
});
await test('windows are read too, and what is far from any room is left out', () => {
  const { openings } = readPlan(file([outline('Mur', box(0, 0, 4, 3)), line('Fenêtres', 1, 3.1, 2.4, 3.1), line('Fenêtres', 20, 3, 21, 3), line('Outdoor', 1, 0, 2, 0)]));
  equal(openings.map((o) => [o.kind, rounded(o.x), rounded(o.y), rounded(o.width)]), [['window', -0.3, -1.5, 1.4]]);
});
// Invented, but made like the files of magicplan: walls cut in pieces, a text for each word, detailed furniture.
await test('a file like those of magicplan is read', () => {
  const word = (x, y, value) => pairs(0, 'TEXT', 8, 'texts', 10, x - value.length * 0.1, 20, y, 40, 0.2, 1, value, 72, 1, 11, x - value.length * 0.1 + 1, 21, y, 73, 2);
  // Two rooms, 4 x 3 and 0.9 x 3. In the wall between them, a door in the corner. In the first one, a window.
  const walls = [
    outline('walls', [[1, 0], [0, 0], [0, 3], [4, 3], [4, 0.95], [4.1, 0.95], [4.1, 3], [5, 3], [5, 0], [2.2, 0], [2.2, -0.2], [5.2, -0.2], [5.2, 3.2], [-0.2, 3.2], [-0.2, -0.2], [1, -0.2]]),
    outline('walls', [[4, 0], [4.1, 0], [4.1, 0.05], [4, 0.05]]),
  ];
  const blocks = [DOOR, block('Glass', line(0, 0, 0, 1200, 0), line(0, 0, 60, 1200, 60)), block('Sofa', ...Array.from({ length: 30000 }, (_, i) => line(0, 0, i, 1, i)))];
  const plan = readPlan(file([...walls, insert('roomitems', 'Sofa', 1, 1), insert('wallitems', 'Sofa', 1, 1), insert('doors', 'Leaf', 4.05, 0.95, 50, 180),
    insert('windows', 'Glass', 1, -0.1, 41, 0.001, 42, 0.001), word(2, 1.6, 'Chambre'), word(2, 1.4, '2'), word(4.55, 1.5, 'WC')], { blocks }));
  equal(plan.shapes.map(({ name, points }) => [name, points.length, size(points)]).sort(), [['Chambre 2', 4, [4, 3]], ['WC', 4, [0.9, 3]]]);
  equal(plan.openings.map((o) => [o.kind, Math.abs(Math.round(o.angle)) % 180, rounded(o.width), rounded(o.y)]), [['door', 90, 0.9, 1], ['window', 0, 1.2, 1.5]]);
});
await test('furniture and dimensions are only used when there is nothing else', () => {
  equal(shapeSizes(readPlan(file([outline('Walls', box(0, 0, 4, 3)), outline('Garden', box(10, 0, 5, 5))]))), [[4, 3]]);
  equal(shapeSizes(readPlan(file([outline('Plan', box(0, 0, 4, 3)), outline('Furniture', box(10, 0, 5, 5))]))), [[4, 3]]);
  equal(shapeSizes(readPlan(file([outline('Furniture', box(10, 0, 5, 5))]))), [[5, 5]]);
});
await test('blocks are placed, turned, stretched and flipped, and what is hidden is not read', () => {
  const blocks = [block('Room', outline(0, box(0, 0, 4, 3))), block('Two', insert(0, 'Room', 0, 0), insert(0, 'Room', 10, 0, 50, 90))];
  equal(shapeSizes(readPlan(file([insert('Walls', 'Two', 5, 5, 41, 2, 42, 2)], { blocks }))), [[6, 8], [8, 6]]);
  const { lines } = readDxf(file([insert('A', 'Room', 5, 0, 230, -1)], { blocks }));
  equal([lines[0].layer, lines[0].points[1]], ['A', [-9, 0]]);
  const layers = [pairs(0, 'LAYER', 2, 'Off', 62, -7), pairs(0, 'LAYER', 2, 'Frozen', 70, 1, 62, 7)];
  equal(readDxf(file([outline('Off', box(0, 0, 1, 1)), outline('Frozen', box(0, 0, 1, 1)), pairs(line('A', 0, 0, 1, 1), 67, 1), pairs(line('A', 0, 0, 1, 1), 60, 1)], { layers })).lines, []);
});
await test('curves become short lines', () => {
  const round = readPlan(file([outline('0', [[0, 0, 1], [4, 0, 1]])])).shapes[0];
  equal([size(round.points), Math.abs(surface(round.points) - 4 * Math.PI) < 0.2], [[4, 4], true]);
  const old = file([pairs(0, 'POLYLINE', 8, 0, 70, 1, ...box(0, 0, 4, 3).flatMap(([x, y]) => [0, 'VERTEX', 8, 0, 10, x, 20, y]), 0, 'SEQEND')]);
  equal(shapeSizes(readPlan(old)), [[4, 3]]);
  equal(shapeSizes(readPlan(old.replace(/\n/g, '\r\n'))), [[4, 3]]);
});
await test('a file that is not a plan, or is made to be endless, is refused', () => {
  for (const wrong of ['', 'hello', '{"version":1}', 'AutoCAD Binary DXF\r\n\x1a\0', '1\nA\n0\nSECTION', '0\nSECTION\n2\nHEADER\n0\nEOF', file([line('A', 'x', 0, 1, 1)])]) throws(() => readPlan(wrong), 'dxfInvalid');
  throws(() => readPlan(file([outline('0', [['1e400', 0], [1, 1]])])), 'dxfInvalid');
  for (const empty of [file([]), file([line('A', 0, 0, 1, 1)])]) throws(() => readPlan(empty), 'dxfNoRoom');
  // Each block holds the next one twenty times, or itself.
  const bomb = Array.from({ length: 8 }, (_, i) => block(`B${i}`, ...Array(20).fill(insert(0, `B${i + 1}`, 0, 0))));
  throws(() => readPlan(file([insert(0, 'B0', 0, 0)], { blocks: bomb })), 'planTooLarge');
  throws(() => readPlan(file([insert(0, 'Self', 0, 0)], { blocks: [block('Self', insert(0, 'Self', 1, 1))] })), 'dxfNoRoom');
  throws(() => readPlan(file(Array.from({ length: 5001 }, (_, i) => line('A', i, 0, i, 1)))), 'planTooLarge');
  throws(() => readPlan(file(Array.from({ length: 301 }, (_, i) => outline('A', box(i * 5, 0, 4, 3))))), 'planTooLarge');
  throws(() => readPlan(file(Array.from({ length: 700 }, (_, i) => (i % 2 ? line('A', i, 0, i, 700) : line('A', 0, i, 700, i))))), 'planTooLarge');
});
await test('an older file is read with its accents', () => {
  equal([decode(new Uint8Array([0xe9, 0x74, 0xe9]).buffer), decode(new TextEncoder().encode('été').buffer)], ['été', 'été']);
});
await test('a block is placed, turned and stretched, then is like what is drawn by hand', () => {
  const home = createHome();
  startPlan(home);
  const plan = { shapes: [{ kind: 'room', name: 'Salon', points: box(-2, -1, 4, 2) }], openings: [{ kind: 'door', x: 0, y: -1, angle: 0, width: 0.9 }] };
  const frame = resized({ x: 10, y: 5, angle: 0, scale: 1 }, 4, 8, 90);
  equal(frame, { x: 10, y: 5, angle: 90, scale: 2 });
  addBlock(home, GROUND, laid(plan, frame));
  equal(shapesOn(home, GROUND).map(({ name, points }) => [name, points]), [['Salon', [[12, 1], [12, 9], [8, 9], [8, 1]]]]);
  equal(openingsOn(home, GROUND).map((o) => [o.kind, o.x, o.y, o.angle, o.width]), [['door', 12, 5, 90, 1.8]]);
  equal(JSON.stringify(parseHome(JSON.stringify(home))), JSON.stringify(home));
  for (const width of [0, 1001, NaN]) throws(() => resized(frame, 4, width, 0), 'sizeInvalid');
  for (const wrong of [NaN, 1e308]) throws(() => resized(frame, 4, 4, wrong), 'angleInvalid');
});
