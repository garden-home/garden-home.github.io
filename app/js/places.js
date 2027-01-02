// Tasks, or problems, put together by where they are, to do at once what is in the same place.
import { areaOf, areas, groupOf, itemOf, roomOf } from './records.js';

const TOGETHER = 2; // from so many of them, a room or a group has its own title

// The room that a record is in, or else its group. A room or a group is its own.
/** @type {(home: Home, record: Subject) => Item | null} */
function aroundOf(home, record) {
  const item = itemOf(home, record);
  if (!item || item.deletedAt) return null;
  const group = item.gathers ? item : groupOf(home, item);
  const room = item.holds ? item : roomOf(home, item) ?? (group && roomOf(home, group));
  return room ?? group ?? null;
}

// The areas keep their order, and the lines theirs. Those that were deleted come last: what was done there stays in the journal. In an area, what is in no such room nor group comes first. "recordOf" gives what a line is about.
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
    const count = (/** @type {Item | null} */ around) => here.filter((one) => one.around === around).length;
    const own = [...new Set(here.map(({ around }) => around))].filter((around) => around && count(around) >= TOGETHER);
    const rest = here.filter(({ around }) => !own.includes(around));
    return [
      ...(rest.length ? [{ area, around: null, lines: rest.map(({ line }) => line) }] : []),
      ...own.map((around) => ({ area, around, lines: here.filter((one) => one.around === around).map(({ line }) => line) })),
    ];
  });
  return pressing ? places.sort((x, y) => lines.indexOf(x.lines[0]) - lines.indexOf(y.lines[0])) : places;
}
