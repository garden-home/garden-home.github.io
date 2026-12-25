// Types used in the JSDoc comments of app/js. For checking only: never published.

/** "setItem" throws the "storageFull" error when there is no room left: see storage.js. */
type DeviceStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Properties given to an element. Values are converted by the browser, as in HTML. */
type ElementProperties = Record<string, any> & { onclick?: (event: any) => void; onchange?: (event: any) => void };

interface Interface {
  view: string;
  go(view: string): void;
  changeLanguage(code: string): void;
}
