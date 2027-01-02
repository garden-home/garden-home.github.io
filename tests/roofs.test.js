// The roofs: their slopes and their heights.
import { rectangle, surface, turned } from '../app/js/geometry.js';
import { around, endsUnder, FORMS, heightAt, roofOf, slopesOf, usualSide } from '../app/js/roofs.js';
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
