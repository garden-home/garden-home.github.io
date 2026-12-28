// The weather service Open-Meteo. With sync.js, the only module that uses the network. It only receives a position made less precise.
import { frostsOf } from './climate.js';
import { AppError } from './errors.js';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const HISTORY = 'https://archive-api.open-meteo.com/v1/archive';
const PATIENCE = 30_000; // ms for a request and its answer
const YEARS = 5; // enough for the usual frosts, without asking for too much

/** @typedef {(url: string, options: RequestInit) => Promise<Response>} Request */
/** @type {Request} */
const send = (url, options) => fetch(url, options);

// The values of each day. Those that are missing are left out, and an answer that is not understood is refused.
/** @type {(url: string, place: Position, values: string[], more: Record<string, string>, request: Request) => Promise<{ day: string, values: number[] }[]>} */
async function daily(url, { latitude, longitude }, values, more, request) {
  const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), daily: values.join(','), timezone: 'auto', ...more });
  try {
    const response = await request(`${url}?${query}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(PATIENCE) });
    if (!response.ok) throw new Error(String(response.status));
    const { daily: found } = await response.json();
    return found.time.map((/** @type {unknown} */ day, /** @type {number} */ i) => ({ day: String(day), values: values.map((name) => found[name][i]) }))
      .filter((/** @type {{ day: string, values: unknown[] }} */ one) => /^\d{4}-\d\d-\d\d$/.test(one.day) && one.values.every(Number.isFinite));
  } catch {
    throw new AppError('noWeather');
  }
}

/** @type {(place: Position, request?: Request) => Promise<Weather[]>} the last 7 days and the next 7 */
export const receiveForecast = async (place, request = send) => (await daily(FORECAST, place, ['temperature_2m_min', 'temperature_2m_max', 'precipitation_sum'], { past_days: '7', forecast_days: '7' }, request))
  .map(({ day, values: [min, max, rain] }) => ({ day, min, max, rain }));

/** @type {(place: Position, year: number, request?: Request) => Promise<Frosts>} those of the whole years before this one */
export async function receiveFrosts(place, year, request = send) {
  const days = await daily(HISTORY, place, ['temperature_2m_min'], { start_date: `${year - YEARS}-01-01`, end_date: `${year - 1}-12-31` }, request);
  if (days.length < YEARS * 360) throw new AppError('noWeather');
  return frostsOf(days.map(({ day, values: [min] }) => ({ day, min })), place.latitude);
}
