# Changelog

All notable changes to Growth Timer. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Releases are automatic: every push to `main` is versioned from its
Conventional Commits, and this file is updated by the release workflow. Notes
written by hand under **Unreleased** are used as the release notes; with none,
they are generated from the commits. See [docs/RELEASING.md](docs/RELEASING.md).

## [Unreleased]

## [1.2.0] - 2026-12-14

### Added
- **timer:** the session-saved card sinks out the way it rose in
- **frontend:** swipe with two fingers between the timer and the metrics
- **frontend:** floating bubbles replace the sidebar
- **timer:** estimate a block in pomodoros
- **goals:** results of closed goals in the app, with the estimate they were measured on
- **goals:** close a goal as achieved or missed, apart from the time it took

### Fixed
- **timer:** the overtime sign and the break tip no longer move the clock
- **frontend:** make the day review button reachable and align its parked thoughts

## [1.1.0] - 2026-12-12

### Added
- daily intentions that are carried over or let go, never silently deleted
- end-of-day review (first version)
- **desktop:** global shortcut to start and pause the timer from any app
- **desktop:** system tray with the remaining time and start/pause/reset controls
- **reports:** weekly and monthly focus report with Markdown export
- **timer:** show a short idea for the break
- **timer:** optional elastic timer with overtime and a proportional break
- **dashboard:** minutes by weekday and hour of the day
- **sessions:** optional estimate per session and estimated-vs-actual in the dashboard
- **notes:** park intrusive thoughts during a block and review them afterwards
- **desktop:** show the timer in a small widget while the app is minimized

### Fixed
- **timer:** sound the end-of-phase alarm on time while minimized and show a native notification
- **desktop:** allow only one running instance of the app

## [1.0.1] - 2026-12-11

### Fixed
- **ui:** show the delete confirmation in front of the day details

## [1.0.0] - 2026-12-11

### Added
- **goals:** optional due date and daily pace for a goal
- **sessions:** optional note when ending a session, and a per-task timeline
- **timer:** choose the alarm sound, volume, mute and an optional soft pre-warning
- **timer:** add a configurable wrap-up buffer before the break, counted as work
- **timer:** adjust the next phase's length with the mouse wheel or +/- keys

### Fixed
- **release:** remove the merge conflict markers from Cargo.toml and Cargo.lock
- **ui:** stop Tab from sliding the hidden summary view into sight
- **ui:** open and close the project card without distorting it
- **timer:** settings dialog showed stale lengths after adjusting in place
- **heatmap:** keep the reveal zone inside the page and the box clear of the sidebar
- **heatmap:** align the reveal zone, stop the hidden box catching the pointer, enlarge cells
- **heatmap:** show single-session days and every colour step in the legend

## [0.5.1] - 2026-12-10

### Fixed
- **ui:** keep the session-saved card in the window and stop the project card stretching

## [0.5.0] - 2026-12-09

### Added
- macOS installers (`.dmg`) for Apple silicon and Intel. They are not signed yet:
  on first launch, right-click the app and choose **Open**.

## [0.4.0] - 2026-12-09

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

### Security
- Restoring a backup refuses files over 512 MiB and any trigger the app never
  created, and SQLite's `trusted_schema` is off, so a backup from someone else
  cannot run its own SQL.
- On Linux/macOS the data folder is `0700` and the database and its backups
  `0600` (they were readable by every local user).
- Stricter CSP (`object-src`, `base-uri`, `form-action`, `frame-src` set to
  none) and a frozen JavaScript prototype in the webview.
- Updated the npm dependencies with known advisories (none left), and CI now
  runs `npm audit`, `cargo audit`, CodeQL and a dependency review, weekly too.
- Added a security policy (`SECURITY.md`).

### Changed
- The backend builds and tests on Linux and macOS too; sleep prevention and the
  native error box are Windows-only and degrade to no-ops elsewhere.
- A session's goal must belong to the session's project (checked when creating
  and when editing a session).
- Backend commands return typed errors and validate their input.
- A single data provider replaces five duplicated context providers.
- Fonts are bundled with the app (no CDN), so it works offline.
- Strict Content-Security-Policy; the link-opening permission lists exact URLs.
- Bundle identifier is `com.ginomoricheti.growthtimer`.
- Removed unused dependencies and dead code.

### Added
- Linux installers (AppImage and `.deb`) next to the Windows one.
- A dashboard on the summary page: KPIs, an intelligences radar (Gardner) that
  draws each project inside the total, daily/weekly/monthly time, and time by
  project, in the app's new light and dark themes (system or manual).
- Each project splits its time over up to three of Gardner's intelligences
  (weights add up to 100, with defaults per category); changing the weights
  recalculates the whole history.
- A period filter (all time, this year, this quarter, this month, or a picked
  quarter) that can compare every metric with the previous period.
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
