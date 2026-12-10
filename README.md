# Saturation

A one-use LUNA Add On that delivers **Saturation by Grieves**: a full LUNA session that opens
with one click, mix and plugin state intact.

## Build

The session template (73 MB) is not in git. `tools/pack.sh` copies it into
`saturation/session/` and builds `saturation/saturation.lunaaddon`:

    nvm use 22 && tools/pack.sh ["/path/to/Session.lunatemplate"]

## How unpacking works

`saturation/logic.js`: add the bundled `.lunatemplate` to LUNA (`add_session_to_ws { path }`),
make a session from it called "Saturation by Grieves" in the user's sessions folder
(`createFromTemplate`), which opens it, then switch to the timeline. If LUNA takes nothing it
shows the file with manual steps.

## Live check (before release)

The engine commands are not in the SDK; their payloads were checked live (see logic.js). With LUNA
running, install the `.lunaaddon`, click Open Session and confirm:

1. It opens, and a "Saturation by Grieves" session appears in the Sessions list.
2. Removing the Add On leaves that session working.
3. Time-stretched clips still play (`renders/` was left out).
