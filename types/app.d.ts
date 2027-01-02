// Types used in the JSDoc comments of app/js. For checking only: never published.

/** What every record has. */
interface Dated { id: string; updatedAt: string; deletedAt?: string }

/** A part of the household. "name" is empty for the first one, until it is renamed. */
interface Area extends Dated { name: string; icon: string }

/** Someone of the household, or from outside with "outside", such as a craftsman. "trade" is what they do. */
interface Person extends Dated { name: string; outside?: boolean; trade?: string }
/** Who something is for, and who did it: ids of people. */
interface Assigned { forId?: string; byId?: string }

/** Something to look after, in an area. With "holds", it is a room, such as the garage, and other items can be in it: "insideId" is the id of theirs. "shapeId" is the room of the plan it is.
 * With "gathers", it is a group, such as all the roses: "groupId" is the id of theirs.
 * "part" is the wall, the door or the window it is on. It only counts without a "spot".
 * "heldIn" is the area where it was put in its room or group: another area tells that a version that does not know them took it out. */
interface Item extends Dated { areaId: string; name: string; place: string; notes: string; spot?: Spot; part?: Part; icon?: string; guide?: string; holds?: boolean; insideId?: string; shapeId?: string; gathers?: boolean; groupId?: string; heldIn?: string }

/** In meters, from above: x goes to the right and y down. */
type Point = [number, number];
interface Box { left: number; top: number; right: number; bottom: number }

/** Where an item is on the plan. */
interface Spot { levelId: string; x: number; y: number }

/** "floor" is 0 for the ground, and null outside. "name" is empty for the first ones, until they are renamed. */
interface Level extends Dated { name: string; floor: number | null }

/** A room or a zone. Without a name, its kind is shown. The shapes with the same "group" move together. "height" is how much a zone is raised, in meters, or dug when it is negative. */
interface Shape extends Dated { levelId: string; kind: string; name: string; points: Point[]; group?: string; height?: number; roof?: Roof }
/** Of a shape that is a roof: one of "FORMS", its slope in degrees, and which side of the rectangle around it the water goes to, from 0 to 3. */
interface Roof { form: string; slope: number; side: number }

/** A door, a window, a gate or a fence: its middle, its direction in degrees and its width, or its length for a fence. "style" is the precise one, such as a front door, once it was told. "height" and "depth" are only for a fence, when they are not the usual ones. "bends" are the corners of a fence that turns, from its first end: along it and across it, in meters from its middle. Its "width" is then from an end to the other. */
interface Opening extends Dated, Spot { kind: string; style?: string; angle: number; width: number; height?: number; depth?: number; bends?: Point[] }
/** Where a fence is: what "traced" gives. Without bends, it is straight. */
interface Trace { x: number; y: number; angle: number; width: number; bends: Point[] | undefined }

/** Rooms, doors and windows read from a file, that are not on the plan yet. */
interface Block { shapes: Pick<Shape, 'kind' | 'name' | 'points'>[]; openings: Pick<Opening, 'kind' | 'x' | 'y' | 'angle' | 'width'>[] }
/** Where a block goes: its middle, how much it is turned, in degrees, and stretched. */
interface Frame { x: number; y: number; angle: number; scale: number }

/** A line of a DXF file. "center" is the one of an arc: the hinge of a door. "name" gives the blocks it is in, with their layers, and "group" the number of the last one, or 0. */
interface DrawnLine { layer: string; name: string; group: number; points: Point[]; center?: Point }
interface DrawnText { layer: string; text: string; at: Point; height: number }
/** What is read in a DXF file. "unit" is in meters, or null if the file does not tell. */
interface Drawing { unit: number | null; lines: DrawnLine[]; texts: DrawnText[] }

interface Plan { levels: Level[]; shapes: Shape[]; openings: Opening[] }

/** What a task, or something done, is about. */
interface Subject { areaId: string; itemId: string | null }

/** A door, a window or a wall of the plan: the id of the opening, or the one of the room with one of its sides and how far along it, from 0 to 1. */
interface Part { id: string; side?: number; at?: number }
/** What it is about in the building: a trade such as plumbing, and a part of the plan. */
interface Located { kind?: string; part?: Part }
/** A part of the plan with something to tell. "id" is the key of the part, and not the one of a record. */
interface PartPin { id: string; onPart: Part; name: string; spot: Spot }
type Pin = (Item | Problem | PartPin) & { spot: Spot };

interface Repeat { every: number; unit: string }

/** Months from 1 to 12. */
interface Season { from: number; to: number }

/** A usual task that the app proposes, with a repetition or a season. */
interface Template { id: string; repeat?: Repeat; season?: Season; months?: Season }
/** A usual task of the maintenance guide. */
interface Care extends Template { noted?: true; later?: true; frost?: 'last' | 'after' | 'later' | 'before' | 'first' }

/** An entry of the maintenance guide that the person changed or added. The id is the one of the entry of the app, whose name is then empty. What is missing is as in the app. "known" has the tasks of the app when it was changed: one that is not in "tasks" was removed, and another one is new. "periods" has the months of the tasks, by their id, when they are not those of the app: null for all the year. */
interface GuideTask { id: string; name: string; repeat?: Repeat | null; season?: Season | null }
interface GuideRecord extends Dated { name: string; words?: string; section?: string; icon?: string; note?: string; tender?: boolean; thirsty?: boolean; tasks: GuideTask[]; known?: string[]; periods?: Record<string, Season | null> }
/** An entry as it is shown. An empty name, or no note, stands for the one of the app. "fixed" when the dates were chosen by the person: the climate does not move them. "ownMonths" is the same for the months of a repetition. */
interface CardTask { id: string; name: string; repeat: Repeat | null; season: Season | null; state: 'changed' | 'added' | null; months?: Season; fixed?: true; ownMonths?: true; noted?: true; later?: true; frost?: Care['frost'] }
interface Card { id: string; section: string; icon: string; own: boolean; changed: boolean; name: string; words: string; note?: string; noted: boolean; tender: boolean; thirsty: boolean; tasks: CardTask[] }

/** A task of an entry as it is given to an item: with the name and the dates that are shown. "names" are those it has in every language. */
interface PlainTask { id: string; name: string; names?: string[]; repeat: Repeat | null; season: Season | null; months?: Season; notes?: string; due?: string | null; forId?: string }

/** What a line tells of where it is: the icon of its item, its area, which stands out, then the rest. */
interface Where { glyph?: string; area?: { icon: string; name: string }; text?: string }
/** A few letters at the end of a line, and the whole of it in "label". */
interface Mark { text: string; label?: string; look?: 'pressing' | 'warning' | 'strong' }
/** What an item, or a whole area without "itemId", should have. What the older versions proposed tells which tasks the person did not change. */
interface Proposal { areaId: string; itemId: string | null; tasks: (PlainTask & { formerNames?: string[]; formerDates?: { repeat: Repeat | null; season: Season | null; months?: Season }[] })[] }
interface Outdated { task: Task; next: PlainTask; asBefore: boolean }

/** The entry of an item and its tasks, in a form. "kept" is when an entry that is not known has to stay. */
interface CareFields { nodes: HTMLElement[]; entry(): string; choose(entry: string): void; fill(): void; place: Place | null; kept(): boolean }

/** Something to do, about an area or one of its items. */
interface Task extends Dated, Subject, Located, Assigned {
  name: string; notes: string; createdAt: string;
  /** Without any of the two, the task is only done once. A task never has both. */
  repeat: Repeat | null;
  /** "since" is the day it was chosen: the seasons already over do not count. */
  season: (Season & { since: string }) | null;
  /** The months a repeated task is limited to. They only count with "repeat", and not every year: see periodOf in planning.js. */
  months?: Season;
  /** The date chosen by the person. It counts as long as the last time the task was done is still "dueFrom". */
  due: string | null; dueFrom: string | null;
  /** In minutes, for the whole task, as the person estimates it. */
  duration?: number;
}

/** Something that was done, for a task or not. "doneIds" are the items of the group it was done for. When some are left, the task is not over:
 * its id is in "partOf", and not in "taskId", and "leftIds" are these items. "round" is the number of times the task was over before, from 0.
 * With "skipped", it was given up this time and not done: "season" is
 * then the year of the last season that this counts for. */
interface Entry extends Dated, Subject, Located, Assigned { taskId: string | null; name: string; date: string; comment: string; createdAt: string; partOf?: string; doneIds?: string[]; leftIds?: string[]; round?: number; skipped?: boolean; season?: number }

/** A problem or a point to watch. "since" and "solved" are days. "spot" only counts if its item is not on the plan. */
interface Problem extends Dated, Subject, Located, Assigned { name: string; notes: string; action: string; priority: string; since: string; solved: string | null; createdAt: string; spot?: Spot }

/** A photo of an item, a problem or something done: "about" is its id. The picture itself is a file of its own. */
interface Photo extends Dated { about: string; width: number; height: number; createdAt: string }

/** What a pin of the plan tells. */
type State = 'late' | 'now' | 'problem';

type PlanGroup = 'late' | 'now' | 'coming' | 'later' | 'done';
/** "bound" tells that "day" is the first or the last day of a season. */
interface Planned { group: PlanGroup; day: string | null; bound?: 'from' | 'until' }
interface PlannedTask extends Planned { task: Task }
/** What the agenda has on a day. "expected" is what should be repeated then, "problems" those that are open today, and
 * "noticed" those that were noticed on another day. */
interface AgendaDay { late: PlannedTask[]; problems: Problem[]; noticed: Problem[]; todo: PlannedTask[]; expected: PlannedTask[]; over: { date: string; entry?: Entry; problem?: Problem }[] }

/** Everything the app saves, except what is only about this device. */
interface Home { version: number; areas: Area[]; items: Item[]; tasks: Task[]; entries: Entry[]; plan?: Plan; problems?: Problem[]; photos?: Photo[]; guides?: GuideRecord[]; people?: Person[] }

/** Where a change comes from: the person, another device, or the data read again. */
type ChangeOrigin = 'user' | 'sync' | 'reload';

interface Store {
  state: Home;
  problem: import('../app/js/errors.js').AppError | null;
  readonly blocked: boolean;
  subscribe(listener: (origin: ChangeOrigin) => void): void;
  change(action: (home: Home) => void): void;
  replace(next: Home, origin: ChangeOrigin): void;
  reload(): void;
}

/** The private repository, as "owner/name", and the token that opens it. */
interface SyncConfig { repo: string; token: string }

interface Syncer {
  running: boolean;
  error: unknown;
  /** When it last succeeded, since the app was opened. */
  last: Date | null;
  readonly config: SyncConfig | null;
  subscribe(listener: () => void): void;
  configure(config: SyncConfig): Promise<void>;
  stop(): void;
  schedule(wait?: number): void;
  run(): Promise<void>;
}

/** In degrees. */
interface Position { latitude: number; longitude: number }
/** The latest frost before the summer and the earliest one after it, as "MM-DD". */
interface Frosts { last: string | null; first: string | null }
/** A day at a place: °C and mm. */
interface Weather { day: string; min: number; max: number; rain: number }
/** Kept on this device only. "at" is when the forecast was received, and "year" when the frosts were. */
interface Place extends Position { frosts?: Frosts; year?: number; forecast?: Weather[]; at?: number }
interface WeatherWatch {
  error: unknown;
  readonly place: Place | null;
  subscribe(listener: () => void): void;
  /** Asks once for the position of the device and keeps it, unless "cancelled" says no by then. */
  start(cancelled?: () => boolean): Promise<void>;
  /** Keeps this place, made less precise. */
  settle(position: Position): void;
  stop(): void;
  refresh(): Promise<void>;
}

/** "setItem" throws the "storageFull" error when there is no room left: see storage.js. */
type DeviceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Properties given to an element. Values are converted by the browser, as in HTML. */
type ElementProperties = Record<string, any> & { onclick?: (event: any) => void; onchange?: (event: any) => void; onsubmit?: (event: any) => void };

/** Where a picture is under the plan: its middle and its angle, the meters of one of its pixels, and its size in pixels. */
interface Placed { x: number; y: number; angle: number; scale: number; width: number; height: number }
/** The picture under a level. "opacity" goes from 0, hidden, to 1. */
interface Picture extends Placed { levelId: string; blob: Blob; opacity: number }
interface PictureStorage {
  get(levelId: string): Promise<Picture | undefined>;
  put(picture: Picture): Promise<void>;
  remove(levelId: string): Promise<void>;
}

/** A photo, as it is kept on this device. */
interface KeptPhoto { id: string; blob: Blob }
interface PhotoStorage {
  get(id: string): Promise<KeptPhoto | undefined>;
  put(photo: KeptPhoto): Promise<void>;
  remove(id: string): Promise<void>;
}

/** What is seen of a level: its top left corner, in meters, and the pixels of a meter. */
interface Camera { x: number; y: number; scale: number }
/** The same for the model of the plan: the point in the middle, how high it is, and the angles it is seen from, in degrees. */
interface ModelCamera extends Camera { z: number; turn: number; tilt: number }
/** Where a point is on the screen, the point of a floor that is there, and how close to the person a point is. */
interface Lens { at(point: Point, high: number): Point; ground(place: Point, high: number): Point; near(point: Point): number }
/** Where a shape is in the model, from the floor of its level: what it is on, where it starts, where it ends, and how high is what stands on it: a hole is not filled. */
interface Relief { under: Shape | null; base: number; top: number; ground: number }
/** A wall of the model. "base" is how high it starts, from the floor of its level. A "gate" or a fence, that stands alone, is only its hole. "tops" is how high its two ends are, from there, when it stops under a roof. */
interface Wall { shape: Shape; side: number; gate?: true; tops?: [number, number]; band?: { points: Point[]; first: boolean; last: boolean }; base?: number; edge: [Point, Point]; long: number; inward: Point; holes: { opening: Opening; from: number; to: number; bottom: number; top: number }[] }
/** A level of the model, with what is told on its walls. */
interface Floor { level: string; z: number; pins: Pin[] }
/** What is at the same height in the model. "house" is the one seen from the outside, "shared" the walls of other rooms at the same place as each one, "reliefs" the heights of the shapes of each level. */
interface Storey { z: number; roofs: { shape: Shape; base: number; over: Point[] | null }[]; house: Shape[]; houseWalls: Set<Wall>; walls: Wall[]; shared: Map<Wall, Wall[]>; names: { shape: Shape; spot: Point; text: string; high: number }[]; reliefs: Map<string, Map<Shape, Relief>> }
/** What is selected on the plan, with one of its corners or not. */
interface Selected { hit: string; id: string; corner?: number; side?: number }
/** What is drawn on the canvas. */
interface Scene {
  home: Home; level: string; camera: Camera; width: number; height: number; editing: boolean; selected: Selected | null;
  states: Map<string, State[]>; only: State | null; parts: PartPin[];
  /** The rooms of the level that this one is put in line with, while it is changed. */
  beside: Shape[];
  /** The items that are searched, or null for all of them. */
  wanted: Set<string> | null;
  /** The lines that what is moved is put on: across x (0) or y (1), and where. */
  guides: [number, number][];
  /** The sides at a right angle, while a corner is moved. */
  rays: [Point, Point][];
  /** What is measured, written above the finger. */
  measure: { at: Point; text: string } | null;
  /** What is being drawn. */
  sketch: Point[] | null;
  /** What was read in a file, until it is added. */
  block: Block | null;
  /** Whether the shape to link to the selected one is being chosen. */
  linking: boolean;
  /** Whether a picture is seen through the shapes. */
  over: boolean;
  /** The points of the picture between which the distance is about to be told. */
  marks: Point[];
}

/** What the lists are limited to: the ids of what is chosen, or an empty text. "needs" are among NEEDS: any of them will do. */
interface Filter { area: string; room: string; group: string; guide: string; person: string; needs: string[] }

interface Interface {
  showPart(part: Part): void;
  view: string;
  area: string | null;
  coming: boolean;
  later: boolean;
  query: string;
  model: boolean;
  level: string | null;
  found: string | null;
  placing: string | null;
  agenda: boolean;
  filter: Filter;
  day: string | null;
  refresh(): void;
  go(view: string): void;
  changeLanguage(code: string): void;
}
