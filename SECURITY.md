# Security policy

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately through GitHub:
[Security → Report a vulnerability](https://github.com/ginomoricheti/GrowthTimer/security/advisories/new),
or email [ginomorichetti@gmail.com](mailto:ginomorichetti@gmail.com).

Include what you found, how to reproduce it and the version. You will get an
answer within a few days; a fix ships as a normal release.

Only the latest release is supported.

## How the app protects your data

- **Local only.** There is no account, no server and no network access: the
  WebView's CSP allows only the app's own files and the Tauri IPC channel
  (`connect-src`), and forbids plugins, frames, forms and `<base>`.
- **The webview cannot choose files.** Export, backup and restore pick the file
  with the operating system's dialog in the Rust side; the page only asks for
  the action. The webview has no filesystem permission.
- **Narrow permissions.** `src-tauri/capabilities/default.json` grants the
  main window a few window calls, and opening only three exact URLs.
  `freezePrototype` is on, so a script cannot tamper with built-in objects.
- **Input is validated** in Rust (lengths, ranges, dates, colours) and every
  SQL statement is parameterised; the only SQL built from text uses fixed
  fragments, never user input.
- **Restoring a backup is guarded.** The file must be an intact Growth Timer
  database, not larger than 512 MiB, not from a newer version, and must not
  contain triggers the app never created. SQLite's `trusted_schema` is off, and
  your current data is copied aside before anything is replaced.
- **CSV exports** neutralise cells that start with `=`, `+`, `-` or `@`, so a
  spreadsheet does not run a project name as a formula.
- **Files are private on Linux/macOS:** the data folder is `0700` and the
  database and its safety copies `0600`. On Windows they live in your per-user
  `%APPDATA%`.

## Supply chain

CI audits npm and Cargo dependencies, runs CodeQL, reviews the dependencies a
pull request adds and does this weekly too; Dependabot keeps them current.
Releases are built by GitHub Actions from the tagged commit. The installers
are **not code-signed yet**, so Windows SmartScreen may warn on first run.
