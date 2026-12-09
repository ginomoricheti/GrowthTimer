# Contributing to GrowthTimer

Thanks for helping! This is a small desktop app (Tauri 2: a Rust backend with a
React frontend), so the setup is short.

## Requirements

- **Windows.** The backend uses the Windows API (sleep prevention, error
  dialogs), so it only builds there. CI builds and tests it on `windows-latest`.
- [Node.js](https://nodejs.org/) 22 (what CI uses) and npm.
- [Rust](https://rustup.rs/) 1.77.2 or newer, with the MSVC toolchain
  ("Desktop development with C++" from the Visual Studio Build Tools, which
  includes the Windows SDK) and the WebView2 runtime. See the
  [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Getting started

```bash
git clone https://github.com/ginomoricheti/GrowthTimer.git
cd GrowthTimer

npm ci --prefix frontend
npm ci --prefix backend      # installs the Tauri CLI

cd backend
npm run tauri dev            # starts Vite and the app together
```

The frontend alone (without the Rust side) can be opened with `npm run dev`
in `frontend/`, but every data call needs the Tauri backend, so you will only
see the load-error banner.

## Layout

| Path | What lives there |
| --- | --- |
| `frontend/src/features/*` | Screens by feature (timer, history, graphs, sidebar, slider) |
| `frontend/src/shared/*` | The data provider (`AppDataContext`), types, utilities, shared UI |
| `backend/src-tauri/src/commands` | Tauri commands: thin, they only lock the DB and call a service |
| `backend/src-tauri/src/services` | Validation and business rules |
| `backend/src-tauri/src/db` | SQL queries and **migrations** |

## Before you open a pull request

Run what CI runs:

```bash
# frontend/
npm run lint
npm test
npm run build

# backend/src-tauri/
cargo fmt --check
cargo clippy
cargo test
```

Add or update tests with your change. Backend tests use an in-memory database;
frontend tests use Vitest and Testing Library.

## Conventions

- **Language:** code, comments, UI text, commit messages and issues are written
  in **English**.
- **Commits:** `TYPE - Short summary`, where `TYPE` is `FEAT`, `FIX`, `DOCS`,
  `TEST`, `REFACTOR` or `CHORE` (see `git log`). Explain the *why* in the body.
  Reference the issue (`Closes #12`).
- **Branches:** work from `dev`; `main` holds released code.
- **Database changes:** never edit a migration that has shipped. Append a new
  `NNN_name.sql` under `backend/src-tauri/src/db/migrations` and register it in
  `db/migrations.rs`. Each runs in a transaction and the app backs up the
  database before upgrading.
- **Backend errors:** return `AppError` (`Validation` for what the user can
  fix) so the frontend can show a clear message.
- **Dates:** the database stores local time; use the helpers in
  `frontend/src/shared/utils/date.ts`.

## Releasing

See the top of [CHANGELOG.md](CHANGELOG.md): the version lives in
`backend/src-tauri/Cargo.toml` only, and the release workflow refuses a tag
that does not match it.

## Reporting bugs and ideas

Use the issue templates. For a bug, the steps to reproduce and your Windows
version help the most.
