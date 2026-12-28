// The place and its weather: giving or erasing it, and what the weather asks for today.
import { icon } from './components.js';
import { errorText, formatDay, formatNumber, formatTime, formatYearDay, store, ui, weather } from './context.js';
import { adviceOf } from './climate.js';
import { localDay } from './days.js';
import { $, button, closeDialog, el, showDialog, toast } from './dom.js';
import { t } from './i18n.js';
import { heading, terms } from './sheets.js';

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
    const allow = button(t('weather.allow'), () => {
      allow.disabled = true; // the device can take some seconds
      const left = () => !allow.isConnected || !$('dialog').open; // cancelled, or something else is being done
      weather.start(left).then(async () => {
        if (left()) return;
        closeDialog();
        ui.refresh();
        await weather.refresh();
        if (weather.error) toast(errorText(weather.error));
      }).catch((error) => { if (left()) return; allow.disabled = false; toast(errorText(error)); });
    }, 'primary');
    showDialog(heading(t('weather.title')), el('p', { className: 'help', textContent: t('weather.intro') }), el('p', { className: 'help', textContent: t('weather.privacy') }), source(),
      el('div', { className: 'actions' }, button(t('common.cancel'), closeDialog, 'quiet'), allow));
    return;
  }
  showDialog(heading(t('weather.title')), terms([
    [t('weather.position'), positionText(place)],
    [t('weather.usual'), place.frosts ? frostText(place.frosts) : t('weather.waiting')],
    [t('weather.updated'), place.at ? `${formatDay(localDay(new Date(place.at)))}, ${formatTime(new Date(place.at))}` : t('weather.waiting')],
  ]), el('p', { className: 'help', textContent: t('weather.withdraw') }), source(),
  el('div', { className: 'actions' }, button(t('weather.erase'), () => { weather.stop(); closeDialog(); ui.refresh(); }, 'danger'), button(t('common.close'), closeDialog, 'primary')));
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
