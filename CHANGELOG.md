# Changelog

All notable changes to Growth Timer. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The app version lives in `backend/src-tauri/Cargo.toml` only (`tauri.conf.json`
falls back to it). To release: bump it, move the **Unreleased** notes under the
new version here, commit, then push the tag `v<version>`; the release workflow
refuses a tag that does not match.

## [Unreleased]

### Fixed
- The database now lives in the OS app-data folder (not next to the `.exe`),
  and the app no longer silently falls back to an in-memory database.
- Schema changes reach existing users: migrations are versioned with
  `PRAGMA user_version`, run in a transaction, and a backup of the database is
  written before an upgrade (`database.pre-migration-v<N>.bak`).
- Totals (project, category, task, goal) are derived from the saved sessions
  instead of trigger-maintained counters, so they can no longer drift.
- The timer follows the wall clock, so it no longer drifts when the window is
  throttled or minimised, and no longer plays the alarm twice under StrictMode.
- Dates use the local-time convention consistently (no off-by-one day).
- Sessions shorter than one minute are no longer saved as 0 minutes.
- The heatmap shows the current year instead of a hard-coded 2025.
- The end-session dialog: the goal is optional, the ignored "Area of work"
  field is gone, and typed tasks are really created instead of sending `-1`.
- Summary charts colour each bar with its own project's colour and group by
  project instead of by name.
- Failures are shown to the user (toasts, a load-error banner with Retry, an
  error boundary) instead of being only logged; dialogs stay open on failure.
- Only the current year of sessions is loaded, and projects are loaded with a
  fixed number of queries.

### Changed
- A session's goal must belong to the session's project (checked when creating
  and when editing a session).
- Backend commands return typed errors and validate their input.
- A single data provider replaces five duplicated context providers.
- Fonts are bundled with the app (no CDN), so it works offline.
- Strict Content-Security-Policy; the link-opening permission lists exact URLs.
- Bundle identifier is `com.ginomoricheti.growthtimer`.
- Removed unused dependencies and dead code.

### Added
- Fix mistakes from the app: edit a project (name, category, colour) or a goal
  (title, target), archive a project to hide it without losing its history, and
  edit or delete a single session from the heatmap's day details. Deleting a
  project or a goal now asks for confirmation and says what it will remove.
- Export sessions to CSV or JSON, back up the database and restore a backup
  (sidebar, **Data**). A restore validates the file, keeps a copy of the data
  it replaces and upgrades backups from older versions.
- Automated tests (Rust unit tests, Vitest) and CI (lint, tests, build) plus a
  release workflow and Dependabot.

## [0.3.2] - 2025-08-19
Improvements and fixes of release 0.3.0.

## [0.3.1] - 2025-08-19
Improvements and fixes of release 0.3.0.

## [0.3.0] - 2025-08-19
Improvements and fixes.

## [0.2.2] - 2025-08-19
### Fixed
- The example project is created only once; cleaned up the schema.

## [0.2.1] - 2025-08-19
### Fixed
- Small path fix in release 0.2.0.
