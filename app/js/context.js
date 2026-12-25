// What the screens share: the storage, the state of the interface and common texts.
import { toast } from './dom.js';
import { AppError } from './errors.js';
import { t } from './i18n.js';
import { areas, FIRST_AREA } from './records.js';
import { deviceStorage } from './storage.js';
import { createStore } from './store.js';

export const storage = deviceStorage(localStorage);
export const store = createStore(storage);

/** @type {Interface} */
export const ui = {
  view: 'tasks',
  area: null, // id of the only area shown, or null for all of them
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
