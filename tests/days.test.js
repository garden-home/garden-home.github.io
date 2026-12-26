// Days, and moving from one to another.
import { addTo, isDay, localDay } from '../app/js/days.js';
import { equal, test } from './harness.js';

await test('the day is the one of the device', () => {
  equal([localDay(new Date(2026, 0, 2, 0, 0)), localDay(new Date(2026, 11, 31, 23, 59))], ['2026-01-02', '2026-12-31']);
});
await test('only real days are accepted', () => {
  equal(['2024-02-29', '2026-02-29', '2026-13-01', '2026-1-1', '', null, 20260101, '2026-01-01T00:00:00.000Z'].map(isDay), [true, false, false, false, false, false, false, false]);
});
await test('days, weeks, months and years are added', () => {
  equal([addTo('2026-12-30', 3, 'day'), addTo('2026-02-22', 1, 'week'), addTo('2026-11-15', 3, 'month'), addTo('2026-05-01', 2, 'year'), addTo('2026-01-15', -2, 'month'), addTo('2026-03-01', -1, 'day')],
    ['2027-01-02', '2026-03-01', '2027-02-15', '2028-05-01', '2025-11-15', '2026-02-28']);
});
await test('a month that is too short gives its last day', () => {
  equal([addTo('2026-01-31', 1, 'month'), addTo('2024-02-29', 1, 'year'), addTo('2026-08-31', 1, 'month'), addTo('2025-12-31', 12, 'month')], ['2026-02-28', '2025-02-28', '2026-09-30', '2026-12-31']);
});
