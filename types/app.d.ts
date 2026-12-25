// Types used in the JSDoc comments of app/js. For checking only: never published.

/** What every record has. */
interface Dated { id: string; updatedAt: string; deletedAt?: string }

/** A part of the household. "name" is empty for the first one, until it is renamed. */
interface Area extends Dated { name: string; icon: string }

/** Something to look after, in an area. */
interface Item extends Dated { areaId: string; name: string; place: string; notes: string }

/** What a task, or something done, is about. */
interface Subject { areaId: string; itemId: string | null }

interface Repeat { every: number; unit: string }

/** Months from 1 to 12. */
interface Season { from: number; to: number }

/** A usual task that the app proposes, with a repetition or a season. */
interface Template { id: string; repeat?: Repeat; season?: Season }

/** Something to do, about an area or one of its items. */
interface Task extends Dated, Subject {
  name: string; notes: string; createdAt: string;
  /** Without any of the two, the task is only done once. A task never has both. */
  repeat: Repeat | null;
  /** "since" is the day it was chosen: the seasons already over do not count. */
  season: (Season & { since: string }) | null;
  /** The date chosen by the person. It counts as long as the last time the task was done is still "dueFrom". */
  due: string | null; dueFrom: string | null;
}

/** Something that was done, for a task or not. */
interface Entry extends Dated, Subject { taskId: string | null; name: string; date: string; comment: string; createdAt: string }

type PlanGroup = 'late' | 'now' | 'coming' | 'later' | 'done';
/** "bound" tells that "day" is the first or the last day of a season. */
interface Planned { group: PlanGroup; day: string | null; bound?: 'from' | 'until' }
interface PlannedTask extends Planned { task: Task }

/** Everything the app saves, except what is only about this device. */
interface Home { version: number; areas: Area[]; items: Item[]; tasks: Task[]; entries: Entry[] }

interface Store {
  state: Home;
  problem: import('../app/js/errors.js').AppError | null;
  subscribe(listener: () => void): void;
  change(action: (home: Home) => void): void;
  replace(next: Home): void;
  reload(): void;
}

/** "setItem" throws the "storageFull" error when there is no room left: see storage.js. */
type DeviceStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Properties given to an element. Values are converted by the browser, as in HTML. */
type ElementProperties = Record<string, any> & { onclick?: (event: any) => void; onchange?: (event: any) => void; onsubmit?: (event: any) => void };

interface Interface {
  view: string;
  area: string | null;
  later: boolean;
  query: string;
  refresh(): void;
  go(view: string): void;
  changeLanguage(code: string): void;
}
