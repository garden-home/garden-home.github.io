# Technical documentation

This page tells how the app is made and why. Tests, workflows and repository settings are in [maintenance.md](maintenance.md).

## Scope

- The upkeep of a household: the garden first, then the house, the pool, the garage or anything else.
- One app and one repository. An area such as the garden or the pool is a value chosen by the person, not a separate app.
- Android (Chrome), iPhone (Safari) and Linux (Firefox). macOS is not a target, and nothing is published on app stores.
- Free to use, without a server to maintain, usable offline.
- Security and privacy come first: the code is public, the data never is.
- Documentation lives in `docs/`, not in a wiki.

This first state is the base only: navigation, language, use offline, tests and publication. The features are planned in the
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
    views.js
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
  }
  class services["Services"] {
    <<layer>>
    storage.js
  }
  class base["Base"] {
    <<layer>>
    errors.js
    version.js
  }
  startup ..> screens
  startup ..> shared
  startup ..> tools
  startup ..> base
  screens ..> shared
  screens ..> tools
  screens ..> base
  shared ..> tools
  shared ..> services
  shared ..> base
  services ..> base
```

| Layer | Module | Responsibility |
|---|---|---|
| Startup | `main.js` | Language, navigation, redrawing, events |
| Screens | `views.js` | What each screen displays |
| Shared by the screens | `context.js` | The storage, the state of the interface, common texts |
| Interface tools | `dom.js`, `components.js`, `i18n.js` | Building elements, icons and list rows, displayed text in each language |
| Services | `storage.js` | Saving on the device |
| Base | `errors.js`, `version.js` | Expected errors, generated version number |

A "Logic" layer, between the base and the services, comes with the first feature: areas, items, tasks and their due dates.

Rules, checked by `tests/architecture.test.js`, which knows the layer of every module:

- The logic and the services know nothing about the page, the browser's storage or the language. Storage is passed to them, which is
  what makes them testable.
- The app does not use the network, apart from its own files.
- An expected error is an `AppError` with a code, such as `storageFull`. Only the interface turns it into a message, from the
  `error.storageFull` text.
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
- After a deployment, the servers of GitHub can answer with old and new files for some minutes. A version downloaded then could mix
  them. It is replaced at the next opening, as it differs from what is published.

## Interface

- "About" is a screen inside the settings: it has an entry of its own in the browser's history, so that the back gesture of the
  phone leaves it. Tabs never add an entry.
- Icons are drawn in `components.js`. System font and colors declared once for each theme at the top of `style.css`.

## Languages

To add a language, add it to `LANGUAGES` and `MESSAGES` in `app/js/i18n.js`. The tests check that every language has the same messages
with the same parameters. The data must never depend on the language.

## Design choices

| Choice | Reason | Drawback |
|---|---|---|
| A single repository and app for every area | The areas share the same items, tasks and journal: one version, one list of what to do | An area with needs of its own must stay in a module of its own |
| PWA rather than a native app | Free and lasting installation on iPhone and Android, without a store | Depends on the browser, storage can be cleared |
| Calendar export rather than notifications (planned) | A closed web app cannot send a reliable notification without a server | The file must be imported again when the tasks change |
| JavaScript checked by TypeScript, not compiled | Catches type errors while publishing the files as written | Types are written as comments |
| No framework and no dependency | Small, readable, nothing to compile, less exposed to compromised packages | More code to write by hand |
| One version of the app at a time, given as a whole | No mix of files from two versions, opens quickly on a weak connection | A new version can wait for the next opening |

The structure, the tools and the tests come from [Cave à vin](https://github.com/caveavin/caveavin.github.io), an app of the same author.
