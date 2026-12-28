// The place of the person, if they give it, and the weather there. It stays on this device: neither synchronized nor in the backup.
import { localDay } from './days.js';

const KEY = 'garden-home-weather';
const FRESH = 3 * 3_600_000; // ms during which a forecast is not asked for again
const PAUSE = 10 * 60_000; // ms before trying again, so as not to insist

// About 10 km: enough for the weather, and it does not tell which house.
const rounded = (/** @type {number} */ degrees) => Math.round(degrees * 10) / 10;

/**
 * @param {object} options
 * @param {DeviceStorage} options.storage
 * @param {() => Promise<Position>} options.locate asks the person, then the device
 * @param {() => Promise<boolean>} options.refused whether the permission was withdrawn from the browser
 * @param {(place: Position) => Promise<Weather[]>} options.receiveForecast
 * @param {(place: Position, year: number) => Promise<Frosts>} options.receiveFrosts
 * @param {() => Date} [options.now]
 * @returns {WeatherWatch}
 */
export function createWeather({ storage, locate, refused, receiveForecast, receiveFrosts, now = () => new Date() }) {
  /** @type {(() => void)[]} */
  const listeners = [];
  const notify = () => listeners.forEach((listener) => listener());
  let queue = Promise.resolve();
  let tried = 0;

  // Whether a place is still the one of the person: it can be erased or changed at any time.
  /** @type {(place: Position) => boolean} */
  const current = ({ latitude, longitude }) => watch.place?.latitude === latitude && watch.place.longitude === longitude;

  // Keeps what was received, unless the place was erased or changed meanwhile.
  /** @type {(place: Place, more: Partial<Place>) => void} */
  const keep = (place, more) => { if (current(place)) storage.setItem(KEY, JSON.stringify({ ...watch.place, ...more })); };

  /** @type {WeatherWatch} */
  const watch = {
    error: null,
    // A damaged place is like none: it is asked for again.
    get place() {
      try {
        const place = JSON.parse(storage.getItem(KEY) ?? 'null');
        return Number.isFinite(place?.latitude) && Number.isFinite(place.longitude) ? place : null;
      } catch { return null; }
    },
    subscribe(listener) { listeners.push(listener); },

    async start(cancelled = () => false) {
      const { latitude, longitude } = await locate();
      if (cancelled()) return; // the device can take a while to answer
      storage.setItem(KEY, JSON.stringify({ latitude: rounded(latitude), longitude: rounded(longitude) }));
      tried = 0;
      notify();
    },

    stop() {
      storage.removeItem(KEY);
      watch.error = null;
      notify();
    },

    // One at a time: a place given while another one is asked about gets its turn.
    refresh() {
      queue = queue.then(receive);
      return queue;
    },
  };

  async function receive() {
    const { place } = watch;
    if (!place) return;
    if (await refused()) { watch.stop(); return; }
    if (!current(place)) return;
    const time = now();
    const year = Number(localDay(time).slice(0, 4));
    const old = !place.at || !(time.getTime() - place.at < FRESH) || place.at > time.getTime();
    if ((!old && place.year === year) || time.getTime() - tried < PAUSE) return;
    tried = time.getTime();
    watch.error = null;
    /** @type {unknown} */
    let failure = null;
    const failed = (/** @type {unknown} */ error) => { failure = error; };
    // One can succeed without the other.
    if (old) await receiveForecast(place).then((forecast) => keep(place, { forecast, at: time.getTime() })).catch(failed);
    if (place.year !== year && current(place)) await receiveFrosts(place, year).then((frosts) => keep(place, { frosts, year })).catch(failed);
    // What failed for a place that was erased or changed no longer matters.
    if (current(place)) watch.error = failure;
    notify();
  }
  return watch;
}
