# Security Policy

## Supported versions

Security fixes target the latest release on `main` and the current minor line.

## Reporting a vulnerability

Do not create a public GitHub issue. Use GitHub's private vulnerability reporting
on the repository Security tab, or contact the maintainer through the profile
links in README. Include:

- affected version/platform;
- reproduction steps or a minimal proof of concept;
- expected impact;
- whether a fix is already proposed.

We aim to acknowledge reports within 72 hours and to publish a fix and advisory
after a fix is available.

## Scope notes

- DeLive is local-first: diagnostics export, Open API token, cloud backup config,
  runtime binary downloads and Electron IPC boundaries are security-sensitive.
- Runtime binaries are verified against the official whisper.cpp GitHub release
  digest when available and checked for code signature status.
