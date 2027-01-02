# Garden & Home

**A home asks for a hundred small things a year. This app remembers them for you.**

Prune the roses at the right time. Have the boiler serviced before the winter. Keep an eye on that crack in the wall. See what needs you today, on your phone, and forget the rest.

### [Open the app](https://garden-home.github.io/) · [User guide](docs/user-guide.md)

![Three screens of the app: what to do today with a frost warning, a home in 3D with its roof and its garden, and the tasks proposed for a dahlia](docs/images/app.png)

- **Free, without an account or advertising.** It is a web app: open it, add it to the home screen, and it works offline.
- **Yours.** What you write stays on your phone, and in a private repository of your own if you want to share it with the family.
- **Easy to start.** Type "Rose" or "Boiler": the app proposes what to do, and when.
- **In French and in English.**

## What it does

- **Tasks**, once, every so often, or every year in a season, sorted by late, to do now, coming and later, then by place, with a **filter** to find what matters.
- **Agenda** of the month, with what is to do and what was done.
- **Maintenance guide** of more than 100 entries: appliances, trees, plants, the pool, the watering, the car and the pets. Every piece of advice links to the [page it comes from](docs/templates.md#maintenance-guide), and you can change the entries or add yours. When the guide changes, your tasks can follow in one go.
- **Climate and weather**, if you give the place of your home: dates adapted to your frosts, and a warning before a frost or during a dry spell.
- **Plan** of the home, drawn with a finger or imported from a DXF file, that shows where something needs you, in 2D or in 3D, or lists your items.
- **Problems**, such as a leak or a crack, to repair or to watch until they are solved.
- **Journal** of what was done, and **photos** to remember what it looked like.
- **Areas**: the garden to start with, then the house, the pool, the car… with their **rooms**, such as the garage, and **groups**, such as all the roses or the automatic watering.
- **People**: who a task is for and who did it, craftsmen included.
- **Sharing** between several phones, **calendar file** for the reminders, and **backup** in a file.

Without synchronization, your data is only on your phone: export a backup from time to time. What is planned is in the
[issues](https://github.com/garden-home/garden-home.github.io/issues), and ideas are welcome there.

## Documentation

| Document | Content |
|---|---|
| [User guide](docs/user-guide.md) | Installing the app and using it, screen by screen |
| [Technical documentation](docs/technical.md) | Scope, architecture, offline use, design choices |
| [Data format](docs/data-format.md) | Records, format history, local storage |
| [Synchronization](docs/synchronization.md) | Sharing with another phone, what the messages mean, restoring an earlier state |
| [Maintenance guide and usual tasks](docs/templates.md) | The tasks the app proposes, with their dates and sources |
| [Maintenance](docs/maintenance.md) | Tests, workflows, repository settings |
| [Security](.github/SECURITY.md) | Security model, accepted risks, reporting a vulnerability |
| [Contributing](.github/CONTRIBUTING.md) | Submitting a change, publishing a release |
| [Changelog](CHANGELOG.md) | Changes in each version |

## Running locally

[![Chrome](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml?query=branch%3Amain)
[![Firefox](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml?query=branch%3Amain)
[![Safari](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml?query=branch%3Amain)

The app is plain HTML, CSS and JavaScript: no framework, no dependency, nothing to compile. What you read is what runs.
Python 3 is enough:

    python3 -m http.server 8000 --bind 127.0.0.1

Then open <http://localhost:8000/app/>.

## Tests

In the browser, at <http://localhost:8000/tests/>, or with Node.js 22 or later:

    npm test

To check the code with ESLint and TypeScript, install the development tools once with `npm ci --ignore-scripts`, then:

    npm run check

The end-to-end tests drive the real Chrome, Firefox and Safari, and also run the unit tests. They need Python 3 and the browsers:

    python3 tests/e2e/run.py

Without a name, they run in the installed browsers and end with the list of those that were not tested. With names, such as
`run.py chrome firefox`, a missing browser is a failure. Chrome also needs its `chromedriver`, of the same version. Safari only exists
on macOS, where "Allow remote automation" must be enabled and French must be the first language.

## AI assistance

This project is largely written with [Claude Code](https://claude.com/claude-code), under the direction of its author. The code has not
been through an independent security audit. The instructions given to assistants are in [AGENTS.md](AGENTS.md). The app itself does not
use AI.

## License

[MIT](LICENSE)
