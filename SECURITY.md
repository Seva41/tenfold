# Security Policy

## Supported versions

Tenfold is in 0.x: only the latest minor version receives fixes.

| Version | Supported |
| --- | :---: |
| 0.9.x | yes |
| < 0.9 | no |

## Reporting a vulnerability

Please don't open a public issue. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/Seva41/tenfold/security/advisories/new), with the
affected version, how to reproduce it and its impact.

You can expect a first answer within a week. Once a fix is released, the advisory is published with credit to the
reporter, unless you prefer otherwise.

Areas where security matters most: the desktop template (`desktop/`: protocol handler, sandbox, IPC bridge) and the
validation of saved data (`save/sanitize`).
