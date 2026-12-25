// What the screens share: the storage, the state of the interface and common texts.
import { toast } from './dom.js';
import { AppError } from './errors.js';
import { locale, t } from './i18n.js';
import { areaOf, areas, FIRST_AREA, itemOf } from './records.js';
import { deviceStorage } from './storage.js';
import { createStore } from './store.js';

export const storage = deviceStorage(localStorage);
export const store = createStore(storage);

/** @type {Interface} */
export const ui = {
  view: 'tasks',
  area: null, // id of the only area shown, or null for all of them
  later: false, // whether the tasks of a distant date are shown
  query: '', // what is searched among the items
  // All are set by main.js.
  go: () => {},
  refresh: () => {},
  changeLanguage: () => {},
};

/** @param {unknown} error */
export const errorText = (error) => (error instanceof AppError
  ? t(`error.${error.code}`, ...error.details)
  : t('error.unexpected', error instanceof Error ? error.message : String(error)));

// Does something, or explains why it is not possible. Returns true on success.
/** @param {() => void} work */
export function tried(work) {
  try {
    work();
    return true;
  } catch (error) {
    toast(errorText(error));
    return false;
  }
}

// Changes the data, or explains why it is not possible. Returns true on success.
/** @param {(home: Home) => void} action */
export const attempt = (action) => tried(() => store.change(action));

// The first area has no name until it is renamed: its name follows the language.
/** @param {Area} area */
export const areaName = (area) => area.name || (area.id === FIRST_AREA ? t('area.garden') : '');

// The area shown. It can have been deleted since it was chosen.
export const shownArea = () => {
  if (!areas(store.state).some((area) => area.id === ui.area)) ui.area = null;
  return ui.area;
};

// What a record is about: "Hedge · Garden".
/** @param {Subject} record */
export const whereabouts = (record) => [itemOf(store.state, record)?.name, areaName(areaOf(store.state, record))].filter(Boolean).join(' · ');

// The year is only useful when it is another one.
/** @param {string} day */
export const formatDay = (day) => new Date(day).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'long', year: day.startsWith(String(new Date().getFullYear())) ? undefined : 'numeric', timeZone: 'UTC' });
/** @param {string} day */
export const formatMonth = (day) => new Date(day).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
