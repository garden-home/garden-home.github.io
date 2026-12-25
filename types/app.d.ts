// Types used in the JSDoc comments of app/js. For checking only: never published.

/** What every record has. */
interface Dated { id: string; updatedAt: string; deletedAt?: string }

/** A part of the household. "name" is empty for the first one, until it is renamed. */
interface Area extends Dated { name: string; icon: string }

/** Something to look after, in an area. */
interface Item extends Dated { areaId: string; name: string; place: string; notes: string }

/** Everything the app saves, except what is only about this device. */
interface Home { version: number; areas: Area[]; items: Item[] }

interface Store {
  state: Home;
  problem: import('../app/js/errors.js').AppError | null;
  subscribe(listener: () => void): void;
  change(action: (home: Home) => void): void;
  reload(): void;
}

/** "setItem" throws the "storageFull" error when there is no room left: see storage.js. */
type DeviceStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Properties given to an element. Values are converted by the browser, as in HTML. */
type ElementProperties = Record<string, any> & { onclick?: (event: any) => void; onchange?: (event: any) => void; onsubmit?: (event: any) => void };

interface Interface {
  view: string;
  area: string | null;
  query: string;
  refresh(): void;
  go(view: string): void;
  changeLanguage(code: string): void;
}
