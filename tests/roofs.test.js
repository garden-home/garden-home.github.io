// The roofs: their slopes and their heights.
import { rectangle, surface, turned } from '../app/js/geometry.js';
import { around, awayFrom, downhill, endsUnder, FORMS, gentle, goesOnFrom, heightAt, placedRoofs, ridgeFrom, roofOf, slopesOf, usualSide } from '../app/js/roofs.js';
import { equal, test } from './harness.js';

const outline = rectangle(0, 0, 10, 6);
const roof = (form, side = 0, points = outline) => ({ points, roof: { form, slope: 45, side } }); // at 45 degrees, it goes up as much as it goes in
const near = (value) => Math.round(value * 1000) / 1000;
const high = (shape, ...points) => points.map((point) => near(heightAt(shape, point)));

await test('each form of roof goes up from its own sides', () => {
  const points = [[5, 3], [5, 0], [5, 6], [0, 3], [10, 3]];
  equal(high(roof('gable'), ...points), [3, 0, 0, 3, 3]);
  equal(high(roof('gable', 1), ...points), [5, 5, 5, 0, 0]);
  equal(high(roof('hip'), ...points), [3, 0, 0, 0, 0]);
  equal(high(roof('shed'), ...points), [3, 0, 6, 3, 3]);
  equal(high(roof('flat'), ...points), [0, 0, 0, 0, 0]);
});
await test('the slopes cover the whole roof, whatever its form and its direction', () => {
  for (const points of [outline, turned(outline, 30)]) {
    equal(FORMS.map((form) => slopesOf(roof(form, 0, points)).length), [2, 4, 1, 1]);
    for (const form of FORMS) equal(Math.round(slopesOf(roof(form, 0, points)).reduce((sum, slope) => sum + surface(slope), 0) * 10) / 10, 60);
  }
});
await test('a roof has upright ends where no slope comes down', () => {
  equal(FORMS.map((form) => endsUnder(roof(form)).length), [4, 0, 3, 0]);
});
await test('a roof that is missing, unknown or too steep is still shown', () => {
  equal(roofOf({}), { form: 'flat', slope: 0, side: 0 });
  equal(roofOf({ roof: { form: 'dome', slope: 20, side: 1 } }).form, 'flat');
  equal(roofOf({ roof: { form: 'hip', slope: 90, side: -1 } }), { form: 'hip', slope: 75, side: 3 });
});
await test('a new roof goes beyond the rooms, along the largest one, with its ridge along its length', () => {
  equal(around([rectangle(0, 0, 4, 3), rectangle(4, 0, 2, 5)], rectangle(0, 0, 4, 3), 0.5), rectangle(-0.5, -0.5, 7, 6));
  equal([usualSide(rectangle(0, 0, 4, 3)), usualSide(rectangle(0, 0, 3, 4))], [0, 1]);
});

const house = { id: 'house', ...roof('gable') }; // 10 m by 6 m, whose water goes to the top and to the bottom
const terrace = (side, points = rectangle(1, 5.4, 6, 3.6)) => ({ id: 'terrace', ...roof('shed', side, points) });
await test('the roof of a terrace goes on from the one of the house, only away from it', () => {
  equal([0, 1, 2, 3].map((side) => goesOnFrom(terrace(side), [house])?.roof.id ?? null), [null, null, 'house', null]);
  equal(near(goesOnFrom(terrace(2), [house]).inwards), 0.6);
  // Neither too far from it, nor on the side where the house has its pointed end, nor with two slopes.
  equal([terrace(2, rectangle(1, 7, 6, 3)), terrace(1, rectangle(9.4, 0, 3, 6)), { ...terrace(2), roof: { form: 'gable', slope: 45, side: 2 } }, house].map((shape) => goesOnFrom(shape, [house])), [null, null, null, null]);
});
await test('a roof that goes on from another one starts at its edge, whatever their slopes', () => {
  const gentler = { ...terrace(2), roof: { form: 'shed', slope: 20, side: 2 } };
  for (const turn of [0, 30]) {
    const [one, other] = [house, gentler].map((shape) => ({ ...shape, points: turned(shape.points, turn) }));
    const [first, second] = placedRoofs([{ shape: one, base: 2.2 }, { shape: other, base: 9 }]);
    const [edge, low] = turned([[4, 6], [4, 9]], turn);
    equal([first.base, first.over, second.over], [2.2, null, other.points]);
    equal([near(second.base + heightAt(second.shape, edge)), near(heightAt(second.shape, low))], [2.2, 0]);
    // What is under the roof of the house is not shown.
    equal(near(surface(second.shape.points)), 18);
  }
  // Two that would go on from each other are not followed for ever, and none goes under the ground.
  equal(placedRoofs([{ shape: house, base: 2.2 }, { shape: terrace(2), base: 9 }])[1].base, 0.1);
});
await test('the slope that is proposed keeps the edge high enough, and is never steeper than the one of the house', () => {
  const from = goesOnFrom(terrace(2), [house]);
  equal([gentle(terrace(2), from, 2.3, 1.3), gentle(terrace(2), from, 9, 1)], [18, 45]);
});
await test('the water of a single slope goes away from the rooms it is against', () => {
  const room = rectangle(0, 0, 10, 5.7);
  equal(awayFrom(terrace(0).points, [room, rectangle(1.3, 5.7, 5.4, 3)]), 2);
  equal([awayFrom(rectangle(9.7, 1, 3, 3), [room]), awayFrom(rectangle(20, 20, 3, 3), [room]), awayFrom(room, [])], [1, null, null]);
});
await test('arrows tell where the water of one or two slopes goes', () => {
  const [[from, to]] = downhill(terrace(2));
  equal([near(from[0]), to[1] > from[1]], [4, true]);
  // From the ridge to each side, and none where the form tells it.
  equal(downhill(house).filter((line) => line.length === 2).map(([start, end]) => [near(start[0]), near(end[1])]), [[5, 0.45], [5, 5.55]]);
  equal([downhill(roof('hip')), downhill(roof('flat'))], [[], []]);
});
await test('the ridge of a roof goes on from the one at its end, whatever its length', () => {
  equal([ridgeFrom(rectangle(9.7, 0, 3, 6), [house])?.side, ridgeFrom(rectangle(0, 5.7, 10, 3), [house]), ridgeFrom(rectangle(9.7, 0, 3, 6), [roof('hip')])], [0, null, null]);
  equal(ridgeFrom(rectangle(0, 9.7, 6, 3), [{ id: 'other', ...roof('gable', 1, rectangle(0, 0, 6, 10)) }])?.side, 1);
});
