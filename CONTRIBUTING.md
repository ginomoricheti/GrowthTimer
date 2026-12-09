# Contributing to GrowthTimer

Thanks for helping! This is a small desktop app (Tauri 2: a Rust backend with a
React frontend), so the setup is short.

## Requirements

- **Windows, Linux or macOS.** Windows is the shipped target (sleep prevention
  and the startup error box use the Windows API); elsewhere those two calls are
  no-ops, so you can develop and run the tests on any of them. CI runs the
  backend on Windows and Linux.
- [Node.js](https://nodejs.org/) 22 (what CI uses) and npm.
- [Rust](https://rustup.rs/) 1.77.2 or newer. See the
  [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS:
  on Windows the MSVC toolchain and the WebView2 runtime; on Linux
  `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`,
  `librsvg2-dev` and `libsoup-3.0-dev`.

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
| `frontend/src/features/*` | Screens by feature (timer, history, graphs, intelligences, sidebar, slider) |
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

The backend tests need the built frontend once (`npm run build` in `frontend/`),
because `tauri::generate_context!` embeds it at compile time.

Add or update tests with your change. Backend tests use an in-memory database;
frontend tests use Vitest and Testing Library.

## Conventions

- **Language:** code, comments, UI text, commit messages and issues are written
  in **English**.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/):
  `<type>(<scope>): <summary>` with `type` one of `feat`, `fix`, `perf`,
  `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`. The **release
  version is computed from them** (`feat` → minor, `fix`/`perf` → patch,
  `feat!:` → breaking), and a pull request fails CI if a subject does not
  parse. Explain the *why* in the body and reference the issue (`Closes #12`).
- **Branches:** work from `dev` and open pull requests into it; `main` holds
  released code. Merge `dev` into `main` with a **merge commit** (not a squash)
  so every commit counts for the version.
- **Database changes:** never edit a migration that has shipped. Append a new
  `NNN_name.sql` under `backend/src-tauri/src/db/migrations` and register it in
  `db/migrations.rs`. Each runs in a transaction and the app backs up the
  database before upgrading.
- **Backend errors:** return `AppError` (`Validation` for what the user can
  fix) so the frontend can show a clear message.
- **Dates:** the database stores local time; use the helpers in
  `frontend/src/shared/utils/date.ts`.

## Releasing

You don't. Merging into `main` runs the release workflow, which picks the
version from the commits, updates `Cargo.toml`, `Cargo.lock` and the changelog,
tags it and publishes the installer. Details and recovery steps in
[docs/RELEASING.md](docs/RELEASING.md); how the code fits together in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Security

Found a vulnerability? Do not open an issue: see [SECURITY.md](SECURITY.md).
The **Security** CI job fails on a high-severity advisory in any dependency;
update the package (or open a Dependabot PR) rather than ignoring it.

## Reporting bugs and ideas

Use the issue templates. For a bug, the steps to reproduce and your Windows
version help the most.
