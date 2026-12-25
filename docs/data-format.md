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
    { "id": "i1", "areaId": "garden", "name": "Hedge", "place": "North side", "notes": "", "updatedAt": "2026-12-01T10:00:00.000Z" }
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
- A deleted record is kept with `deletedAt`. With these three fields, two devices can later be merged record by record, without
  converting anything: the most recent change wins.
- Dates with a time are in UTC, in ISO 8601 format with milliseconds.

## Areas

- An area is a part of the household: garden, house, pool... `icon` is one of `ICONS` in `app/js/records.js`. An unknown one is shown as
  "other".
- Every device starts with the same area, `garden`. Its `name` is empty until it is renamed: the app then shows "Garden" in its language.
- At least one area remains.
- Deleting an area also deletes its items and its tasks.

## Items

- An item is what is looked after: a plant, a tool, a piece of equipment. It is in one area, `areaId`, that can change. Deleting it also deletes its
  tasks.

## Tasks and what was done

- A task is about an area, or about an item if `itemId` is not `null`. The area is then the one of the item: `areaId` is only a
  reminder.
- `repeat` is `null` for a task to do once. `unit` is `day`, `week`, `month` or `year`.
- `season` is `null`, or `{ "from", "to", "since" }`: months from 1 to 12, and the day this season was chosen. `to` can be before `from`:
  the season then goes over the new year. A task never has both `repeat` and `season`.
- `due` is the date chosen by the person, or `null`. It only counts while the last entry of the task is `dueFrom`, `null` for none.
  See [how the date is found](technical.md#when-a-task-has-to-be-done).
- An entry is something that was done. Its `name` is the one the task had. `taskId` is `null` if it was done without a task. A task to do once is over when it has an entry.
- Entries remain when their task, item or area is deleted: these keep their name for that.
- `due` and `date` are days, without a time: they are the same in every time zone.

## Reading

| Situation | Behavior |
|---|---|
| Older format | Migrated step by step. The original is first copied; without room for that copy, nothing is saved |
| Newer format | Nothing is written. The app asks to be updated |
| Damaged data | Copied, then the app starts afresh. Without room for that copy, nothing is saved |
| Unknown field or section | Kept as is |

## Local storage

| `localStorage` key | Content |
|---|---|
| `garden-home` | The data |
| `garden-home-language` | Language chosen on this device |
| `garden-home-vN` | Copy of the data in format N, before migration |
| `garden-home-unreadable` | Copy of data the app could not read |
