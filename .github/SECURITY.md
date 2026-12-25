# Security

Only the latest version is maintained.

## Reporting a vulnerability

Do not open a public issue. Use *Security > Report a vulnerability* on the GitHub page of the repository.
Never attach a token or a real backup of your data.

## Security model

The app has no server of its own. It sends nothing: what it saves stays on the device.

| Risk | Protection |
|---|---|
| Data sent elsewhere | The Content-Security-Policy only allows the app's own site |
| Code injected through user input | Text is never interpreted as HTML |
| Compromised dependency | The published app has none. Development tools have locked versions and are never published |

Synchronization through a private GitHub repository is planned. This page must be completed in the same change.

## Accepted risks

- **Sites of the same GitHub account share browser storage.** The app therefore belongs to the `garden-home` organization,
  reserved for it. Never publish another site from this organization.
- The code has not been through an independent security audit.
