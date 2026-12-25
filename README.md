# Garden & Home

[![Chrome](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/chrome.yml?query=branch%3Amain)
[![Firefox](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/firefox.yml?query=branch%3Amain)
[![Safari](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml/badge.svg?branch=main)](https://github.com/garden-home/garden-home.github.io/actions/workflows/safari.yml?query=branch%3Amain)

An installable web app (PWA) to look after a garden, then a house, a pool, a garage… It works offline, with no account.

**The app is being built.** Only its base exists: navigation, language and use offline. The features to come are in the
[issues](https://github.com/garden-home/garden-home.github.io/issues).

## Documentation

| Document | Content |
|---|---|
| [Technical documentation](docs/technical.md) | Scope, architecture, offline use, design choices |
| [Data format](docs/data-format.md) | Records, format history, local storage |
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
