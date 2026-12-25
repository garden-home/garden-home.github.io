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
- Deleting an area also deletes its items.

## Items

- An item is what is looked after: a plant, a tool, a piece of equipment. It is in one area, `areaId`, that can change.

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
