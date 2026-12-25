// What the screens share: the storage, the state of the interface and common texts.
import { toast } from './dom.js';
import { AppError } from './errors.js';
import { t } from './i18n.js';
import { deviceStorage } from './storage.js';

export const storage = deviceStorage(localStorage);

/** @type {Interface} */
export const ui = {
  view: 'tasks',
  // Both are set by main.js.
  go: () => {},
  changeLanguage: () => {},
};

/** @param {unknown} error */
const errorText = (error) => (error instanceof AppError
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
