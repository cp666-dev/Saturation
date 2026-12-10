# Saturation

A one-use LUNA Add On that delivers **Saturation by Grieves**: a full LUNA session that opens
with one click, mix and plugin state intact.

## Build

The session (900 MB) is not in git. `tools/pack.sh` copies it into `saturation/session/`
(leaving out `renders/`, which LUNA rebuilds) and builds `saturation/saturation.lunaaddon`
(about 165 MB):

    nvm use 22 && tools/pack.sh ["/path/to/Session.luna"]

## How unpacking works

`saturation/logic.js`: add the bundled package to LUNA's workspace (`add_session_to_ws`,
else `open_session_from_disk`), copy it into the user's sessions as "Saturation by Grieves"
(`duplicate_session`), open the copy. If the copy fails it opens the original and tells the
user to Save As; if LUNA takes nothing it shows the file in Finder with manual steps.

## Live check (before release)

The engine commands are not in the SDK; their payloads were checked live (see logic.js). With LUNA
running, install the `.lunaaddon`, click Open Session and confirm:

1. It opens, and a "Saturation by Grieves" session appears in the Sessions list.
2. Removing the Add On leaves that session working.
3. Time-stretched clips still play (`renders/` was left out).
