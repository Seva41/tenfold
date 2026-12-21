# Security Policy

## Supported versions

Tenfold is in 0.x: only the latest minor version receives fixes.

| Version | Supported |
| --- | :---: |
| 0.13.x | yes |
| < 0.13 | no |

## Reporting a vulnerability

Please don't open a public issue. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/Seva41/tenfold/security/advisories/new), with the
affected version, how to reproduce it and its impact.

You can expect a first answer within a week. Once a fix is released, the advisory is published with credit to the
reporter, unless you prefer otherwise.

Areas where security matters most: the desktop template (`desktop/`: protocol handler, content security policy,
sandbox, IPC bridge), the validation of saved data (`save/sanitize`, `readParty`, `readActors`) and the release
pipeline (`.github/workflows/ci.yml`: npm releases come only from CI, with provenance).

To check that a release came from this repository: `npm audit signatures`, or the provenance shown on its npm page.
