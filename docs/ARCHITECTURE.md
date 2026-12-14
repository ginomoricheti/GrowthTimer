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
| `features/timer`, `history`, `sidebar`, `slider` | the screens (`sidebar` is the navigation bubbles: projects, goals, data) |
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

## Minimized widget

While the main window is minimized and the timer is running or paused, a small
always-on-top window (`mini`, page `frontend/mini.html`) shows the time.

- The timer lives only in the main window. It emits `timer-state` when
  something changes (never every second); the widget counts down by itself
  from `endsAt`, and asks for the current state with `mini-ready` when it loads.
- The widget's buttons send `timer-command` (`toggle`, `reset`); the main window
  runs the same code as its own buttons. Restore (its button, or a click on the
  clock; dragging the clock moves the window) is the `restore_main_window` command.
- `mini/mini.css` undoes `index.css`'s page-sized `body` (min 320px wide, centred),
  which would otherwise cut the 200px window's content off.
- `mini_widget.rs` decides when it shows (main window minimized and timer not
  idle), drops it into a screen corner after a drag (the nearest one, or the one it
  was thrown towards, sliding there),
  and destroys it with the main window so it cannot keep the process alive.
  The geometry is pure functions with tests; the window code is checked by hand.

## System tray

`tray.rs` follows the same `timer-state` event the minimized widget uses (so the timer still lives
only in the main window) and counts the clock itself between events: the tooltip and the first menu
line read `Work · 24:13` (`+mm:ss` in overtime) within a second. The menu sends the widget's
`timer-command`s (`timer_control.rs`): start/pause/resume and reset (only while paused); a left click
or "Show" restores the window. "Quit" asks the window to close, so the unsaved-session guard still
runs. Without a tray (a Linux desktop without one) the error is logged and the app goes on.

## Global shortcut

An optional setting (`globalShortcut`, as `Ctrl+Alt+P`, empty is off) recorded by a field in the
timer settings. The window sends it to the backend (`useGlobalShortcut` → `set_global_shortcut`),
and `shortcuts.rs` registers it with `tauri-plugin-global-shortcut`: it requires Ctrl, Alt or Cmd
(a bare key would be taken from every app), registers the new combination before releasing the old
one, and reports a combination that another app owns as a validation error. A press sends the same
`timer-command` as the tray (`timer_control.rs`), so the timer keeps living in the main window and
works with it minimized.

## End-of-day review

`features/review`: a floating bubble on the top-left corner of the timer (`shared/ui/FloatingBubble`, shared
with the notepad of `features/thoughts`) that opens on hover or focus. It is built in the interface from
the year's sessions already loaded (`buildDayReview`, on the same per-day grouping as the heatmap):
time per project, the goals worked on with their overall progress, the notes of the day, and the open
parked thoughts through `ThoughtReview`. It is the cheap first version of the review: the guided
sequence at a set time needs a task lifecycle and a background trigger and is not part of it.

## Goal results

A goal's `target_minutes` is its estimate and the time spent is derived from the sessions (`goal_totals`);
neither says how the goal *ended*. `goals.outcome` (`achieved`/`missed`, NULL while open) and `closed_at`
(migration 012) hold the person's verdict (`close_goal`, `reopen_goal`), so a goal can be achieved at
27 h of a 30 h estimate. `is_completed` stays derived and only means "reached the estimate". A closed
goal takes no new sessions (`validate_session`; editing a session it already had is fine), keeps its
estimate until reopened, and has no deadline pace. The comparison needs no query of its own: closed goals
travel in `projects`, and `shared/utils/goalOutcomes.ts` derives the ratio (actual over estimated), the
share achieved, per category and overall, only once `MIN_CLOSED_GOALS` exist. It feeds the dashboard panel
(`GoalOutcomes`, all time) and the hint under the estimate of a new goal.

## Daily intentions

`intentions` (text, status `open`/`done`/`dropped`, `day`): a line for the day, separate from tasks
(labels) and from goals (long-term). The open ones are one more dataset in `AppDataContext`
(`get_intentions`), added to and decided about in the day review (`IntentionList`). Once its `day` is
past, an open intention is asked about once per launch (`CarryOverDialog`, held back while an unsaved
session from a crash is being dealt with): carry it over (`carry_over_intention` moves it to today),
let it go, or mark it done. "Decide later" leaves it open, and it is asked about again next launch.
Letting go is a status, not a deletion, and the table is part of backups.

## End-of-phase alert

The web view throttles its timers while the window is minimized, so the timer's
own tick could notice the end of a phase late. While the timer runs, the main
window tells the backend when the phase ends (`schedule_phase_alert`, with the
notification text; `cancel_phase_alert` when it stops). `phase_alert.rs` waits on
its own thread and, at that moment, emits `phase-due` (the timer ticks, so the
alarm plays on time) and shows an OS notification unless the window is focused.
Outside Tauri none of this exists and the timer relies on its own tick.

## Thought parking

A quick line captured during a work block (`thoughts` table, status `open`, `done` or
`dropped`), so an intrusive thought does not break the focus. The capture field sits
above the timer and saving never touches it. The open ones are one more dataset in
`AppDataContext` (`get_open_thoughts`) and are reviewed in the break and in the end-session
popup. The thoughts captured during a block are sent with the session (`thoughtIds`), which
links them in the same transaction; deleting the session keeps them. They are part of backups
(same database) and of the CSV/JSON export, per session, without the ones let go of.

## Landing page

A separate static build (`npm run build:landing`) with its own entry, so its video stays out of
the installer. See [LANDING.md](LANDING.md).

## Session estimates

`pomodoros.estimated_minutes` is nullable: the user can say how long a block should take
before starting it. It is set when the session is saved (editing a session leaves it alone) and
exported. How far off the estimates are is derived in SQL (`analytics/estimate_accuracy.rs`:
estimated and actual minutes per project and category, over the sessions that had one);
the interface divides them and only shows a group once it has `MIN_ESTIMATE_SAMPLES` sessions.

## When a session started

`pomodoros.started_at` (local time, like every timestamp) is the real start of the block when the
app knows it (the timer notes it at the first second of work and sends it with the session) and
`created_at - minutes` otherwise: sessions that existed before the column and those recovered after a
crash. That approximation ignores the breaks inside a block. `analytics/time_of_day.rs` counts each
session's minutes in the weekday and hour it started, for the dashboard's heatmap; the period filter
still goes by the day the session was saved, like every other report.

## Elastic timer

An opt-in setting (`elastic`, with `elasticRatio`, `elasticBreakMax`, `elasticReminder`). In the pure
reducer (`usePomodoroTimer.ts`, `advance`) the end of the work phase sets `overtime` instead of
flipping to the break: no alarm (a soft chime and, once, a reminder), the wall-clock keeps adding
worked time, and `phaseEndsAt` is when the overtime began (while paused `remainingMs` is how much has
elapsed). `startBreak` then earns the break from the whole block (`elastic.ts`, `elasticBreakMs`),
between the normal break and the maximum. The wrap-up is not used while it is on. The minimized
widget gets `overtime` in the timer state and counts up as `+mm:ss`.

## Break tips

A fixed list (`features/timer/tips.ts`, no network). `BreakTip` is mounted while a break is on
(running or paused) and the `breakTips` setting is on; it picks its tip once, and the timer view
keeps the last one so the next break shows a different one.

## Focus report

`analytics/focus_report.rs` builds, in SQL, the report of a period of at most 31 days: totals,
minutes per project, category and task against the period of the same length right before, and
the sessions by day with their note, estimate and parked thoughts (the ones let go of are left
out). The dashboard panel shows it for the last 7 or 30 days; `export_focus_markdown` renders the
same report with `services/focus_markdown.rs` and saves it through the OS dialog like the other
exports. Everything the user typed is escaped in the Markdown so it can only read as text.

## Data

`%APPDATA%\com.ginomoricheti.growthtimer\database.db` on Windows (the
equivalent app-data folder elsewhere). Export, backup and restore are in the
**Data** bubble.

## Gardner's intelligences

Each project splits its time over up to three of the eight intelligences, with
weights that add up to 100 (defaults per category, editable). The theory is
contested in psychology; the app treats it as a way to describe *how you split
your time*, not as a measurement of ability.
