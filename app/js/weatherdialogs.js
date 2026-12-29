// The place of the home and its weather: giving, changing or erasing it, and what the weather asks for today.
import { icon } from './components.js';
import { errorText, formatDay, formatNumber, formatTime, formatYearDay, store, ui, weather } from './context.js';
import { adviceOf, positionOf } from './climate.js';
import { localDay } from './days.js';
import { $, button, closeDialog, el, showDialog, toast } from './dom.js';
import { t } from './i18n.js';
import { field, heading, openForm, terms } from './sheets.js';

const degrees = (/** @type {number} */ value) => t('weather.degrees', formatNumber(value, 0));
const positionText = (/** @type {Position} */ { latitude, longitude }) => `${formatNumber(latitude, 1)}° ; ${formatNumber(longitude, 1)}°`;

// The licence of the data asks to name the service.
const source = () => el('p', { className: 'help' }, el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', textContent: t('weather.source') }));

/** @returns {string} */
export const weatherState = () => (weather.place ? t('weather.on') : t('weather.off'));

/** @param {Frosts} frosts */
export const frostText = ({ last, first }) => (last || first ? t('weather.frosts', first ? formatYearDay(first) : '–', last ? formatYearDay(last) : '–') : t('weather.noFrost'));

export function openWeather() {
  const { place } = weather;
  if (!place) {
    openPlace();
    return;
  }
  showDialog(heading(t('weather.title')), terms([
    [t('weather.position'), positionText(place)],
    [t('weather.usual'), place.frosts ? frostText(place.frosts) : t('weather.waiting')],
    [t('weather.updated'), place.at ? `${formatDay(localDay(new Date(place.at)))}, ${formatTime(new Date(place.at))}` : t('weather.waiting')],
  ]), el('p', { className: 'help', textContent: t('weather.fixed') }), button(t('weather.change'), openPlace, 'tonal wide'), el('p', { className: 'help', textContent: t('weather.withdraw') }), source(),
  el('div', { className: 'actions' }, button(t('weather.erase'), () => { weather.stop(); closeDialog(); ui.refresh(); }, 'danger'), button(t('common.close'), closeDialog, 'primary')));
}

// Asks for the weather of a new place, and says why it does not come.
async function receive() {
  ui.refresh();
  await weather.refresh();
  if (weather.error) toast(errorText(weather.error));
}

// Gives the place of the home, or another one: from the device, or typed.
function openPlace() {
  const allow = button(t('weather.allow'), () => {
    allow.disabled = true; // the device can take some seconds
    const left = () => !allow.isConnected || !$('dialog').open; // cancelled, or something else is being done
    weather.start(left).then(() => {
      if (left()) return;
      closeDialog();
      void receive();
    }).catch((error) => { if (left()) return; allow.disabled = false; toast(errorText(error)); });
  }, 'primary');
  showDialog(heading(weather.place ? t('weather.change') : t('weather.title')), el('p', { className: 'help', textContent: t('weather.intro') }), el('p', { className: 'help', textContent: t('weather.once') }),
    el('p', { className: 'help', textContent: t('weather.privacy') }), source(), button(t('weather.type'), openPlaceForm, 'tonal wide'),
    el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet'), allow));
}

// For someone who is not at home.
function openPlaceForm() {
  const { place } = weather;
  const number = (/** @type {'latitude' | 'longitude'} */ name) => el('input', { name, value: place ? formatNumber(place[name], 1) : '', required: true, maxLength: 40, autocomplete: 'off' });
  // Both numbers can be pasted at once in the first field: the second one is then of no use.
  const [latitude, longitude] = [number('latitude'), number('longitude')];
  latitude.oninput = () => { longitude.required = !/\d[,;\s]\s*-?\d+\.\d/.test(latitude.value); };
  openForm(t('weather.type'), [
    el('p', { className: 'help', textContent: t('weather.typeHelp') }),
    el('div', { className: 'pair' }, field(t('weather.latitude'), latitude), field(t('weather.longitude'), longitude)),
  ], (values) => weather.settle(positionOf(values.latitude, values.longitude)), () => { void receive(); });
}

// At the top of the tasks: only when an item is concerned.
/** @param {string | null} areaId */
export function weatherAdvice(areaId) {
  const { place } = weather;
  if (!place?.forecast) return [];
  const { frost, dry } = adviceOf(store.state, place.forecast, localDay(), areaId);
  const names = (/** @type {Item[]} */ items) => items.map(({ name }) => name).join(', ');
  const advice = (/** @type {string} */ glyph, /** @type {string} */ title, /** @type {string} */ text) => el('div', { className: 'group advice' },
    el('div', { className: 'row' }, icon(glyph), el('span', { className: 'text' }, el('span', { className: 'name', textContent: title }), el('small', { textContent: `${text} · Open-Meteo` }))));
  return [
    ...(frost ? [advice('frost', t('weather.frost', formatDay(frost.day), degrees(frost.min)), t('weather.protect', names(frost.items)))] : []),
    ...(dry.length ? [advice('watering', t('weather.dry'), t('weather.water', names(dry)))] : []),
  ];
}
