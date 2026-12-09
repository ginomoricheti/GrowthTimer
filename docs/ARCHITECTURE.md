# Architecture

A Tauri 2 desktop app: a React frontend in a WebView, a Rust backend that owns
a local SQLite database. They talk only through Tauri commands (`invoke`).
Nothing leaves the machine.

```
frontend (React + TypeScript)         backend (Rust)
  features/*  ──────────┐               commands/   thin: lock the DB, call a service
  shared/context (data) ├── invoke ──▶  services/   validation and business rules
                        │               db/         SQL, migrations
                        └──────────────analytics/   report queries
```

## Frontend (`frontend/src`)

Organised by feature (screaming architecture), not by file type.

| Path | Responsibility |
| --- | --- |
| `features/timer`, `history`, `sidebar`, `slider` | the screens |
| `features/graphs` | the dashboard: `period.ts` (filter → date range and the previous range), `activity.ts` (bucketing, totals, deltas), `useDashboard` (loads a period and its comparison), `ui/*` (one chart per component) |
| `features/intelligences` | Gardner weights (`weights.ts`) and the radar's layers (`radar.ts`) |
| `shared/context/AppDataContext` | one provider for categories, projects, tasks, sessions and the summary; mutations reload only what they affect |
| `shared/theme` | light/dark/system theme and the chart palette |
| `styles/tokens.css` | design tokens (colour, radius, shadow); components use CSS Modules on top of them |

Rules of thumb: derived numbers come from the backend (SQL), not from
re-aggregating in the UI; chart components are dumb (data in, canvas out).

## Backend (`backend/src-tauri/src`)

- **Commands** are thin and typed; errors are `AppError` (`Validation` is what
  the user can fix, `Database` and `Internal` are not).
- **Totals are derived**, never stored: project, category, task, goal and
  intelligence minutes are computed in SQL from the sessions, so they cannot
  drift. Intelligence minutes are `minutes × weight / 100` per project.
- **Dates** are stored as local text `YYYY-MM-DD HH:MM:SS`; periods compare the
  first ten characters, so both ends of a range are inclusive.
- **Migrations** are versioned with `PRAGMA user_version`, run in a transaction
  and are preceded by a `.pre-migration-vN.bak` copy. Never edit a shipped one:
  append `NNN_name.sql` and register it in `db/migrations.rs`.
- **Platform code** is isolated in `utils/system.rs`: real calls on Windows, no-ops
  elsewhere, so the crate builds and tests on Linux and macOS.

## Data

`%APPDATA%\com.ginomoricheti.growthtimer\database.db` on Windows (the
equivalent app-data folder elsewhere). Export, backup and restore are in the
sidebar's **Data** section.

## Gardner's intelligences

Each project splits its time over up to three of the eight intelligences, with
weights that add up to 100 (defaults per category, editable). The theory is
contested in psychology; the app treats it as a way to describe *how you split
your time*, not as a measurement of ability.
