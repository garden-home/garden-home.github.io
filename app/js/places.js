// Tasks put together by where they are, to do at once what is in the same place.
import { areaOf, areas, groupOf, itemOf, roomOf } from './records.js';

const TOGETHER = 2; // from so many tasks, a room or a group has its own title

// The room that a task is in, or else its group. A room or a group is its own.
/** @type {(home: Home, task: Task) => Item | null} */
function aroundOf(home, task) {
  const item = itemOf(home, task);
  if (!item || item.deletedAt) return null;
  const group = item.gathers ? item : groupOf(home, item);
  const room = item.holds ? item : roomOf(home, item) ?? (group && roomOf(home, group));
  return room ?? group ?? null;
}

// The areas keep their order, and the tasks theirs. In an area, what is in no such room nor group comes first.
/** @type {(home: Home, lines: PlannedTask[]) => { area: Area, around: Item | null, lines: PlannedTask[] }[]} */
export const byPlace = (home, lines) => areas(home).flatMap((area) => {
  const here = lines.filter(({ task }) => areaOf(home, task).id === area.id).map((line) => ({ line, around: aroundOf(home, line.task) }));
  const count = (/** @type {Item | null} */ around) => here.filter((one) => one.around === around).length;
  const own = [...new Set(here.map(({ around }) => around))].filter((around) => around && count(around) >= TOGETHER);
  const rest = here.filter(({ around }) => !own.includes(around));
  return [
    ...(rest.length ? [{ area, around: null, lines: rest.map(({ line }) => line) }] : []),
    ...own.map((around) => ({ area, around, lines: here.filter((one) => one.around === around).map(({ line }) => line) })),
  ];
});
