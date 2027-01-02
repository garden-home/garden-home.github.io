// Tasks, or problems, put together by where they are, to do at once what is in the same place.
import { areaOf, areas, groupOf, itemOf, roomOf } from './records.js';

// The room that a record is in, or else its group. A room or a group is its own.
/** @type {(home: Home, record: Subject) => Item | null} */
function aroundOf(home, record) {
  const item = itemOf(home, record);
  if (!item || item.deletedAt) return null;
  const group = item.gathers ? item : groupOf(home, item);
  const room = item.holds ? item : roomOf(home, item) ?? (group && roomOf(home, group));
  return room ?? group ?? null;
}

// The lines of a place by item, each one once. What is about the place itself, or about no item, comes first and has no item.
/**
 * @template T
 * @param {Home} home
 * @param {T[]} lines
 * @param {(line: T) => Subject} recordOf
 * @param {Item | null} around the room or the group of the place
 * @param {boolean} pressing as below
 * @returns {{ item: Item | null, lines: T[] }[]}
 */
export function byItem(home, lines, recordOf, around = null, pressing = false) {
  const itemAt = (/** @type {T} */ line) => { const item = itemOf(home, recordOf(line)); return item && item !== around ? item : null; };
  const items = [...new Set(lines.map(itemAt))];
  return (pressing ? items : items.sort((x, y) => Number(Boolean(x)) - Number(Boolean(y)))).map((item) => ({ item, lines: lines.filter((line) => itemAt(line) === item) }));
}

// The areas keep their order, and the lines theirs. Those that were deleted come last: what was done there stays in the journal. In an area, what is in no room nor group comes first. "recordOf" gives what a line is about.
// With "pressing", the lines are from the most pressing one, and the place that has it comes first.
/**
 * @template T
 * @param {Home} home
 * @param {T[]} lines
 * @param {(line: T) => Subject} recordOf
 * @param {boolean} pressing
 * @returns {{ area: Area, around: Item | null, lines: T[] }[]}
 */
export function byPlace(home, lines, recordOf, pressing = false) {
  const places = [...areas(home), ...home.areas.filter(({ deletedAt }) => deletedAt)].flatMap((area) => {
    const here = lines.filter((line) => areaOf(home, recordOf(line)).id === area.id).map((line) => ({ line, around: aroundOf(home, recordOf(line)) }));
    const own = [...new Set(here.map(({ around }) => around))].filter((around) => around);
    const rest = here.filter(({ around }) => !around);
    return [
      ...(rest.length ? [{ area, around: null, lines: rest.map(({ line }) => line) }] : []),
      ...own.map((around) => ({ area, around, lines: here.filter((one) => one.around === around).map(({ line }) => line) })),
    ];
  });
  return pressing ? places.sort((x, y) => lines.indexOf(x.lines[0]) - lines.indexOf(y.lines[0])) : places;
}
