# Synchronization

How several phones share the same data, through a private GitHub repository. It is optional: without it, everything stays on the device.

Everything is shared, with the photos, except what belongs to each device: the language, the position and its weather, and the picture under the plan.

## Setting it up

You need a GitHub account.

1. Create a **private** repository for the data only, for example `home-data`. It can stay empty.
2. Create one token per device at <https://github.com/settings/personal-access-tokens/new>:
   - *Repository access*: *Only select repositories*, with this repository only;
   - *Permissions*: *Contents* in *Read and write*, and nothing else. GitHub adds *Metadata* on its own.
3. In the app, open "Settings", then "Synchronization". Enter the repository as `owner/name` and the token.
4. Do the same on the other device, with its own token. What each device already has is put together, and nothing is replaced. An area created on both,
   even with the same name, is there twice: delete one of them after moving what it holds.

Every device needs version 0.3 or later. Never send a token by email or text message, and note its expiry date.

A cloud at the top of the screen tells that the data is synchronized. This is done when the app opens or comes back on the screen, 3 seconds after a
change, when the connection returns and when you tap the cloud. Offline, changes wait on the device.

## What the messages mean

A message replaces the cloud when something is wrong. Tap it to read it in full.

| Message | Meaning and solution |
|---|---|
| "Offline" | GitHub cannot be reached. Changes are kept and sent later |
| "Token rejected" | It is wrong, expired or revoked. Create another one and enter it in "Synchronization": nothing is lost |
| "Repository not found" | Wrong name, or the token does not cover this repository |
| "The token does not allow writing" | Set the *Contents* permission to *Read and write* |
| "Access denied by GitHub" | The token lacks a right: check both settings of step 2 |
| "this repository is public" | Make it private, then try again |
| "The file garden-home.json in the repository cannot be read" | It is damaged. The app leaves it as it is: see [below](#restoring-an-earlier-state) |
| "Your data is larger than what the app can share" | It reached 1 MB. It stays complete on this device, but is no longer shared |
| "GitHub is limiting the number of requests", "Another device is changing the data" | Nothing to do: try again in a few minutes |
| "Update" | Another device uses a newer data format. Changes are sent after the update |

If a phone is lost, revoke its token at <https://github.com/settings/personal-access-tokens>. The other devices keep working.

## Restoring an earlier state

The repository keeps every former state: open `garden-home.json` on GitHub, then *History*.

1. Download the file as it was, with *Raw*.
2. On **every** device, stop synchronization.
3. On GitHub, delete `garden-home.json`.
4. On every device, import the downloaded file as a backup, then set up synchronization again with the token.

A device that kept the recent data would send it again.

## How it works

`sync.js` exchanges with the GitHub API, `syncer.js` decides when, and `merge.js` merges: see the [rules](data-format.md#merging).

1. Check that the repository is private.
2. Read `garden-home.json` and its identifier (`sha`).
3. Merge it with the data of the device.
4. If the result differs from the shared file, send it with the `sha` that was read. Each upload is a commit.
5. If GitHub answers that the file changed in the meantime, start again from step 2, up to 4 attempts.

| Situation | Behavior |
|---|---|
| GitHub does not answer within 2 minutes | Same as no connection: a synchronization always ends |
| A change made during an exchange | Merged with what arrives, then sent |
| Synchronization stopped during an exchange | What arrives is ignored |
| Newer format, or unreadable file | Nothing is overwritten |
| Data of the device that comes from a newer app, or could not be copied before a migration | Nothing is sent nor received |
| Something arrives while a finger is on the screen | It is saved, and shown once the finger is lifted |

## Photos

Each photo is a file of its own, `photos/<id>.jpg`, as the shared data is limited to 1 MB. The token already allows it.

1. Once the data is synchronized, the app lists the folder, sends the photos that are not there yet, and removes those that were deleted.
2. Each one is a commit. One that fails is sent again the next time: the data is already safe.
3. A device only receives a photo when it is opened.

**A deleted photo stays in the history of the repository**, like every former state. Do not take photos of confidential documents or codes. To remove one for good, delete the repository
and create it again: the devices send what they have.

A photo that the other devices have not received yet is only on the device that added it, until this one is synchronized.

## Known limits

- Two devices changing different fields of the same record: only the most recent change is kept.
- A task done on two devices before they are synchronized is twice in the journal.
- A device whose clock is ahead has priority until the others catch up.
- A single home: several of them cannot be kept apart.
- The records of what was deleted are never purged. The API used gives the content of files up to 1 MB.
