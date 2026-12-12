# Minimized Timer Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the main window is minimized and the timer is running or paused, a small always-on-top widget shows the time, with play/pause, reset and restore buttons; it can be dragged and slides to the nearest screen corner on release.

**Architecture:** A second Tauri window `mini` (own page `mini.html`) created hidden at startup. Rust shows or hides it from two facts: the main window is minimized, and the timer is not idle. The main window's timer stays the single source of truth: it emits `timer-state` when something changes, the widget counts down locally from `endsAt`, and widget buttons send `timer-command` back. Rust also handles drag-settle detection and the slide.

**Tech Stack:** Tauri 2.13 (Rust), React 19 + Vite + Vitest, `@tauri-apps/api` events.

**Spec:** `docs/superpowers/specs/2026-12-12-minimized-timer-widget-design.md`

## Global Constraints

- Widget ~180x64, no decorations, always on top, not in the taskbar, must not steal focus.
- Visible only while the main window is minimized AND the timer is `running` or `paused`.
- No per-second events: `timer-state` is emitted only when status, phase, `endsAt` or `remainingMs` change.
- Reset button only while paused; it does exactly what the main Reset button does (no confirmation).
- Slide: wait ~250 ms after the last move, then ~200 ms ease-out to the nearest corner of the current monitor, with a margin; moves caused by the slide are ignored.
- Closing the main window must destroy the widget (no orphan process).
- Commit steps below run only when the user asks for a commit; otherwise skip them. Unrelated uncommitted work (single-instance plugin) is already in the tree: stage only this feature's files.

## Review Focus

- Main window closed while minimized: the process must exit (Task 4, manual check).
- Timer reset to idle while the widget is showing: it hides (Task 1 `should_show`, Task 4 wiring).
- "Keep going" during wrap-up moves `endsAt` without changing flags: the widget must follow (Task 3 test).
- Widget page loads after the last `timer-state` was emitted: the `mini-ready` handshake must fill it in (Task 3 test).
- Monitor with negative coordinates (a screen left of the primary): corner math must still be right (Task 1 test).

---

### Task 1: Pure geometry and visibility rules (Rust)

**Files:**
- Create: `backend/src-tauri/src/mini_widget.rs` (this task: pure functions + inline tests only)
- Modify: `backend/src-tauri/src/lib.rs` (add `mod mini_widget;`)

**Interfaces:**
- Produces: `pub struct Rect { pub x: i32, pub y: i32, pub width: i32, pub height: i32 }`;
  `pub fn nearest_corner(widget: Rect, monitor: Rect, margin: i32) -> (i32, i32)` (top-left position for the widget);
  `pub fn ease_out(t: f64) -> f64` (cubic, 0.0 -> 0.0, 1.0 -> 1.0, clamps input to 0..=1);
  `pub fn slide_steps(from: (i32, i32), to: (i32, i32), steps: u32) -> Vec<(i32, i32)>` (last element equals `to`, eased);
  `pub fn should_show(main_minimized: bool, timer_active: bool) -> bool`.

- [ ] **Step 1: Write failing tests** in `mini_widget.rs` `#[cfg(test)] mod tests`:
  `nearest_corner_picks_top_right` (monitor 0,0,1920,1080; widget 1700,40,180,64; margin 16 -> `(1724, 16)`);
  `nearest_corner_picks_bottom_left` (widget at 20,1000 -> `(16, 1000)` i.e. `y = 1080-64-16`);
  `nearest_corner_on_monitor_with_negative_origin` (monitor -1920,0,1920,1080; widget -1900,10,180,64 -> `(-1904, 16)`);
  `ease_out_endpoints_and_monotonic` (0 -> 0, 1 -> 1, clamps -1 and 2, each step >= previous);
  `slide_steps_ends_exactly_on_target` (12 steps, last == target, length 12);
  `should_show_needs_both` (only `(true,true)` is true).
- [ ] **Step 2: Run** `cd backend/src-tauri && cargo test mini_widget` — Expected: FAIL (not defined).
- [ ] **Step 3: Implement** the five items above. Corner = compare the widget's center to the monitor's center on each axis.
- [ ] **Step 4: Run** `cargo test mini_widget` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(widget): corner and slide math for the minimized timer widget`

---

### Task 2: Widget page and countdown logic (frontend)

**Files:**
- Create: `frontend/src/shared/miniTimer.ts`, `frontend/src/shared/miniTimer.test.ts`, `frontend/mini.html`, `frontend/src/mini/main.tsx`, `frontend/src/mini/MiniTimer.tsx`, `frontend/src/mini/MiniTimer.module.css`, `frontend/src/mini/MiniTimer.test.tsx`
- Modify: `frontend/vite.config.ts` (multi-page input), `frontend/src/test/setup.ts` (global mock of `@tauri-apps/api/event` if not already mocked)

**Interfaces:**
- Produces in `miniTimer.ts`:
  `export const TIMER_STATE_EVENT = 'timer-state'`, `MINI_READY_EVENT = 'mini-ready'`, `TIMER_COMMAND_EVENT = 'timer-command'`;
  `export type TimerState = { status: 'idle' | 'running' | 'paused'; isBreak: boolean; wrapUp: boolean; endsAt: number; remainingMs: number }`;
  `export type TimerCommand = 'toggle' | 'reset'`;
  `export const secondsLeft = (state: TimerState, now: number): number` (running: `max(0, ceil((endsAt - now)/1000))`; otherwise `ceil(remainingMs/1000)`);
  `export const formatClock = (seconds: number): string` (`mm:ss`, minutes may exceed 59);
  `export const phaseText = (state: TimerState): string` ('Paused' | 'Break' | 'Wrap up' | 'Work'; same words as the main label; 'Ready' for idle).
- `MiniTimer` (default export): listens to `TIMER_STATE_EVENT`, emits `MINI_READY_EVENT` on mount, ticks locally every 250 ms while running, sets `document.documentElement.dataset.timer` to `work|break|paused` like the main page, renders time (drag region), phase label, play/pause button (`aria-label` "Start timer"/"Pause timer"), reset button (only when `paused`, `aria-label` "Reset timer"), restore button (`aria-label` "Open Growth Timer", calls `invoke('restore_main_window')`). Buttons emit `TIMER_COMMAND_EVENT` with `'toggle'` / `'reset'`.

- [ ] **Step 1: Write failing tests.** `miniTimer.test.ts`: `secondsLeft` running counts down from `endsAt` and never goes below 0; paused ignores `now` and uses `remainingMs` (so it stays frozen); `formatClock(3725)` is `'62:05'`, `formatClock(5)` is `'00:05'`; `phaseText` for each flag combination. `MiniTimer.test.tsx` (mock `@tauri-apps/api/event` and `core`): emits `mini-ready` on mount; after a `timer-state` running event shows `'25:00'`; reset button absent while running, present while paused; clicking play/pause emits `timer-command` `'toggle'`; clicking reset emits `'reset'`; clicking restore invokes `restore_main_window`.
- [ ] **Step 2: Run** `cd frontend && npx vitest run src/shared/miniTimer.test.ts src/mini` — Expected: FAIL.
- [ ] **Step 3: Implement** `miniTimer.ts` and `MiniTimer`. `mini/main.tsx` mirrors `src/main.tsx` (fonts, `tokens.css`, `index.css`, `initTheme()`, `ErrorBoundary`) and renders `MiniTimer`. `mini.html` mirrors `index.html` with the module `/src/mini/main.tsx`. In `vite.config.ts` add `build.rollupOptions.input = { main: 'index.html', mini: 'mini.html' }`. Use `data-tauri-drag-region` on the time element; use the existing Font Awesome icons already used by the main timer buttons.
- [ ] **Step 4: Run** the same vitest command — Expected: PASS. Then `npm run build` — Expected: succeeds and `dist/mini.html` exists.
- [ ] **Step 5: Commit** `feat(widget): minimized timer widget page`

---

### Task 3: Main window bridge (frontend)

**Files:**
- Create: `frontend/src/features/timer/hooks/useMiniTimerBridge.ts`, `frontend/src/features/timer/hooks/useMiniTimerBridge.test.ts`
- Modify: `frontend/src/features/timer/hooks/usePomodoroTimer.ts` (also return `phaseEndsAt: state.phaseEndsAt` and `remainingMs: state.remainingMs`), `frontend/src/features/timer/ui/CountdownTimer/CountdownTimer.tsx` (call the bridge)

**Interfaces:**
- Consumes: `TimerState`, `TimerCommand`, event names from Task 2.
- Produces: `useMiniTimerBridge(args: { status; isBreak; isWrapUp; phaseEndsAt: number; remainingMs: number; onCommand: (command: TimerCommand) => void }): void`. Emits `timer-state` (with `endsAt: phaseEndsAt`) in an effect keyed on `status, isBreak, isWrapUp, phaseEndsAt, remainingMs` only; answers `mini-ready` by emitting the latest state again; routes `timer-command` to `onCommand` (latest callback via ref); unlistens on unmount; swallows errors from `emit`/`listen` so the app still works outside Tauri.
- In `CountdownTimer`, `onCommand`: `'toggle'` -> `isActive ? stop() : start()`, `'reset'` -> `resetTimer()` (same functions the buttons use).

- [ ] **Step 1: Write failing tests** (`renderHook`, mocked `@tauri-apps/api/event`): emits once on mount with the given state; does NOT emit again on a re-render with identical values; emits again when `phaseEndsAt` changes with `status`/flags unchanged (keep-going case); a captured `mini-ready` handler re-emits the latest state (late-loading widget); `timer-command` `'toggle'` and `'reset'` reach `onCommand`; unmount calls the unlisten functions. Add one `CountdownTimer.test.tsx` case: a `timer-command` `'toggle'` calls the mocked `start` when idle and `stop` when active; `'reset'` calls `reset`.
- [ ] **Step 2: Run** `cd frontend && npx vitest run src/features/timer` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the hook, the two extra return fields, and the `CountdownTimer` wiring.
- [ ] **Step 4: Run** `npx vitest run` (full suite) and `npm run lint` — Expected: PASS, no new lint errors.
- [ ] **Step 5: Commit** `feat(widget): publish timer state and accept widget commands`

---

### Task 4: Widget window, show/hide, restore, lifetime (Rust)

**Files:**
- Modify: `backend/src-tauri/src/mini_widget.rs`, `backend/src-tauri/src/lib.rs`, `backend/src-tauri/src/commands/system_cmd.rs`
- Create: `backend/src-tauri/capabilities/mini.json`

**Interfaces:**
- Consumes: `should_show` from Task 1; event names from Task 2.
- Produces: `pub fn create(app: &tauri::AppHandle) -> tauri::Result<()>` (builds the hidden `mini` window with `WebviewUrl::App("mini.html".into())`, 180x64, `decorations(false)`, `always_on_top(true)`, `skip_taskbar(true)`, `resizable(false)`, `focusable(false)`, `visible(false)`, first position top-right of the primary monitor with the margin); `pub fn sync_visibility(app: &tauri::AppHandle)`; `#[tauri::command] pub fn restore_main_window(app: tauri::AppHandle)` in `system_cmd.rs` (show, unminimize, focus `main`); managed state `MiniState { timer_active: AtomicBool }`.
- `capabilities/mini.json`: `windows: ["mini"]`, permissions `core:event:default` and `core:window:allow-start-dragging`.

- [ ] **Step 1: Implement** `create`, called in `setup`; listen (`app.listen`) to `timer-state`, parse `{ "status": string }` into `MiniState.timer_active` (`status != "idle"`), then `sync_visibility`. Register `restore_main_window` in `generate_handler!`.
- [ ] **Step 2: Wire** `.on_window_event` on the builder: for label `main`, call `sync_visibility` on `Resized` and `Focused`; on `Destroyed` destroy the `mini` window.
- [ ] **Step 3: Run** `cargo check` and `cargo test` — Expected: compiles, existing tests PASS.
- [ ] **Step 4: Manual check** with `cd backend/src-tauri && cargo tauri dev`: start the timer, minimize -> widget appears top-right showing the time without taking focus from the app you were typing in; restore -> it hides; pause, reset from the widget, check it hides; play/pause and restore buttons work; **close the main window from the taskbar while minimized and confirm the process exits (Task Manager shows no `growth-timer.exe`)**.
- [ ] **Step 5: If buttons or dragging do not respond because of `focusable(false)`**, stop and report to the user before choosing another way to avoid stealing focus; do not guess.
- [ ] **Step 6: Commit** `feat(widget): show the timer widget while the app is minimized`

---

### Task 5: Drag settle and slide to corner (Rust)

**Files:**
- Modify: `backend/src-tauri/src/mini_widget.rs`, `docs/ARCHITECTURE.md`, `docs/superpowers/specs/2026-12-12-minimized-timer-widget-design.md`

**Interfaces:**
- Consumes: `nearest_corner`, `slide_steps` from Task 1; `MiniState`.
- Produces: `MiniState` gains `drag_generation: AtomicU64` and `sliding: AtomicBool`; the `mini` window's `on_window_event` handles `Moved`: ignore while `sliding`; otherwise bump `drag_generation`, spawn (`tauri::async_runtime::spawn`) a task that sleeps 250 ms, returns if the generation changed, else reads the window's current monitor (`current_monitor`) and outer position/size, computes `nearest_corner` (margin 16 logical px times `scale_factor`), sets `sliding`, applies `slide_steps(..., 12)` with ~16 ms between `set_position` calls (total ~200 ms), then clears `sliding`.

- [ ] **Step 1: Implement** as above. A grab during the ~200 ms slide is not cancelled (accepted deviation from the spec, the slide is short).
- [ ] **Step 2: Run** `cargo check && cargo test` — Expected: PASS.
- [ ] **Step 3: Manual check:** drag the widget to the middle of the screen and release -> after a short pause it slides to the nearest corner; release near each of the four corners; drag it onto a second monitor if available and confirm it snaps to that monitor's nearest corner; restore and minimize again -> it reappears in the same corner.
- [ ] **Step 4: Update docs:** add a short "Minimized widget" section to `docs/ARCHITECTURE.md` (window, events, who owns what) and remove the "grabbing the widget mid-slide cancels it" sentence from the spec.
- [ ] **Step 5: Commit** `feat(widget): slide the widget to the nearest corner after dragging`
