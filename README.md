# Garden & Home

[![Chrome](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml?query=branch%3Amain)
[![Firefox](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml?query=branch%3Amain)
[![Safari](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml?query=branch%3Amain)

An installable web app (PWA) to look after a garden, then a house, a pool, a garage… It works offline, with no account.

- **Areas and items**: the garden to start with, then any other area, with what there is to look after in each.
- **Tasks**: once, every so often, or every year in a season, sorted by late, to do now, coming and later.
- **Maintenance guide** of common appliances, trees and plants, that proposes their tasks, and usual tasks of the garden.
- **Climate and weather**, if you give your position: dates adapted to your frosts, and a warning before a frost or during a dry spell.
- **Plan** of the home, drawn in the app or imported from a DXF file, with the items and what they need.
- **Problems**, such as a leak or a crack, to repair or to watch until they are solved.
- **Journal** of what was done, with a comment.
- **Photos** of the items, the problems and what was done, compressed. They are shared with the other phones, but not in the backup.
- **Synchronization** between several phones, through a private GitHub repository of your own. It is optional.
- **Calendar file**, for the reminders of the phone, and **backup** in a file.

The data stays on the device, and in this repository if you choose one: export a backup from time to time. What is planned is in the
[issues](https://github.com/garden-home/garden-home.github.io/issues).

## Documentation

| Document | Content |
|---|---|
| [Technical documentation](docs/technical.md) | Scope, architecture, offline use, design choices |
| [Data format](docs/data-format.md) | Records, format history, local storage |
| [Synchronization](docs/synchronization.md) | Sharing with another phone, what the messages mean, restoring an earlier state |
| [Usual tasks](docs/templates.md) | The tasks the app proposes, with the sources of their periods |
| [Maintenance](docs/maintenance.md) | Tests, workflows, repository settings |
| [Security](.github/SECURITY.md) | Security model, accepted risks, reporting a vulnerability |
| [Contributing](.github/CONTRIBUTING.md) | Submitting a change, publishing a release |
| [Changelog](CHANGELOG.md) | Changes in each version |

## Running locally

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
