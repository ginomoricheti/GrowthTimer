# Timer widget while the app is minimized

## Intent
The user works in other apps and wants to glance at the remaining time without
restoring Growth Timer. When the main window is minimized, a small always-on-top
widget shows the time and the phase.

## Goals
- Widget appears when the main window is minimized and the timer is running or paused.
- Widget disappears when the main window is restored (or the timer is reset).
- Time is accurate to the second and keeps counting while the main window is minimized.
- Play/pause and reset buttons on the widget drive the real timer.
- A restore button, or a click on the clock, brings the main window back and focuses it.
- The widget can be dragged; the moment it is released it slides to the nearest corner of the screen it is on.
- Throwing it works: a fast release goes the way it was thrown, from one corner to another.
- Minimizing keeps its normal OS meaning (no window morphing, no flicker).

## Non-goals (this version)
- Remembering the corner across restarts, resizing, transparency settings.
- Tray icon (#59), global shortcuts (#60), end-of-phase notification (#55).

## Approaches
- **A. Morph the main window** into a compact always-on-top box (#61 style): no state sync, but the OS minimize cannot be intercepted, so it flickers and minimize changes meaning. Rejected.
- **B. Second small window** (chosen by the user): minimize stays a real minimize; needs a second page, a capability and a small event channel in both directions.
- Tray / taskbar title: visible only on hover, not glanceable. Rejected.

## Design (approach B)
- **Window:** `mini`, created hidden at startup from Rust: ~200x64, no decorations, always on top,
  not in the taskbar, does not steal focus, first placed at the top-right of the primary monitor.
  Loads its own page `mini.html` (Vite becomes multi-page; one extra entry, no router).
- **Show/hide:** Rust listens to the main window's resize events and shows the widget when
  `is_minimized()` is true, hides it otherwise. Done in Rust so a throttled webview cannot delay it.
  Only while the timer is not idle (the frontend reports it, see below).
- **Timer state:** the main window emits one `timer-state` event only when something changes
  (start, pause, phase flip, reset), carrying `status`, `isBreak`, `wrapUp`, `phaseEndsAt`, `remainingMs`.
  No per-second traffic. The widget counts down locally from `phaseEndsAt` (wall clock, same as the real timer).
  On mount the widget emits `mini-ready` and the main window answers with the current state.
- **Buttons:** the timer lives in the main window, so the widget only sends a `timer-command`
  event (`toggle` or `reset`) and the main window runs its existing start / stop / reset. The widget
  then updates from the next `timer-state`. A restore button calls a Rust command
  `restore_main_window` (show, unminimize, focus). The clock area is both: a click restores the app, and pressing then moving more than a few pixels
  starts a native window drag (`startDragging`). The window's own drag region cannot do both, since it swallows the click.
- **Drag and snap:** native window dragging (`data-tauri-drag-region`). Rust watches the widget's
  move events and, the moment the mouse button is released (read from the OS on Windows; elsewhere, after
  ~250 ms without moves), slides it to the corner of the current monitor
  (with a margin) nearest to the widget's center. The corner is chosen per axis: a release faster than ~500 logical px/s (over the last 100 ms of the
  drag) goes the way it was thrown, a slower one takes the nearest side, so a horizontal throw crosses to
  the other side of the same row and a diagonal one to the opposite corner. The slide is ~450 ms with a quartic ease-out, done in Rust
  as position updates driven by the clock, not by frame counts (a native window cannot be animated with CSS),
  so a late frame costs a bigger step rather than a slower slide. Moves caused by the
  slide itself are ignored; grabbing the widget during the slide does not cancel it. The hidden
  widget keeps its corner for the rest of the session.
- **Lifetime:** when the main window is destroyed the widget is destroyed too; a hidden
  widget must not keep the process alive.
- **Capabilities:** a second capability file for the `mini` window with only what it needs (events).
- **Look:** reuses existing tokens and the work / break / paused colors; time large, phase label small.

## My calls (correct any)
- First corner top-right; only visible while running or paused (an idle "50:00" is noise).
- Buttons: one play/pause toggle, reset (shown only while paused, so a misclick cannot throw away a running
  session), and restore. Reset does what the main Reset button does today, which discards the
  unsaved time of the session in progress.
- Wrap-up shows as "Wrap up", break as "Break", like the main label.

## Left to the builder
Exact sizes, margin, CSS, event names, and tests (timer-state emission, widget countdown, Rust show/hide helper).
