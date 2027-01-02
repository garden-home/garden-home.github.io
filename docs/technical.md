# Technical documentation

This page tells how the app is made and why. How to use it is in the [user guide](user-guide.md). What the app saves is in [data-format.md](data-format.md), and how it is shared between devices in [synchronization.md](synchronization.md). Tests, workflows
and repository settings are in [maintenance.md](maintenance.md).

## Scope

- The upkeep of a household: the garden first, then the house, the pool, the garage or anything else.
- One app and one repository. An area such as the garden or the pool is a value chosen by the person, not a separate app.
- Android (Chrome), iPhone (Safari) and Linux (Firefox). macOS is not a target, and nothing is published on app stores.
- Free to use, without a server to maintain, usable offline.
- Security and privacy come first: the code is public, the data never is.
- Documentation lives in `docs/`, not in a wiki.

What is planned is in the
[issues](https://github.com/garden-home/garden-home.github.io/issues).

## Files

The app is a static site: HTML, CSS and JavaScript modules, with no framework, no dependency and nothing to compile. `app/` is deployed
as is. All its addresses are relative: it works at the root of a site as well as in a folder.

| Path | Role |
|---|---|
| `app/index.html`, `app/style.css` | Page structure, Content-Security-Policy and styles |
| `app/sw.js`, `app/files.json` | Service worker, and the files it keeps for use offline |
| `app/js/` | JavaScript modules, described below |
| `tests/`, `tests/e2e/` | Unit tests and end-to-end tests |
| `scripts/version.py` | Checks the version numbers, or changes them for a release |
| `scripts/mutate.py` | Measures which errors the unit tests detect |
| `types/app.d.ts` | Types of the data and services, used for checking only |
| `eslint.config.js`, `tsconfig.json`, `tsconfig.sw.json` | Configuration of the development tools. The service worker has other types than a page |

## Architecture

Modules are in layers. A module uses its own layer and those below it, never those above.

A dashed arrow is a dependency: at least one module of the first layer imports one of the second.

```mermaid
classDiagram
  direction TB
  class startup["Startup"] {
    <<layer>>
    main.js
  }
  class screens["Screens"] {
    <<layer>>
    agendaview.js
    areadialogs.js
    caredialogs.js
    filedialogs.js
    filterbar.js
    guideview.js
    itemdialogs.js
    itemlist.js
    journaldialogs.js
    modelstage.js
    peopledialogs.js
    photodialogs.js
    plandialogs.js
    planscreens.js
    problemdialogs.js
    slotdialogs.js
    syncdialogs.js
    taskdialogs.js
    templatedialog.js
    updatedialogs.js
    views.js
    weatherdialogs.js
  }
  class parts["Parts of the screens"] {
    <<layer>>
    sheets.js
    subject.js
    placelist.js
    edits.js
    plancanvas.js
    modelcanvas.js
  }
  class shared["Shared by the screens"] {
    <<layer>>
    context.js
  }
  class tools["Interface tools"] {
    <<layer>>
    dom.js
    i18n.js
    components.js
    download.js
  }
  class services["Services"] {
    <<layer>>
    storage.js
    store.js
    sync.js
    syncer.js
    pictures.js
    openmeteo.js
    weather.js
  }
  class logic["Logic"] {
    <<layer>>
    records.js
    climate.js
    planning.js
    agenda.js
    format.js
    model.js
    problems.js
    drawing.js
    solid.js
    roofs.js
    guides.js
    calendar.js
    planfile.js
    merge.js
    photos.js
    people.js
    filter.js
    slots.js
    places.js
    updates.js
  }
  class base["Base"] {
    <<layer>>
    errors.js
    version.js
    text.js
    days.js
    geometry.js
    durations.js
    templates.js
    guide.js
    dxf.js
    outlines.js
    snapping.js
  }
  startup ..> screens
  startup ..> parts
  startup ..> shared
  startup ..> tools
  startup ..> services
  startup ..> base
  screens ..> parts
  screens ..> shared
  screens ..> tools
  screens ..> logic
  screens ..> base
  parts ..> shared
  parts ..> tools
  parts ..> logic
  parts ..> base
  shared ..> tools
  shared ..> services
  shared ..> logic
  shared ..> base
  services ..> logic
  services ..> base
  logic ..> base
```

| Layer | Module | Responsibility |
|---|---|---|
| Startup | `main.js` | Language, navigation, redrawing, events |
| Screens | `views.js` | What each screen displays |
| | `agendaview.js` | The [agenda](#agenda): a month, and the day that is chosen |
| | `areadialogs.js`, `itemdialogs.js`, `taskdialogs.js`, `journaldialogs.js`, `problemdialogs.js`, `templatedialog.js`, `filedialogs.js`, `syncdialogs.js` | The dialogs about the areas; the items; the tasks; what was done; the problems; the usual tasks; the files; synchronization |
| | `caredialogs.js` | The entry of the maintenance guide of an item, and the tasks it proposes |
| | `weatherdialogs.js` | Giving or erasing the [place](#climate-and-weather), and what the weather asks for |
| | `peopledialogs.js` | The [people](#people): their list and the dialog about each of them |
| | `slotdialogs.js` | The dialogs of a [slot of work](#slot-of-work) |
| | `filterbar.js` | The [filter](#filter) at the top of a screen, and the dialog to choose it |
| | `itemlist.js` | The [items as a list](#list-of-the-items), beside the plan |
| | `guideview.js` | The entries of the [maintenance guide](#entries-of-the-guide): the list, the page of each one and its form |
| | `updatedialogs.js` | The list of the tasks to [bring up to date](#bringing-the-tasks-up-to-date) |
| | `photodialogs.js` | The [photos](#photos) on the page of an item, a problem or something done |
| | `planscreens.js`, `plandialogs.js` | Looking at the [plan](#plan) and drawing it; its dialogs |
| | `modelstage.js` | Turning and touching the [model](#model) of the plan |
| Parts of the screens | `sheets.js` | What every dialog is made of: title, buttons, form, question, message |
| | `subject.js` | The choice of what a task, a problem or something done is about |
| | `placelist.js` | The lines of a screen [by place](#to-do): a title, then a card for each item |
| | `plancanvas.js`, `edits.js` | Drawing a level of the [plan](#plan); undoing its changes |
| | `modelcanvas.js` | Drawing the [model](#model) of the plan |
| Shared by the screens | `context.js` | The store and synchronization, changing the data or saying why it is not possible, the state of the interface, common texts |
| Interface tools | `dom.js`, `components.js`, `i18n.js` | Building elements, icons and list rows, displayed text in each language |
| | `download.js` | Giving a file |
| Services | `storage.js`, `store.js` | The storage of the device; keeping the data in it |
| | `pictures.js` | The [pictures](#background-picture) under the plan and the [photos](#photos), kept on this device |
| | `sync.js`, `syncer.js` | [Synchronization](synchronization.md): the exchange with GitHub; when it happens |
| | `openmeteo.js`, `weather.js` | The [climate and the weather](#climate-and-weather): the exchange with Open-Meteo; the place kept, and when to ask |
| Logic | `records.js`, `model.js` | What the app holds and how to read it; the changes a person can make |
| | `filter.js` | What the [filter](#filter) keeps |
| | `places.js` | The tasks, the problems and what was done [by place](#to-do), then by item |
| | `updates.js` | The tasks that are not [as the guide proposes them now](#bringing-the-tasks-up-to-date) |
| | `slots.js` | What fits in a [slot of work](#slot-of-work) |
| | `people.js` | The [people](#people), who something is for and who did it |
| | `problems.js` | The changes made to the [problems](#problems) |
| | `photos.js` | What the [photos](#photos) are about, and their changes |
| | `drawing.js` | What is on the [plan](#plan), and its changes |
| | `solid.js` | The [model](#model) of the plan: its walls, what hides what, and where it is on the screen |
| | `roofs.js` | The slopes of a [roof](#roofs), and how high they are |
| | `planfile.js` | The rooms, doors and windows of an [imported plan](#importing-a-plan) |
| | `guides.js` | The entries of the [maintenance guide](#entries-of-the-guide) as the person has them |
| | `calendar.js` | The [calendar file](#calendar-file) |
| | `climate.js` | What the frosts and the weather of a [place](#climate-and-weather) change |
| | `planning.js` | When each task has to be done |
| | `agenda.js` | What there is on each day of a [month](#agenda) |
| | `format.js` | Format of the saved data, migrations |
| | `merge.js` | [Merging](data-format.md#merging) what two devices changed |
| Base | `errors.js`, `text.js`, `days.js`, `geometry.js`, `version.js` | Expected errors, comparing texts, days, points and outlines, generated version number |
| | `dxf.js`, `outlines.js` | Reading a [DXF file](#importing-a-plan); finding the rooms that lines enclose |
| | `snapping.js` | Where what is moved with a finger is put: in line, or at a right angle |
| | `templates.js`, `guide.js`, `durations.js` | The [usual tasks](templates.md#garden) of an area; the [maintenance guide](#maintenance-guide); how long all of them take |

Rules, checked by `tests/architecture.test.js`, which knows the layer of every module:

- The logic and the services know nothing about the page, the browser's storage or the language. Storage is passed to them, which is
  what makes them testable.
- Only `sync.js` and `openmeteo.js` use the network: `api.github.com` for the first, `api.open-meteo.com` and `archive-api.open-meteo.com` for the second. The rest of the app only loads its own files.
- An expected error is an `AppError` with a code, such as `storageFull`. Only the interface turns it into a message, from the
  `error.storageFull` text.
- Every change to the data goes through the store: it either succeeds and is saved, or changes nothing.
- Questions and errors are shown inside the app, never with `alert`, `confirm` or `prompt`.
- No circular import, no import made while the app runs, no text interpreted as HTML, and every module available offline.

## Use offline and updates

`sw.js` keeps the files listed in `files.json` as one version: they are downloaded together, kept together and given together.
A page never mixes the files of two versions, which could fail to start.

- Opening the app looks for a new version. If it arrives within 3 seconds, it is given at once and the older ones are erased.
  Otherwise the version kept is given, the download goes on, and the new version is given the next time.
- A version is only used once all its files are there. One that fails to arrive changes nothing.
  The next opening then downloads it again, even if the browser had not noticed the loss yet.
- The files kept are compared with those of the site: one that was changed or lost on the device is replaced too.
- If the device has no room left for a new version, the kept one is erased and the app comes from the network until there is room: an
  old version is not kept for ever, but the app does not open offline meanwhile.
- The worker takes over the page of the first visit. Firefox sometimes forgets a page opened at that very moment: the page then asks
  to be taken over.
- After a deployment, the servers of GitHub can answer with old and new files for some minutes. A version downloaded then could mix
  them. It is replaced at the next opening, as it differs from what is published.

## When a task has to be done

The date is never saved as such: `planning.js` finds it from the task and from the last time it was done. Undoing or correcting what
was done, now or from another device later, therefore always gives the right date.

- A repeated task is counted from the day it was really done, not from the day it was planned.
- A date chosen by the person, in the form or by putting the task off, counts until the task is done once more.
- Without any date, a task is to do now.

| Group | When |
|---|---|
| Late | The date is past |
| To do now | The date is today, or there is none |
| Coming | The date is within one month |
| Later | The date is further. Folded, so that every task can still be found |

A seasonal task has two months of the year instead of a date. It is to do now during its season, coming during the month before, then late
until the next season starts. Once done, it comes back the next year:

- Doing it during the month before a season counts for that season.
- A season that was already over on the day it was chosen is not late: the task waits for the next one.
- When it is planned on a day, this date replaces the season. Another season forgets it. If it goes by without the task being done, the season counts again: the task is to do until its end, even if it has not started yet, then late. A date that is out of any season
  is a firm one: the task is late the day after.

- A task that is skipped has an entry too, with `skipped`: it counts like the last time it was done. For a season, the entry tells the one that was given up, in `season`: giving up what is late in January
  does not skip February, and what was already done for a part of a group keeps its own season.
  When the season of the task changes, `season` becomes the one of the same time of the year.

A repeated task can be limited to some months, such as every week from May to September. It is not a season, in which a task is done once, late until the next one. Both use the same months and `seasonOf`, and a task has only one of
them. Every year or every few years, only the season is proposed.

- The guide proposes such months, and an entry that is changed or added can have its own ones.
- A next date that falls out of these months is the first day of the next period. Without any date, the task is to do now during them.
- What was not done by the end of a period is not late after it: it waits for the first day of the next one.
- A date that the person chooses out of these months is a firm one, as for a season. A date chosen before the months were is dropped if it is out of them.
- For a group, what was left of the period before is forgotten, as for a season.

## To do

The tasks are by urgency, then by place in each group, so that what is in the same place is done at once. There is nothing to choose.

- The problems are at the top, by place too, with the time since they were noticed.
- `places.js` puts them together: the areas in their order, those that were deleted last, as the journal keeps what was done there, then a room, or else a group, even for a single task. Under each title, `byItem` gives a card to what is about the place itself, then one to each item, even for a single line: its name is at the top, and the lines do not repeat it. For the problems and what is late, the place that has the most pressing one comes first.
- The area is left out of the titles when there is only one, or when the filter keeps a single one. A line does not say again what its title does.
- The line of a task tells how long it takes, and its trade or its part of the plan if any. At its end, a mark tells how soon it is, and a label under it who it is for, the person of this device too, in a color of its own that no priority has. The mark is how late, tomorrow, the day of the week up to six days away, then the date. `formatSoon` in `context.js` writes it, in every list of tasks, with the whole date for a screen reader. The page of a task has the whole date.
- The problems have a square to tick, and a mark for a priority that is not the usual one.
- At the top, the day at a glance: how many problems, late tasks and tasks to do now, and about how long these tasks take. What has no known duration is not counted.
- Planning a [slot of work](#slot-of-work) is a button of its own, under these figures: among the filters, it would look like one.
- What is coming and what is later are folded.

The same ends of lines are in the other lists, all made by `lineEnd` in `components.js`. On the page of an item, what was done has its day as a mark, and who did it as a label. In a slot of work, the duration comes first, as it is what matters there.

The journal, in each day, and the agenda, under each title, are by place too: `placed` in `placelist.js` makes the titles and the cards of the three screens. In a slot of work and in the list of the tasks to update, no title tells the area of a line: a label in front of its details does. `whereOf` in `context.js` leaves it out when the home has a single area. A filter does not: a slot of work can be for all of them meanwhile.

The icon of an item is always with its name: at the top of its card on the screens that are by place, and on the line in a slot of work and in the list of the tasks to update. In the journal, the start of a line tells what it is: done, skipped, or a problem that was solved.

The journal is by month, then by day: the lines do not repeat the date. The choice between the journal and the agenda has the look of the one between the list and the plan, and not that of a filter.

## Agenda

The agenda is another view of the journal, for a month. `agenda.js` finds what is on each day, and nothing about it is saved.

- What is late, or has no date, is on today. It is on no other day: the day it was planned is not the one it will be done.
- The next times of a repeated task are counted from its next date, or from today if it is late. Out of its months, a task that is limited to some of them starts again with the next ones. They are shown as expected, as they depend on the day it is really done, and cannot be marked as done.
- A task in a season is not on a day, which would mark two whole months. It is listed under the days, in each month of its season. Planned on a day, it is on this day.
- Past days have the entries and the problems that were solved. A problem is also on the day it was noticed, even once it is solved. As long as it is open, it is on today too, like what is late.
- A swipe on the month changes it, like the arrows at the top. `touch-action` leaves the browser what goes up or down: the page still scrolls from there. Once the page is zoomed in, a finger moves it to the side too, and the arrows change the month.
- Only one day can be reached with Tab. The arrows go from one to the next, and to the next month.

## Maintenance guide

`guide.js` holds the entries, their icon and their tasks, and `i18n.js` their names and the words they are found by. The [list and its sources](templates.md#maintenance-guide) are in a page of their own, compared with the code by a test.

- The entry is found from the name of a new item: whole words, in the language of the app, with or without a plural, the longest words first, so that "Cypress hedge" is not only a hedge. It follows the name until the person chooses another one. An entry that is `general` in `guide.js`, such as the well or the car, gives way to any other one: the hedge by the well is a hedge. A word that starts with `!` rules its entry out: a cat flap is not a cat.
- The tasks are saved like any others, with the text of the language used that day: a later change of the guide has no effect on them.
- What the item already has is not proposed again. What its area already has is shown, but not ticked.
- `SECTIONS` tells where each entry is in the list. The list opens inside the form, as there is a single dialog: what was typed stays. Its search also looks in the other names and in the sections.
- An entry that only a newer version knows is kept.

### Entries of the guide

`guides.js` puts together the entries of `guide.js` and what the person changed or added, in [`guides`](data-format.md#entries-of-the-guide). Everything that shows or proposes an entry goes through `cardsOf`.

- Only what differs is saved: a task that was not touched still follows the app, with its later corrections, the climate and the language. Saving an entry as it was does not make it a changed one, and changing it back by hand makes it an original again.
- The name and the other names of an entry of the app do not change: they are what finds it, in every language. An entry of the person has its own ones. For the same words, it is found before those of the app.
- The months chosen by the person are not moved by the climate.
- Once an entry is saved, or is back to the original, the person chooses which of its items follow (`stepsToFollow` and `followEntry` in `model.js`). A task of an item is found by the name it had in the entry, in any language. What is new goes to a group that has the same entry, and not to each of its items too. Only what changed in the entry changes in the task: a period that the person chose stays if the entry did not touch it, and a task that was left out is not added.
- Nothing is saved to tell which items follow an entry: their tasks are compared with it.
- Going back to the original deletes the record. So does deleting an entry of the person: the items that had it stay, with their tasks.

### Bringing the tasks up to date

A new version can change the dates that the guide proposes. The tasks that exist do not follow by themselves: `updates.js` finds those that are not as their entry tells, in the whole home, and the person chooses.

- Nothing is saved for that: a task is found by its name, in any language, and compared with its entry, at the place of the home. `FORMER` in `guide.js` has the dates of the older versions, and `RENAMED` the tasks that had another name.
- A task that still has former dates was not changed by the person: it is ticked. Any other one can be a choice, and is listed apart, unticked. So is one whose entry was changed by the person, as they then chose which items follow.
- The usual tasks of an area are compared with `templates.js` in the same way.
- Only the dates change, and the name of a task that was renamed. A task that an item does not have is not added: it was left out by the person.
- The list is made again when it is saved, as another device can have changed the tasks. Undoing leaves those that were changed since.

## Rooms

A room, such as the garage or the pool room, is an item that contains others. It is not a kind of record of its own, so that it has everything an item has: tasks, problems, photos, a place on the
plan. A version that does not know the rooms shows them as ordinary items, and loses nothing.

- A room is in an area, and never in another room.
- What it contains follows it to another area, even what another device changed meanwhile, and stays in the area when it is deleted or no longer a room.
- `ROOMS` in `guide.js` has the usual ones. The name of a new item tells one only when it is the whole name: the door of the garage is not a room.
- It can be a room drawn on the plan. It is then always in it: at the place chosen there with a finger, which moves and turns with the drawing, or else in its middle. A place out of it is refused. Only a drawn room can be chosen, not a zone, and only one that is not
  another item yet. Two devices can still each choose the same one: both items are then shown in it.
- Taking it off the plan ends the link. Deleting the drawing does not: undoing brings both back.

## Groups

A group, such as the roses, is an item that gathers others, for the same reasons as a [room](#rooms). An item can be in a room and in a group, both of its area. A room is in no group.

- An item becomes a group, and is no longer one, like a room: what it contained is then let go. The whole name of a usual group tells one.
- `GROUPS` in `guide.js` has the usual ones, such as the automatic watering, with the entries of their [parts](templates.md#usual-groups). They are only names and entries: once added, nothing makes them different. A group is known by its entry, or else by its name.
- The task of a group is one task. Doing it for some items adds an entry that tells which ones, in `doneIds`, and that the task is not over, in `partOf` instead of `taskId`. The date of the task
  therefore does not change, and `leftOf` finds the items that are left. The entry for the last ones has a `taskId`, as usual: a repeated task is counted from that day.
- Each time the task is to do is a round, whose number is in its entries. It is over once every item it was for is done, even by two devices. An entry that arrives late, or whose date is corrected or is before today, stays
  in its round. Deleting an entry opens its round again for its items, unless the next one has started. An item added to the group waits for the next round of a task that is over.
- For a task in a season, what was left of the season before is forgotten: the next one is for all of them.
- A task of the guide about the whole of a usual group, such as draining the automatic watering, is done at once for all its items, and takes the same time whatever their number. `isWhole` in `context.js` knows it by its name, in any language: once renamed, it is like the others.
- On the plan, a group has nothing left to place once one of its items is there: see `isToPlace` in `drawing.js`. The other items are still proposed. Without any of them there, the group can have a place of its own.
- Joining identical tasks, with the same name and the same repetition, makes one task of the group and deletes the others, whose entries stay. It takes the earliest of their dates. In a season, it
  waits for the next one only if it was done for all of them.
- On the plan, the task of a group shows on each item it is left for. The weather names the group rather than each of its items.

## Filter

The list of the items, what is to do and the journal share one filter, until the app is closed. The plan keeps its own: the search, the levels and what is to do.

- The fields are the area, the room, the group, the entry of the guide, the person and what is needed: late, to do now, to repair or to watch. Every field that is filled has to match, and any of the needs will do.
- Only what the home has is proposed. What was deleted since is taken out of the filter.
- An item needs what its tasks, its open problems and its group need. A task or a problem is in the room, the group and the entry of its item.
- The journal and the agenda leave the needs out: they are only about what is still to do. The person is there the one who did it, and the one it is for in the days to come.
- A task is still planned from all that was done: the filter only takes lines off, at the end.
- With a filter other than the area, a room or a group that is closed does not hide what matches.

## People

The household and those from outside, such as a craftsman, are in the [data](data-format.md#people), shared like the rest. Who uses a device is only on this device.

- Without anyone, no screen asks or shows anything about it.
- What is added on a device, from a form, the guide or the usual tasks, is for the person of this device, unless another one is chosen.
- What is ticked was done by the person of the device, whoever it was for. Someone from outside has no device: what is for them was done by them. Both the day and the person are shown before a task is marked as done, or a problem as solved, and can be changed there, or later in the journal. What is skipped was done by nobody.
- The tasks joined for a group keep their person if it is the same one for all of them.
- Only a name and a trade are asked. A deleted person keeps their name in the data, for the journal.

## Slot of work

`slots.js` fills a day, a duration and an area with the tasks as `planning.js` tells they will be on that day: what is late, then what is to do, then what is repeated once three quarters of its interval have gone by. Each one
is taken if there is still time for it, so a short task can go in after a long one that does not fit. Others are listed under their own title, unticked: those without a duration, those it is a little early for,
such as a season that has not started, and those that already have another day from today on, which can be the one of another slot. What is for another person, or for a craftsman, is left out.

The slot itself is not saved: the tasks that are kept get its day as their date, as if each one was put off or planned by hand. They are then in the agenda of every device, and versions that do not know the slots read
them. The order is not kept, nor the duration of the slot.

## Climate and weather

Off until the person gives the place of the home, in the settings: the position of the device, read once, or two numbers that are typed. It works without: the guide then proposes its usual dates.

- The home does not move: the place stays the same wherever the device is, until the person changes it. The device is only asked where it is when they touch the button.
- The position is rounded to a tenth of a degree, about 10 km, before anything else. It is kept on the device only, with what was received: neither synchronized, nor in the backup.
- It is only sent to [Open-Meteo](https://open-meteo.com/), which also sees the Internet address of the device and that of the site, like any service. No key and no account. Its free use is for a
  non-commercial app, with less than 10,000 requests a day for each address, and it must be named where its data is shown.
- Erasing it in the app erases everything at once. Withdrawing the permission in the browser does not: the app no longer needs it.
- The daily lows of the last five whole years give the latest frost before the summer and the earliest one after it. They move the tasks that depend on frost, see `MARGIN` in `climate.js`.
  Months are whole: what has to wait for the last frost never starts before it. The other tasks keep their months. The months of a repeated task never follow the frosts. South of the equator, everything moves by six months. The dates are fixed when the tasks are added: nothing changes afterwards.
- A task that protects from frost is not ticked where none was recorded.
- The forecast is asked for when the app opens or comes back, at most every 3 hours. A failure is silent and tried again after 10 minutes.
- An entry that was added can be tender or thirsty too, when the person says so. Its dates are never moved: only the app knows which of its tasks depend on frost.
- The tasks show a frost forecast within 7 days if an item is tender, and a dry spell if an item is thirsty: less than 5 mm over the last 7 days and the next 3, with 20 °C or more. These
  thresholds, the margins and the list of items are choices of ours. Low places can freeze when the forecast says 2 °C.
- In the mountains, the rounded position can be much higher or lower than the home, and the frosts wrong: rounding Chamonix gives a point at 2,492 m. The dates can still be changed.

## Calendar file

`calendar.js` writes the next day of each task, and only that one: the following ones depend on when it is done.

- What is late or in its season is put on the day of the export. A task to do now without any date is left out.
- An event lasts the whole day, with a reminder at 9 in the morning, and does not make the person look busy.
- Its identifier is the one of the task, and its number grows with each export: a calendar that supports it replaces the event.
  Others may add a second one, and an event whose task is done or deleted stays in the calendar. **To check on real phones.**

## Plan

`drawing.js` holds the plan and its changes, `geometry.js` the calculations. The [data format](data-format.md#plan) tells what is saved.

- `planscreens.js` has two screens: one to look at the plan, one to draw it, opened inside the first. They share a canvas in SVG, drawn again
  as a whole by `plancanvas.js` at each change.
- While a finger moves, the change is made on a copy of the data, which is what the canvas shows. It is only saved when the finger is lifted.
- A corner is put in line with those that are close, otherwise to the nearest 10 cm. An exact size is typed in the form of the room.
  A corner put on the next one is removed: a wall always has a length, and so does a door.
- The doors and windows on a wall follow it when it moves, or when a corner is added to it or removed. They stay within its corners, and become narrower
  if the wall is too short. One that is also on the wall of another room stays there.
- Once something is added, the tool is *Select* again and what was added is selected. Touching a door or a window selects it, even with the tool that adds them. The handle that pushes a wall is in the middle of its longest part without any.
- A garage door that is lifted is drawn with a dashed line: the place its panel takes under the ceiling once it is open, which must stay free. The one with a wicket door shows this door too, on the plan and in the model, on the left or the right of who looks at it from outside: `garageDoorOf` finds on which side the room is.
- `STYLES` has the precise kinds, such as a front door, with their usual width. A door can become a window and the other way round, as a plan from a file does not tell them well. A gate stays a gate, and a fence a fence.
- A gate goes on the side of any shape, a zone too, on a fence, or anywhere else. It is on a side that is as long as it and along it: it then follows this side, unless another shape has it too. It stays when the zone is deleted. What is on a gate is shown 1 m from it. In the model, it stands alone.
- A fence, a low wall, a wall, a railing or a hedge is an opening of the kind `fence`: like a gate, it is a line with a middle, a direction and a length. Touching the side of a zone puts one all along it, and it then stays as long as this side.
  Dragging draws one between two points, and its ends can be dragged. Its gates are found from where they are, and not saved: they go with it when it is moved. In the model, it has a hole where they are.
- A fence can turn. It is changed with the same gestures as the walls of a room: the middle of a side pushes it (`pushedSpan`), a corner is added with a button and put at a right angle (`squared`), and a length is touched to be typed. What comes after a side follows its new length, unless the fence goes all around: it is then like an outline (`asRing`). `lineOf` gives its corners, and `traced` is the other way round. `runsOf` cuts it at its gates, and `banded` gives its thickness, with sides that meet in the corners. One along the sides of a zone follows its corners and its moves (`surrounds`).
- A gutter is drawn like a fence, and is saved as one for the versions that do not know it: `familyOf` tells them apart. It goes along the walls of the rooms, or of the house when it is seen from outside. A gate neither goes in it nor cuts it.
  A downpipe is at a single place: on a gutter near it, or anywhere else. Like a gate, it is found from where it is, and goes with its gutter. In the model, it goes down to the ground from any level.
- Fences of the same kind and size that touch by an end can be joined (`joinFences`): what was about each of them is then about the one that is left, and undoing gives it back.
- `passage` is a door that nothing closes. A covered terrace is drawn as a room, with one in its wall: a zone has no walls of its own.
- A room or a zone is turned around the mean of its corners, which stays in place: turning it back gives what it was, to the millimeter. With a finger, it goes
  by steps of 5 degrees. The angle is not saved: `direction` finds it from the edges, so that the size in the form is the one along the sides.
- A side can be given an exact length and an angle with the side before it. A new length also moves the side after the next one if it is parallel, so that right
  angles stay right. A new angle only moves the end of the side.
- While a finger moves something, `snapping.js` finds where to put it, within 9 pixels. A shape is put in line with any corner of the others, or along those turned the same way.
  A corner is put where its angles are right, even on a turned shape. A side is pushed in parallel, and its ends slide along the sides beside it. What is measured is
  written above the finger.
- Shapes can be linked, such as a pool and its terrace: they then move and turn together. Only their place is shared: each one keeps its name, its kind, its corners and its
  deletion. A door between two of them follows, one on the wall of another room stays.
- `edits.js` undoes and redoes the changes made since the app was opened. Undoing is a new change, more recent than the one it undoes, so that a
  synchronization keeps it. What changed elsewhere, such as an imported backup or on another device, cannot be undone there.
  Items and problems only count by their place on the plan: undoing takes off a problem reported there, but does not delete it.
- An item is only a dot when the plan is seen from afar. Those that are too close to be shown apart are a single number, with the most urgent of their states: touching it lists them. The one that is selected
  stays apart, and what it would cover is drawn beside it: only the drawing moves, not the place that is saved. What is late, to do, has a problem or is selected always has its icon. Names are written
  under their icon, or else over it or beside it, and left out when they would cover something: zooming in, or touching the item, shows them.
- Everything on the canvas can be reached with the keyboard: Tab to go from one thing to the next, Enter to open or select it, the arrows to
  move it by 10 cm, Delete to remove it. What is on the plan is also in the list of the items: the plan is never the only way to a task.

### Levels over each other

Every level has the same coordinates: what is at the same place on two levels is one over the other in the [model](#model).

- While a level of the house is changed, `besideOf` gives the closest one below that has rooms, or else above. Its rooms are dotted, and what is drawn is put in line with them.
- `moveLevel` moves or turns all that is on a level at once: shapes, doors, windows, items and problems. *Put over* brings the top left corner of the rooms onto the one of the other level, then each time the next corner: a smaller level can be over any part of the other one.
- The picture under a level goes with it. As it is only on this device, undoing does not bring it back.

### Adding an item where the plan is touched

- The spot is given to the form of the item, which places it in the same change as it is saved: undoing takes it off the plan, but does not delete it.
- It goes in the room that the shape is, if it was declared. Otherwise, the shape can become this item: *Garage* typed in a room of the plan is this room.
- While the plan is changed, the form has no spot: once the item is saved, the next touch gives it.

### List of the items

The tab of the plan shows either the plan or the items as a list, in `itemlist.js`. They are two screens, `plan` and `items`, that share the search and the choice at the top.

- The tab opens the last one that was shown. Without any level, `plan` gives way to `items`, which has the button that starts the plan.
- The items are always by area, then by room, then by group: in an area, the rooms come first, then the groups, then the rest.
- A room is open and a group is closed at first. A search looks in both, and shows what it finds even when it is closed.
- An item tells its room and its group, so that a line makes sense on its own, except those that are just above it. At its end, marks tell how many late tasks and problems it has, and for a room or a group that is closed, those of all it contains. The task of a group is on the line of the group. What was opened or closed stays so until the app is closed.

### Search

A search at the top of the plan leaves only the items found on it, in 2D and in 3D. The words are looked for as in the list of the items: in the name, the notes, and the name of the room or the group.

- The problems and the walls are left out meanwhile. The levels tell how many results they have, and not what is to do. The choice of what is late or to do is hidden, to leave room.
- While typing, all but the search itself is drawn again: replacing the field would close the keyboard of a phone.
- Asking to see something else on the plan empties the search, and so does adding something where the plan is touched: it would not be seen otherwise.
- A level that was neither moved nor zoomed is shown as a whole again when the size of the screen changes, such as once the keyboard is gone.

### Model

The plan can also be seen in 3D, as a model that is turned with a finger, moved and zoomed with two. It is only looked at: the plan is drawn from above.

- `solid.js` finds where each point is on the screen, without any page. There is no perspective: a wall is always a flat shape, drawn in SVG like the plan. Neither a library nor WebGL is needed.
- The heights are the usual ones, in `solid.js`: 2.5 m for a wall, 2.1 m for a door, from 0.9 to 2.1 m for a window, 1.6 m for a gate. Nothing about them is saved. Only what encloses a garden, a gutter and a downpipe can have their own: `bulkOf` gives the height and the depth, which are saved when they are not the usual ones of `STYLES`.
- A hedge, a low wall and a wall are drawn as volumes by `boxOf`, with the sides turned towards the person and the top. A fence and a railing are thin, with the lines of `barsOf`. All of them are ordered with the walls by their middle line.
- A zone can be raised, or dug. `reliefOf` finds where each shape starts and ends: a zone starts from the top of the smallest one that its middle is in, and a room, a fence, a gate or a pin stands on what is there. What is over a pool is at its edge, and not at its bottom.
  What is raised is drawn after the floors of the rooms, with what it holds (`layered`), but before all the walls. A hole only shows what is seen through its edge. A raised zone that goes under the house covers its floor.
- What is far is drawn first. Two walls are compared where one is in front of the other, as the middle of a long one tells nothing. Rooms that are drawn one over the other can be in the wrong order.
  What is at the same height is compared together, such as the house and a shed in the garden.
- A wall that hides its room is seen through, and touched through. So is the one that another room has at the same place. The pins are over everything.
- *The whole house* puts the levels on top of each other. A level then hides a part of those under it, and the garden hides the cellar: each level is still seen alone.
- It turns around the middle of what is shown, at half its height. What does not depend on the side it is seen from is found once, and not each time the finger moves.
- The model is turned as it was left, and seen as a whole again once the plan has another size.
- With the keyboard, the arrows turn the model, and move it with Shift. A wall is reached from its room, as on the plan.

### Roofs

- A roof is a shape of the kind `roof`, drawn on the level it covers. `shapesOn` gives the rooms and the zones without it, as nothing is in a roof: `roofsOn` gives the roofs, and `drawnOn` both.
- It is put over all the rooms of the level, 30 cm beyond their walls (`roofAt`). Once there is one, touching a room only covers this room. Under a smaller level, it only covers the band beside this level, which can be a part of a room, with one slope that goes away from it (`besideLevel`). It is the rectangle around each level that counts. Its corners and its sides are then pulled like those of a room.
- On the plan, only its edge can be touched: the rooms under it still can.
- `roofs.js` finds its slopes from its outline, its form, its slope and its side. The height of a point only depends on how far it is from the sides the water goes to, those of the rectangle around the outline. An outline with a corner that goes in is therefore covered as if it were cut out of a rectangular roof, without valleys: several roofs do better.
- The model of the whole house shows the roofs over the walls, and a button takes them off. The model of a single level has none, as its rooms could not be seen. A roof is drawn after the levels that it is in front of.
- One with a single slope that starts at the low edge of another one goes on from it, such as over a terrace (`goesOnFrom`): in the model, `placedRoofs` puts both edges at the same height, and the walls under it stop where it is. Nothing is saved about it. The outside and the ground are the same floor there.
- A new single slope goes away from that roof, or else from the rooms it is against (`awayFrom`). Two slopes have their ridge along the one that is at their end (`ridgeFrom`), or else along the length. This is only what the form starts with: the person chooses. The slope that is proposed is the one of the house, or a gentler one that keeps its edge 1.3 m high, as every wall has the same height.
- A gutter can be put along its edge, and follows it.

### Background picture

A picture can be put under each level, to draw over it: a screenshot of a map, an aerial photo, a scanned plan. It is only seen while drawing.

- It stays on the device, in IndexedDB: `localStorage` is too small for it. It is neither in the backup nor synchronized, so the data format does not change and the
  shared file stays under its limit.
- It is reduced to 2048 pixels and written again as a JPEG, which also removes the place and date a camera writes in it.
- The picture of a deleted level is erased the next time the app is opened: until then, undoing brings both back.
- It is drawn on a `canvas` under the plan. An `img` element would need a looser Content-Security-Policy.
- While it is adjusted, one finger moves it, and two turn it and change its size. The view is then zoomed with the buttons. A turn of less than 3 degrees or a change of
  size of less than 4% is ignored, so that moving it with two fingers does not undo its measure.
- Its exact size comes from two points touched on it and the distance between them, such as the scale of a map. The app never asks a map service for anything.

### Importing a plan

A DXF file is read on the device. Its rooms, doors and windows are shown as a block, which is moved, turned and given its real width. Nothing is
saved until it is added: it is then like what is drawn by hand, and can be undone as a whole. The data format does not change.

- `dxf.js` reads the lines, arcs, polylines, texts and blocks of a file in text. A binary file is refused, and so is one that is damaged or too large.
  What is hidden is left out. Other things, such as hatches, ellipses and splines, are ignored.
- `outlines.js` looks for what the lines enclose, as many files only have lines and not rooms. The inside of a wall, the outline of the whole house
  and what stands in a room are left out. Lines that enclose nothing are lost: the plan only has closed shapes.
- `planfile.js` uses the names of the layers and blocks, in English or French, to find the doors and windows and leave the furniture out. A wall
  cut by a door or a window is closed again. Without such names, whatever is closed is still found, but doors and windows are not. Gates and fences are not looked for.
- When the file does not tell its unit, a likely one is chosen, and the person is asked to check the width.
- All the levels of a file come together, on the level that is shown.
- Until it is added, one finger moves it, and two turn it and change its size, with the same limits as the [picture](#background-picture). Its size is told meanwhile.
- The files of magicplan are not documented. One of them, of December 2026, had its walls as closed outlines cut at each opening, on the layer `walls`,
  a block for each door and window, a text for each word of a name, and furniture with far more lines than the rest. It was read right. The
  blocks of the furniture are therefore skipped before anything is counted, and the words of a name put together.

## Problems

A problem tells that something is wrong, a task what to do about it. They are not tied: doing the task does not prove that the problem is over.

- The open ones are at the top of the first screen, above the tasks, by priority. What to do about a problem, to repair or to watch, is a separate choice. They have no tab of their own, so that they are seen without
  looking for them.
- The solved ones are in the journal, on the day they were solved, and on the page of their item.
- On the plan, an item shows its problems. One about an area, or about an item that is not on the plan, can have a pin of its own.

### Walls, doors, windows and gates

A problem or a task can be about a part of the plan: a door, a window, a gate, a fence, a gutter, a downpipe, a roof or a wall of a room. It also has an area or an item, as any other, so that it is never out of reach.

- `partOf` in `drawing.js` finds the part, where it is and its rooms. Nothing else is saved: the part follows its drawing. A wall is a side of a room and a place along it, from 0 to 1, so that it is right
  when the room is moved on another device.
- `keepWalls` keeps the wall when corners are added or removed: the closest one. Undoing takes the one there was before, from `partsOn`, unless the record was taken off the wall meanwhile. If two devices do both at the same time, it can be another wall of the same room.
- When the drawing is deleted, the problem, the task or the item stays, the first two with their type.
- A part with a problem or something to do now has a pin on the plan, which opens the part. Its item does not tell it a second time. A wall is touched within 12 pixels, and a door, a window or a gate within 16,
  less in a small room: its middle always opens the room. The walls are also in
  a list, for the keyboard and the small screens.
- The type, `kind`, is one of `TRADES` in `records.js`. A part only proposes those of `PART_TRADES`. What is done keeps the type and the part of its task.

An item can also be on a part, such as a socket, a radiator, a shutter or solar panels, with `mount`. It stays an item like the others: the part itself is not one.

- It is shown 30 cm from its part, or 1 m from a gate or a fence, on the side of its room, so that the part can still be touched. What is on a roof is shown in its middle. It has no place of its own: `spotOf` finds it from the part, and it follows the drawing.
- Moved by hand, it goes along the walls of its room. From more than 70 cm, or with an arrow key that takes it away from them, it leaves them and has a place of its own. It is only put on a part on purpose, from the part.
- An item that exists is put in the room that is drawn there, if this one is declared, in the same area, and if the item is neither in a room nor in a group. Undoing takes it out of it. A new one is in the room that its form tells.
- *Look after it* proposes to add the part itself, such as a door, a gate or a roof, as an item on it, when the guide has an entry for its name and none of its items has it. Not for a window: its entry is about all those of the home.
- `FITTINGS` in `guide.js` has the usual ones of each kind of part, which are only names and icons.
- What its items need is told on the page of the part too. The part has no pin for it: its items have theirs.

## Photos

An item, a problem or something done can have up to 10 photos. The data only tells what each of them is about: the pictures are kept in IndexedDB, and shared as
[files of their own](synchronization.md#photos).

- A photo is reduced to 1600 pixels and written again as a JPEG of about 300 KB or less, which also removes the place and date a camera writes in it. It is made lighter first, then smaller.
- The picture is kept before the data changes: a photo of the data always has its picture on the device that added it.
- A photo of another device is only received when it is opened, then kept. Until then, its place shows an icon.
- They are drawn on a `canvas`: an `img` element would need a looser Content-Security-Policy.
- What is deleted is erased from the device at once, or the next time the app is opened. Deleting an item, a problem or an entry deletes its photos.
- They are not in the backup, which would become much larger. The app says it below the photos.

## Backup

A backup is the saved data as it is, including the marks of what was deleted: see the [data format](data-format.md). An imported file is
checked and converted like the saved data, before anything is asked. It then replaces everything. With synchronization, what was replaced
would come back from the shared file: the backup is merged instead.

## Interface

- "Areas", "People" and "About" are screens inside the settings, and drawing is inside the plan: they have an entry of their own in the browser's history, so that the back gesture of the
  phone leaves them. Tabs never add an entry.
- On the page of an item, what can be added is under the title, as the lists can be long, and the buttons that change or close it stay at the bottom of the screen, like those of a form. Only the three latest things done are shown at first.
- Forms, choices and questions open in the single `<dialog>` of the page, a sheet at the bottom of a phone and a window on a wide
  screen. A tap outside closes it, except a form: what has been typed would be lost.
- Icons are drawn in `components.js`. System font and colors declared once for each theme at the top of `style.css`.

## Languages

To add a language, add it to `LANGUAGES` and `MESSAGES` in `app/js/i18n.js`. The tests check that every language has the same messages
with the same parameters. The data must never depend on the language.

## Design choices

| Choice | Reason | Drawback |
|---|---|---|
| A single repository and app for every area | The areas share the same items, tasks and journal: one version, one list of what to do | An area with needs of its own must stay in a module of its own |
| PWA rather than a native app | Free and lasting installation on iPhone and Android, without a store | Depends on the browser, storage can be cleared: see the backup |
| Tasks proposed by the app rather than by a service | Works offline, and each piece of advice can be checked | A new entry needs a new version |
| Weather from Open-Meteo, only by choice | No key, no account and no server of ours. Without it, the app works as before | A second service to trust, with a rounded position |
| A model of the plan drawn in SVG | No library to update, works offline and with the present Content-Security-Policy, and what is touched is the same as on the plan | No perspective, no light, and a wall has no thickness |
| Calendar export rather than notifications | A closed web app cannot send a reliable notification without a server | The file must be imported again when the tasks change |
| JavaScript checked by TypeScript, not compiled | Catches type errors while publishing the files as written | Types are written as comments |
| Synchronization through a private GitHub repository | No server to maintain, free, keeps every former state, and the data belongs to the person | A GitHub account and a token are needed, and GitHub can read the data |
| No framework and no dependency | Small, readable, nothing to compile, less exposed to compromised packages | More code to write by hand |
| One version of the app at a time, given as a whole | No mix of files from two versions, opens quickly on a weak connection | A new version can wait for the next opening |

The structure, the tools and the tests come from [Cave à vin](https://github.com/caveavin/caveavin.github.io), an app of the same author.
