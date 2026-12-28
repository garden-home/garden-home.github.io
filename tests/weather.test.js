// The place and its weather, with a fake service: no network access.
import { AppError } from '../app/js/errors.js';
import { receiveForecast, receiveFrosts } from '../app/js/openmeteo.js';
import { createWeather } from '../app/js/weather.js';
import { equal, rejects, test } from './harness.js';

const place = { latitude: 48.9, longitude: 2.4 };
const answer = (daily, ok = true) => async () => ({ ok, status: ok ? 200 : 429, json: async () => ({ daily }) });
const memory = () => { const all = new Map(); return { all, getItem: (key) => all.get(key) ?? null, setItem: (key, value) => { all.set(key, value); }, removeItem: (key) => { all.delete(key); } }; };

// "clock" is moved by the tests.
function fake(options = {}) {
  const seen = [];
  const clock = { time: Date.UTC(2026, 4, 10, 12) };
  const storage = memory();
  const weather = createWeather({
    storage, locate: async () => ({ latitude: 48.87654, longitude: 2.41234 }), refused: async () => false, now: () => new Date(clock.time),
    receiveForecast: async (where) => { seen.push(['forecast', where.latitude, where.longitude]); return [{ day: '2026-05-10', min: 1, max: 2, rain: 3 }]; },
    receiveFrosts: async (where, year) => { seen.push(['frosts', year]); return { last: '04-01', first: '11-01' }; }, ...options,
  });
  return { weather, seen, clock, storage };
}

await test('the service only receives a position, without cookies nor the address of the page', async () => {
  const seen = [];
  const request = async (url, options) => { seen.push([url, options]); return answer({ time: ['2026-05-10', '2026-05-11'], temperature_2m_min: [1, null], temperature_2m_max: [9, 8], precipitation_sum: [0, 2] })(); };
  equal(await receiveForecast(place, request), [{ day: '2026-05-10', min: 1, max: 9, rain: 0 }]);
  const [[url, { credentials, referrerPolicy, headers }]] = seen;
  equal([new URL(url).origin, new URL(url).searchParams.get('latitude'), new URL(url).searchParams.get('longitude'), credentials, referrerPolicy, headers], ['https://api.open-meteo.com', '48.9', '2.4', 'omit', 'no-referrer', undefined]);
});
await test('an answer that fails, is not understood or is not whole is refused', async () => {
  await rejects(receiveForecast(place, answer({}, false)), 'noWeather');
  await rejects(receiveForecast(place, answer({ time: ['2026-05-10'] })), 'noWeather');
  await rejects(receiveForecast(place, async () => { throw new TypeError('offline'); }), 'noWeather');
  await rejects(receiveFrosts(place, 2026, answer({ time: ['2025-01-01'], temperature_2m_min: [-1] })), 'noWeather');
});
await test('the frosts come from the five years before', async () => {
  let url = '';
  const time = Array.from({ length: 1826 }, (_, i) => new Date(Date.UTC(2021, 0, 1 + i)).toISOString().slice(0, 10));
  const frosts = await receiveFrosts(place, 2026, async (asked) => { url = asked; return answer({ time, temperature_2m_min: time.map((day) => (/-(04-14|11-18)$/.test(day) ? -1 : 5)) })(); });
  equal([new URL(url).searchParams.get('start_date'), new URL(url).searchParams.get('end_date'), frosts], ['2021-01-01', '2025-12-31', { last: '04-14', first: '11-18' }]);
});
await test('the position is made less precise before it is kept or sent, and asked for only by the person', async () => {
  const { weather, seen, storage } = fake();
  await weather.refresh();
  equal([weather.place, seen], [null, []]);
  await weather.start(); await weather.refresh();
  equal(seen, [['forecast', 48.9, 2.4], ['frosts', 2026]]);
  equal([...storage.all.values()].join().includes('48.87'), false);
  equal([weather.place.latitude, weather.place.frosts.last, weather.place.forecast.length], [48.9, '04-01', 1]);
});
await test('what is recent is not asked for again', async () => {
  const { weather, seen, clock } = fake();
  await weather.start(); await weather.refresh();
  clock.time += 3_600_000;
  await weather.refresh();
  equal(seen.length, 2);
  clock.time += 3 * 3_600_000;
  await weather.refresh();
  equal(seen.slice(2), [['forecast', 48.9, 2.4]]);
});
await test('a failure keeps what was known, and waits before trying again', async () => {
  let fails = 0;
  const { weather, clock, seen } = fake({ receiveFrosts: async () => { fails += 1; throw new AppError('noWeather'); } });
  await weather.start(); await weather.refresh();
  equal([weather.error.code, weather.place.forecast.length, seen.length], ['noWeather', 1, 1]);
  await weather.refresh();
  equal(fails, 1);
  clock.time += 11 * 60_000;
  await weather.refresh();
  equal(fails, 2);
});
await test('withdrawing the permission or erasing the place leaves nothing, even while the weather arrives', async () => {
  let refused = false;
  const one = fake({ refused: async () => refused });
  await one.weather.start(); await one.weather.refresh();
  refused = true;
  await one.weather.refresh();
  equal([one.weather.place, one.storage.all.size], [null, 0]);
  const other = fake({ receiveForecast: async () => { other.weather.stop(); return []; } });
  await other.weather.start(); await other.weather.refresh();
  equal([other.storage.all.size, other.seen], [0, []]); // the frosts are not even asked for
});
await test('a choice cancelled while the device looks for its position keeps and sends nothing', async () => {
  const { weather, seen, storage } = fake();
  await weather.start(() => true);
  await weather.refresh();
  equal([storage.all.size, seen], [0, []]);
});
await test('a place given while another one is asked about gets its weather too', async () => {
  let latitude = 40;
  let release = () => {};
  const asked = [];
  const { weather } = fake({ locate: async () => ({ latitude, longitude: 2 }), receiveForecast: async (where) => { asked.push(where.latitude); if (where.latitude === 40) await new Promise((next) => { release = next; }); return [{ day: '2026-05-10', min: where.latitude, max: 2, rain: 3 }]; } });
  await weather.start();
  const first = weather.refresh();
  while (!asked.length) await new Promise((next) => { setTimeout(next); });
  weather.stop();
  latitude = 50;
  await weather.start();
  const second = weather.refresh();
  release();
  await Promise.all([first, second]);
  equal([asked, weather.place.latitude, weather.place.forecast[0].min, weather.error], [[40, 50], 50, 50, null]);
});
await test('a refused position changes nothing, and a damaged one is like none', async () => {
  const { weather, storage } = fake({ locate: async () => { throw new AppError('placeRefused'); } });
  await rejects(weather.start(), 'placeRefused');
  equal(storage.all.size, 0);
  for (const text of ['{', '{}', 'null', '{"latitude":"1","longitude":2}']) { storage.setItem('garden-home-weather', text); equal(weather.place, null); }
});
