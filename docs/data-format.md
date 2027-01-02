# Data format

What the app saves on the device. The format is number 1: `FORMAT` in `app/js/format.js`, not the app version. The rules for changing it
are in [AGENTS.md](../AGENTS.md#changing-the-data-format).

```json
{
  "version": 1,
  "areas": [
    { "id": "garden", "name": "", "icon": "garden", "updatedAt": "1970-01-01T00:00:00.000Z" },
    { "id": "a1", "name": "Pool", "icon": "pool", "updatedAt": "2026-12-01T10:00:00.000Z" }
  ],
  "items": [
    { "id": "i1", "areaId": "garden", "name": "Hedge", "place": "", "notes": "", "updatedAt": "2026-12-01T10:00:00.000Z" }
  ],
  "tasks": [
    {
      "id": "t1", "areaId": "garden", "itemId": "i1", "name": "Trim", "notes": "", "repeat": { "every": 6, "unit": "month" }, "season": null,
      "due": "2027-03-01", "dueFrom": null, "createdAt": "2026-12-01T10:00:00.000Z", "updatedAt": "2026-12-01T10:00:00.000Z"
    }
  ],
  "entries": [
    {
      "id": "e1", "taskId": "t1", "areaId": "garden", "itemId": "i1", "name": "Trim", "date": "2026-12-05", "comment": "",
      "createdAt": "2026-12-05T10:00:00.000Z", "updatedAt": "2026-12-05T10:00:00.000Z"
    }
  ]
}
```

## Every record

- Every record has an `id`, that never changes, and `updatedAt`, always later than the version it replaces, even if the clock is behind.
- A deleted record is kept with `deletedAt`. With these three fields, two devices are [merged](#merging) record by record.
- Dates with a time are in UTC, in ISO 8601 format with milliseconds.

## Areas

- An area is a part of the household: garden, house, pool... `icon` is one of `ICONS` in `app/js/records.js`. An unknown one is shown as
  "other".
- Every device starts with the same area, `garden`. Its `name` is empty until it is renamed: the app then shows "Garden" in its language.
- At least one area remains.
- Deleting an area also deletes its items, its tasks and its open problems.

## Items

- An item is what is looked after: a plant, a tool, a piece of equipment. It is in one area, `areaId`, that can change. Deleting it also deletes its
  tasks and its open problems.
- `place` is a text that is no longer used since version 0.14: the plan, the room and the group tell it. Older versions need the field, so it stays, and is emptied the next time the item is changed.
- `icon` is one of `ITEM_ICONS` in `app/js/records.js`. Without it, or if it is unknown, the one of the area is shown. An unknown one is kept until the person chooses
  another. Versions before 0.5 keep it without showing it.
- `guide` is the entry of the [maintenance guide](templates.md#maintenance-guide) chosen for the item, one of `GUIDE` in `app/js/guide.js` or one that was [added](#entries-of-the-guide). It is missing without any. An unknown one is kept, and
  versions before 0.6 keep it too. The tasks it proposed are like any others: they do not depend on it.

## Tasks and what was done

- A task is about an area, or about an item if `itemId` is not `null`. The area is then the one of the item: `areaId` is only a
  reminder.
- `repeat` is `null` for a task to do once. `unit` is `day`, `week`, `month` or `year`.
- `season` is `null`, or `{ "from", "to", "since" }`: months from 1 to 12, and the day this season was chosen. `to` can be before `from`:
  the season then goes over the new year. A task never has both `repeat` and `season`.
- `months`, optional, is `{ "from", "to" }`, the months a repeated task is limited to, in the same way. It only counts with `repeat`, and neither for `year`, where `season` tells it, nor for the whole year. Versions before 0.16 keep it, and show the task
  as repeated all year.
- `duration` is optional: how long the task takes, in whole minutes, for the whole group if it is about one. Without it, the app shows an [order of magnitude](templates.md#durations) for the tasks it proposes, which is not saved.
  A task that is joined for a group gets the durations of its items, and those without one are counted like the others.
- `due` is the date chosen by the person, or `null`. It only counts while the last entry of the task is `dueFrom`, `null` for none.
  See [how the date is found](technical.md#when-a-task-has-to-be-done).
- An entry is something that was done. Its `name` is the one the task had. `taskId` is `null` if it was done without a task. A task to do once is over when it has an entry.
- `skipped`, optional, is `true` when the task was given up this time. A version that does not know it shows the entry as done, and finds the same next date, except in the month before a season.
  For a task in a season, `season` is then the year of the season that was given up, the one it starts in.
- Entries remain when their task, item or area is deleted: these keep their name for that.
- `due` and `date` are days, without a time: they are the same in every time zone.

## Rooms

An item with `holds` set to `true` is a [room](technical.md#rooms): other items can be in it. `insideId` is the `id` of the room an item is in. Both are optional, and a version of the app that does not
know them keeps them.

```json
{
  "items": [
    { "id": "i2", "areaId": "garden", "name": "Garden shed", "holds": true, "...": "..." },
    { "id": "i3", "areaId": "garden", "name": "Mower", "insideId": "i2", "...": "..." }
  ]
}
```

- `insideId` only counts if the room is not deleted, is still a room, and is in the same area. Otherwise, the item is simply in its area. A deleted room therefore does not come back when
  something was put in it elsewhere: nothing is out of reach.
- It is ignored on a room: a room is not in another one.
- `shapeId`, optional too, is the `id` of the [shape](#plan) of the plan that a room is. It only counts if the item is a room and the shape is not deleted. Its `spot` then only counts if it is in this shape.

- `part`, optional, is the wall, the door, the window, the gate, the fence or the roof of the plan that an item is on, as for a [problem](#types-and-parts-of-the-plan). It is ignored once the drawing is deleted, for a room, and when the item has a `spot`:
  a version that does not know it has then moved the item.

## Groups

An item with `gathers` set to `true` is a [group](technical.md#groups), and `groupId` is the `id` of the group an item is in. They are optional and follow the same rules as `holds` and `insideId`. An item
with both `holds` and `gathers` is a room.

An item in a room or a group also has `heldIn`, the `id` of the area where it was put in it. When it is not its area any more, a version that does not know the rooms and the groups has moved it: it is no
longer in them.

An entry about the task of a group has four more optional fields:

```json
{
  "entries": [
    { "id": "e2", "taskId": null, "partOf": "t2", "itemId": "i4", "doneIds": ["i5", "i6"], "leftIds": ["i7"], "round": 0, "...": "..." },
    { "id": "e3", "taskId": "t2", "itemId": "i4", "doneIds": ["i7"], "round": 0, "...": "..." }
  ]
}
```

- `doneIds` are the items it was done for. They stay when these items are deleted.
- `round` is the number of times the task was over before, from 0. An entry without it, from a version that does not know the groups, is about the whole group.
- `partOf` is the `id` of the task when some items were left, and `leftIds` are these items. `taskId` is then `null`, so that a version that does not know the groups leaves the task open: it shows this entry as something done without
  a task.

## Plan

`plan` is optional: it is missing until the plan is started. An item on the plan has a `spot`, which is missing otherwise. A version of the
app that does not know them keeps them.

```json
{
  "items": [{ "id": "i1", "...": "...", "spot": { "levelId": "outside", "x": 6, "y": 0.6 } }],
  "plan": {
    "levels": [{ "id": "ground", "name": "", "floor": 0, "updatedAt": "1970-01-01T00:00:00.000Z" }],
    "shapes": [
      { "id": "s1", "levelId": "ground", "kind": "room", "name": "Kitchen", "points": [[0, 0], [4, 0], [4, 3], [0, 3]], "updatedAt": "2026-12-01T10:00:00.000Z" }
    ],
    "openings": [
      { "id": "o1", "levelId": "ground", "kind": "door", "x": 2, "y": 0, "angle": 0, "width": 0.9, "updatedAt": "2026-12-01T10:00:00.000Z" }
    ]
  }
}
```

- Lengths are in meters, to the millimeter, and angles in degrees. `x` goes to the right and `y` down. All the levels share the same origin: what
  is above something has the same coordinates.
- A level has a `floor`: 0 for the ground, negative below, `null` outside. A plan starts with `outside` and `ground`, the same on every
  device. Their `name` is empty until they are renamed.
- A shape is a room, a zone or a roof: its corners, in order. `kind` is one of `KINDS` in `app/js/drawing.js`. An unknown one is accepted and shown as
  "other", so that a newer version can add some. An empty `name` shows the kind.
- `height`, optional, is how high a zone is, in meters, or how deep when it is negative. It starts from the top of the smallest zone that its middle is in. It is missing when the zone is flat, and ignored for a room. Versions before 0.15 keep it without showing it.
- A roof is a shape of the kind `roof`, with a `roof`: its `form` (`gable`, `hip`, `shed` or `flat`), its `slope` in degrees, and its `side`, from 0 to 3, which is the one the water goes to: the top, the right, the bottom or the left one of the rectangle around it, before it is turned. An unknown `form` is kept and shown as a flat one.
  Versions before 0.19 keep a roof, but show it as a zone of the kind "other", which covers the rooms.
- The shapes of a level with the same `group` move and turn together. It is missing for a shape on its own, and one alone in its group is like it. Version 0.3
  keeps it, but moves each shape on its own.
- An opening is a door, a window, a gate or a fence: its middle, its direction and its width, which is the length of a fence. Its `kind` is `door`, `window`, `gate` or `fence`. An unknown one is accepted and shown as a door: this is what the versions before 0.13 do with a gate, and those before 0.15 with a fence.
- `height` and `depth`, optional, are those of a fence, in meters. The `height` of a gutter or a downpipe is the one of its top. They are missing when they are the usual ones of its `style`, in `STYLES`. A fence or a railing is thin: it has no `depth`. Versions before 0.15 keep both without showing them.
- `bends`, optional, is for a fence that turns: its corners between its two ends, in order. Each one is how far along the line between both ends, then how far on its right, in meters from the middle of this line. `x`, `y`, `angle` and `width` are those of this line.
  Moving or turning the fence therefore moves its corners, even with the versions before 0.19, which keep them but show a straight fence. One whose ends are at the same place has a `width` of 1 mm. It is missing when the fence is straight.
- `style`, optional, is a more precise door, window, gate or fence, one of `STYLES` in `app/js/drawing.js`, such as `frontDoor` or `lowWall`. Versions before 0.17 show a garage door as a door. `gutter` and `downpipe` are of the kind `fence`, as versions before 0.19 show them as a fence; the `width` of a downpipe is 0.1 m, and its `angle` tells nothing. It is missing when nothing more was told. An unknown one, or one of another kind, is kept and shown as its `kind`.
- An opening has a place of its own rather than an edge of a shape: a wall
  can be shared by two rooms, or come from an imported plan where rooms are not known.
- What is imported from a file is saved as shapes and openings like the others: nothing tells where they come from.
- Deleting a level deletes what is drawn on it, and takes its items and problems off the plan.

## Problems

`problems` is optional: it is missing until a problem is reported. A version of the app that does not know it keeps it.

```json
{
  "problems": [
    {
      "id": "p1", "areaId": "garden", "itemId": "i1", "name": "Leak", "notes": "", "action": "repair", "priority": "normal", "since": "2026-12-18", "solved": null,
      "spot": { "levelId": "outside", "x": 6, "y": 0.6 }, "createdAt": "2026-12-18T10:00:00.000Z", "updatedAt": "2026-12-18T10:00:00.000Z"
    }
  ]
}
```

- A problem is about an area or an item, like a task. `since` is the day it was noticed, and `solved` the day it was solved, or `null` while it is open.
- `action` is what to do about it, one of `ACTIONS` in `app/js/records.js`, and `priority` how much it matters, one of `PRIORITIES`. They do not depend on
  each other. Unknown ones are accepted, and shown as "to repair" and "normal".
- `spot` is missing when the problem has no place of its own on the plan. It is not used while its item is on the plan: the item shows the problem.
- The solved ones remain when their item or area is deleted, like the entries.

## Types and parts of the plan

A problem, a task and an entry have two optional fields:

```json
{ "kind": "plumbing", "part": { "id": "s1", "side": 2, "at": 0.25 } }
```

- `kind` is one of `TRADES` in `app/js/records.js`. An unknown one is accepted, kept and not shown.
- `part` is a door, a window, a gate, a fence or a gutter, with the `id` of the opening alone, a roof, with the `id` of its shape alone, or a wall: the `id` of the shape, the number of its side from 0, and how far along it, from 0 to 1. It is ignored once the drawing is
  deleted, or if the side does not exist.
- An entry has those its task had.

## Photos

`photos` is optional: it is missing until a photo is added. A version of the app that does not know it keeps it. The pictures are not in it.

```json
{
  "photos": [
    { "id": "ph1", "about": "p1", "width": 1600, "height": 1200, "createdAt": "2026-12-18T10:00:00.000Z", "updatedAt": "2026-12-18T10:00:00.000Z" }
  ]
}
```

- `about` is the `id` of an item, a problem or an entry. `width` and `height` are in pixels.
- `id` is also the name of its [file](synchronization.md#photos) in the shared repository: it only has letters, digits, `-` and `_`.
- They are records of their own, so that two devices can each add one at the same time.

## Entries of the guide

`guides` is optional: it is missing until an entry of the [maintenance guide](technical.md#entries-of-the-guide) is changed or added. A version of the app that does not know it keeps it.

```json
{
  "guides": [
    { "id": "bed", "name": "", "tasks": [{ "id": "bedSheets", "name": "", "repeat": { "every": 2, "unit": "week" }, "season": null }, { "id": "bedVacuum", "name": "" }], "updatedAt": "2026-12-29T10:00:00.000Z" },
    { "id": "g1", "name": "Robot mower", "words": "robot", "section": "outdoors", "icon": "mower", "note": "", "tasks": [{ "id": "gt1", "name": "Change the blades", "repeat": { "every": 3, "unit": "month" }, "season": null }], "updatedAt": "2026-12-29T10:00:00.000Z" }
  ]
}
```

- A record whose `id` is one of `GUIDE` in `app/js/guide.js` changes this entry, and its `name` is empty. Any other one was added by the person. Without a name, it is about an entry of a newer version: it is kept and not shown.
- `tasks` are all the tasks of the entry: one of the app that is missing was removed, unless it is new. An empty `name`, or `repeat` and `season` both missing, stand for those of the app. A task that has neither a name nor a known `id` is not shown.
- `known`, optional, has the `id` of every task of the app when its entry was changed: one that is neither there nor in `tasks` came with a later version, and is shown. Records from before 0.15 have no such list: only the tasks that came with it are then new, see `CAME_WITH_KNOWN` in `app/js/guides.js`. An added entry has none.
- `periods`, optional, has the [months](#tasks-and-what-was-done) of the repeated tasks that are not those of the app, by the `id` of the task: `{ "poolSkimmers": { "from": 6, "to": 9 } }`, or `null` for all the year. It is apart from `tasks`, which a version that
  does not know it writes again: versions before 0.16 keep it, and propose these tasks for all the year.
- `note` is the advice. Without it, the one of the app is shown.
- `tender` and `thirsty`, optional, are `true` for an added entry that fears frost, or that suffers first from a dry spell. For those of the app, `GUIDE` tells it.
- `words` are the other names, separated by commas. `section` is one of `SECTIONS` in `app/js/guide.js`, or `other`. An unknown section or icon is kept, and shown as `other`.

## People

`people` is optional: it is missing until someone is added. A version of the app that does not know it keeps it.

```json
{
  "people": [
    { "id": "h1", "name": "Alice", "updatedAt": "2026-12-29T10:00:00.000Z" },
    { "id": "h2", "name": "Mr Smith", "outside": true, "trade": "Plumber", "updatedAt": "2026-12-29T10:00:00.000Z" }
  ]
}
```

- `outside` tells someone who is not of the household, and `trade` what they do. Both are optional.
- A task and a problem have an optional `forId`: the person they are for. It counts as nobody once this person is deleted.
- An entry, and a problem that is solved, have an optional `byId`: the person who did it. Their name is still shown once they are deleted: it stays in the data.
- A version that does not know the people records what is done without `byId`.

## Reading

| Situation | Behavior |
|---|---|
| Older format | Migrated step by step. The original is first copied; without room for that copy, nothing is saved |
| Newer format | Nothing is written. The app asks to be updated |
| Damaged data | Copied, then the app starts afresh. Without room for that copy, nothing is saved |
| Unknown field or section | Kept as is |

## Merging

`merge.js` merges the data of the device with the [shared file](synchronization.md), which has the same format.

- For each record, the most recent `updatedAt` wins, for the whole record. With the same date, every device makes the same choice.
- The order of the records is the one of the shared file, followed by what it does not have yet.
- Something deleted on a device comes back if another device was still using it: an item with a task to do or an open problem, an area with an item, a task
  or an open problem, a level with something drawn on it. What is over, such as the entries, does not bring anything back.
- An item, a problem or an entry also comes back if a photo was added to it after its deletion. The older photos are deleted with it, even when the version that deleted it
  did not know them.
- If the last areas, or the last levels, were each deleted on another device, the one deleted last comes back.
- An item in a [room](#rooms) or a [group](#groups) takes the area of this one, the room first, if one of them was moved on another device, unless `heldIn` tells that it was taken out. It is then one millisecond more recent too.
- What comes back is one millisecond more recent than its deletion, so that every device finds the same result.
- Unknown sections, and unknown fields of the plan, come from the shared file: only a newer version changes them.

## Local storage

| `localStorage` key | Content |
|---|---|
| `garden-home` | The data |
| `garden-home-language` | Language chosen on this device |
| `garden-home-person` | Who uses this device, the `id` of one of the [people](#people): neither in the backup nor in the shared file |
| `garden-home-weather` | Rounded position, its usual frosts and its forecast, only on this device: neither in the backup nor in the shared file |
| `garden-home-sync` | Repository and token, only on this device: neither in the backup nor in the shared file |
| `garden-home-vN` | Copy of the data in format N, before migration |
| `garden-home-unreadable` | Copy of data the app could not read |

The pictures are too large for it. They are in IndexedDB, in two databases:

| Database | Content |
|---|---|
| `garden-home-pictures` | The [picture under each level](technical.md#background-picture) of the plan, only on this device |
| `garden-home-photos` | The [photos](#photos) added or opened on this device |
