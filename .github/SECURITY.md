# Security

Only the latest version is maintained.

## Reporting a vulnerability

Do not open a public issue. Use *Security > Report a vulnerability* on the GitHub page of the repository.
Never attach a token or a real backup of your data.

## Security model

The app has no server of its own. The data is stored on each device and, if synchronization is enabled, in a private GitHub repository chosen
by the person. If they give their position, it is rounded and sent to the weather service Open-Meteo. Without either, the app sends nothing.

| Risk | Protection |
|---|---|
| Data sent to a public repository | The app checks that the repository is private before each synchronization |
| Data or token sent elsewhere | The Content-Security-Policy only allows the app's own site, `api.github.com` and the two addresses of Open-Meteo |
| Position of the person revealed | It is asked for only by their choice, rounded to about 10 km, kept on the device and sent to Open-Meteo only. They can erase it at any time |
| Place and date written in a photo | Every photo and picture is written again, which removes them |
| Token leaked with the data | It is in neither the backup nor the shared file, and never displayed |
| Code injected through user input or a file | Files are checked, and text is never interpreted as HTML |
| Compromised dependency | The published app has none. Development tools have locked versions and are never published |

## Accepted risks

- **The token is stored in clear text** in the browser of each device. Anyone who can unlock the device can read it. Use a screen lock and
  a token limited to the data repository, and revoke it if the device is lost.
- **The data is not encrypted** in the private repository: GitHub and anyone with access to it can read it.
- **The repository keeps its history**, including the photos and what was deleted.
- **Open-Meteo sees the Internet address of the device** and the rounded position, like any service that is asked for the weather of a place.
- **Sites of the same GitHub account share browser storage.** The app therefore belongs to the `garden-home` organization,
  reserved for it. Never publish another site from this organization.
- The code has not been through an independent security audit.
