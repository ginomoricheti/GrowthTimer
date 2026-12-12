//! The small always-on-top window that shows the timer while the main window is
//! minimized. This part is the pure rules: where it snaps to, how it slides and
//! when it shows. The window itself is built on top of these.

/// A window or monitor rectangle in physical pixels.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// The corner of `monitor` a released widget lands in, as the top-left position that
/// puts it `margin` pixels from the edges. On each axis, a release faster than `min_speed`
/// (pixels per second) was a throw and goes the way it was thrown; otherwise the widget
/// takes the side it is closest to. So a throw along a row crosses to the other side of
/// the same row, and a diagonal one to the opposite corner.
pub fn target_corner(
    widget: Rect,
    monitor: Rect,
    margin: i32,
    velocity: (f64, f64),
    min_speed: f64,
) -> (i32, i32) {
    let towards_far_side = |speed: f64, center: i32, monitor_center: i32| {
        if speed.abs() >= min_speed {
            speed > 0.0
        } else {
            center >= monitor_center
        }
    };

    let x = if towards_far_side(
        velocity.0,
        widget.x + widget.width / 2,
        monitor.x + monitor.width / 2,
    ) {
        monitor.x + monitor.width - widget.width - margin
    } else {
        monitor.x + margin
    };
    let y = if towards_far_side(
        velocity.1,
        widget.y + widget.height / 2,
        monitor.y + monitor.height / 2,
    ) {
        monitor.y + monitor.height - widget.height - margin
    } else {
        monitor.y + margin
    };
    (x, y)
}

/// Pixels per second over recent `(seconds, x, y)` positions, oldest first.
/// Zero without two samples that differ in time.
pub fn release_velocity(samples: &[(f64, i32, i32)]) -> (f64, f64) {
    let (Some(first), Some(last)) = (samples.first(), samples.last()) else {
        return (0.0, 0.0);
    };
    let seconds = last.0 - first.0;
    if seconds <= 0.0 {
        return (0.0, 0.0);
    }
    (
        f64::from(last.1 - first.1) / seconds,
        f64::from(last.2 - first.2) / seconds,
    )
}

/// Quartic ease-out: quick to leave, then a long gentle settle. Input is clamped to 0..=1.
pub fn ease_out(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);
    1.0 - (1.0 - t).powi(4)
}

/// Where a slide from `from` to `to` is after `t` (0..=1) of its time. Driven by the
/// clock rather than by frame counts, so a late frame costs a bigger step, not a slower slide.
pub fn slide_position(from: (i32, i32), to: (i32, i32), t: f64) -> (i32, i32) {
    let progress = ease_out(t);
    let lerp = |a: i32, b: i32| a + (f64::from(b - a) * progress).round() as i32;
    (lerp(from.0, to.0), lerp(from.1, to.1))
}

/// Whether a drag is over: the moment the button is released where that can be read,
/// otherwise once the pointer has been quiet for [`SETTLE`].
pub fn drag_finished(button_down: Option<bool>, quiet_for: Duration) -> bool {
    match button_down {
        Some(down) => !down,
        None => quiet_for >= SETTLE,
    }
}

/// The widget is only useful while the app is out of sight and there is a timer to watch.
pub fn should_show(main_minimized: bool, timer_active: bool) -> bool {
    main_minimized && timer_active
}

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use crate::utils::system;
use tauri::{AppHandle, Listener, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

const MAIN_LABEL: &str = "main";
const LABEL: &str = "mini";
const WIDTH: f64 = 200.0;
const HEIGHT: f64 = 64.0;
/// Gap to the screen edges, in logical pixels.
const MARGIN: f64 = 16.0;
/// Where the mouse button cannot be read, a drag counts as finished after this much quiet.
const SETTLE: Duration = Duration::from_millis(250);
/// How often the mouse button is looked at while waiting for the drop.
const POLL: Duration = Duration::from_millis(8);
const SLIDE: Duration = Duration::from_millis(450);
/// Only the last moments of a drag say how it was let go of.
const VELOCITY_WINDOW: Duration = Duration::from_millis(100);
/// Release speed, in logical pixels per second, from which a drag counts as a throw.
const THROW_SPEED: f64 = 500.0;
/// Pause between position updates; the position itself comes from the clock.
const FRAME: Duration = Duration::from_millis(4);

/// What the widget needs to know that only the main window can say.
#[derive(Default)]
pub struct MiniState {
    /// The timer is running or paused (not idle), as last reported by the main window.
    timer_active: AtomicBool,
    /// Bumped on every move, so the settle wait can tell the drag went on.
    drag_generation: AtomicU64,
    /// A settle wait is already running.
    settling: AtomicBool,
    /// The widget is moving by itself; its own moves are not drags.
    sliding: AtomicBool,
    /// Where the widget was and when, over the last moments of a drag.
    recent_moves: Mutex<Vec<(Instant, i32, i32)>>,
}

#[derive(serde::Deserialize)]
struct TimerStatus {
    status: String,
}

/// Builds the widget window, hidden. It is shown by [`sync_visibility`] while the
/// main window is minimized.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
    app.manage(MiniState::default());

    let widget = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("mini.html".into()))
        .title("Growth Timer")
        .inner_size(WIDTH, HEIGHT)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        // Showing it must not take the keyboard away from the app being worked in.
        .focusable(false)
        .visible(false)
        .build()?;

    if let Some(monitor) = app.primary_monitor()? {
        let area = monitor.work_area();
        let margin = (MARGIN * monitor.scale_factor()).round() as i32;
        let width = widget.outer_size()?.width as i32;
        widget.set_position(tauri::PhysicalPosition::new(
            area.position.x + area.size.width as i32 - width - margin,
            area.position.y + margin,
        ))?;
    }

    let handle = app.clone();
    widget.on_window_event(move |event| {
        if let WindowEvent::Moved(position) = event {
            on_widget_moved(&handle, (position.x, position.y));
        }
    });

    // The main window reports the timer when it changes; it is the only source of truth.
    let handle = app.clone();
    app.listen_any("timer-state", move |event| {
        let Ok(timer) = serde_json::from_str::<TimerStatus>(event.payload()) else {
            return;
        };
        if let Some(state) = handle.try_state::<MiniState>() {
            state
                .timer_active
                .store(timer.status != "idle", Ordering::Relaxed);
        }
        sync_visibility(&handle);
    });

    Ok(())
}

/// A move is either the user dragging or the widget sliding. The moment the drag ends
/// (the button is released), the widget slides to the nearest corner.
fn on_widget_moved(app: &AppHandle, (x, y): (i32, i32)) {
    let Some(state) = app.try_state::<MiniState>() else {
        return;
    };
    if state.sliding.load(Ordering::Relaxed) {
        return;
    }
    if let Ok(mut moves) = state.recent_moves.lock() {
        let now = Instant::now();
        moves.retain(|(at, _, _)| now.duration_since(*at) <= VELOCITY_WINDOW);
        moves.push((now, x, y));
    }
    state.drag_generation.fetch_add(1, Ordering::Relaxed);
    // One waiting thread per drag, not one per move event.
    if state.settling.swap(true, Ordering::Relaxed) {
        return;
    }

    let app = app.clone();
    std::thread::spawn(move || {
        let Some(state) = app.try_state::<MiniState>() else {
            return;
        };
        loop {
            wait_for_drop(&state);
            slide_to_nearest_corner(&app, &state);
            // Grabbed again during the slide: that drag needs its own landing.
            if system::pointer_button_down() != Some(true) {
                break;
            }
        }
        state.settling.store(false, Ordering::Relaxed);
    });
}

/// How fast the widget was moving when it was let go, from the last moments of the drag.
fn release_velocity_of(state: &MiniState) -> (f64, f64) {
    let Ok(mut moves) = state.recent_moves.lock() else {
        return (0.0, 0.0);
    };
    let now = Instant::now();
    moves.retain(|(at, _, _)| now.duration_since(*at) <= VELOCITY_WINDOW);
    let samples: Vec<(f64, i32, i32)> = moves
        .iter()
        .map(|&(at, x, y)| (at.duration_since(moves[0].0).as_secs_f64(), x, y))
        .collect();
    moves.clear();
    release_velocity(&samples)
}

fn wait_for_drop(state: &MiniState) {
    let mut generation = state.drag_generation.load(Ordering::Relaxed);
    let mut last_move = Instant::now();
    loop {
        std::thread::sleep(POLL);
        let now = state.drag_generation.load(Ordering::Relaxed);
        if now != generation {
            generation = now;
            last_move = Instant::now();
        }
        if drag_finished(system::pointer_button_down(), last_move.elapsed()) {
            return;
        }
    }
}

fn slide_to_nearest_corner(app: &AppHandle, state: &MiniState) {
    let Some(widget) = app.get_webview_window(LABEL) else {
        return;
    };
    let (Ok(position), Ok(size), Ok(Some(monitor))) = (
        widget.outer_position(),
        widget.outer_size(),
        widget.current_monitor(),
    ) else {
        return;
    };

    let area = monitor.work_area();
    let scale = monitor.scale_factor();
    let from = (position.x, position.y);
    let to = target_corner(
        Rect {
            x: position.x,
            y: position.y,
            width: size.width as i32,
            height: size.height as i32,
        },
        Rect {
            x: area.position.x,
            y: area.position.y,
            width: area.size.width as i32,
            height: area.size.height as i32,
        },
        (MARGIN * scale).round() as i32,
        release_velocity_of(state),
        THROW_SPEED * scale,
    );
    if from == to {
        return;
    }

    state.sliding.store(true, Ordering::Relaxed);
    let started = Instant::now();
    loop {
        let t = (started.elapsed().as_secs_f64() / SLIDE.as_secs_f64()).min(1.0);
        let (x, y) = slide_position(from, to, t);
        let _ = widget.set_position(tauri::PhysicalPosition::new(x, y));
        if t >= 1.0 {
            break;
        }
        std::thread::sleep(FRAME);
    }
    // The last move events of the slide arrive a moment late; they are not a drag either.
    std::thread::sleep(Duration::from_millis(50));
    state.sliding.store(false, Ordering::Relaxed);
}

/// Shows the widget while the main window is minimized and there is a timer to
/// watch, hides it otherwise. Decided here, not in the page, so a throttled
/// webview cannot delay it.
pub fn sync_visibility(app: &AppHandle) {
    let (Some(main), Some(widget), Some(state)) = (
        app.get_webview_window(MAIN_LABEL),
        app.get_webview_window(LABEL),
        app.try_state::<MiniState>(),
    ) else {
        return;
    };

    let minimized = main.is_minimized().unwrap_or(false);
    let active = state.timer_active.load(Ordering::Relaxed);
    let result = if should_show(minimized, active) {
        widget.show()
    } else {
        widget.hide()
    };
    if let Err(error) = result {
        log::warn!("Could not update the timer widget: {error}");
    }
}

/// Brings the main window back from wherever it is.
pub fn restore_main_window(app: &AppHandle) {
    let Some(main) = app.get_webview_window(MAIN_LABEL) else {
        return;
    };
    for result in [main.show(), main.unminimize(), main.set_focus()] {
        if let Err(error) = result {
            log::warn!("Could not restore the main window: {error}");
        }
    }
    sync_visibility(app);
}

/// Follows the main window: the widget appears as it is minimized and goes when
/// it comes back. Closing the main window takes the widget with it, since a
/// hidden window would keep the process alive.
pub fn handle_window_event(window: &tauri::Window, event: &WindowEvent) {
    if window.label() != MAIN_LABEL {
        return;
    }
    match event {
        WindowEvent::Resized(_) | WindowEvent::Focused(_) => sync_visibility(window.app_handle()),
        WindowEvent::Destroyed => {
            if let Some(widget) = window.app_handle().get_webview_window(LABEL) {
                let _ = widget.destroy();
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MONITOR: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
    };

    /// A release at rest: the corner nearest to where the widget is.
    fn nearest_corner(widget: Rect, monitor: Rect, margin: i32) -> (i32, i32) {
        target_corner(widget, monitor, margin, (0.0, 0.0), f64::INFINITY)
    }

    #[test]
    fn nearest_corner_picks_top_right() {
        let widget = Rect {
            x: 1700,
            y: 40,
            width: 180,
            height: 64,
        };
        assert_eq!(nearest_corner(widget, MONITOR, 16), (1724, 16));
    }

    #[test]
    fn nearest_corner_picks_bottom_left() {
        let widget = Rect {
            x: 20,
            y: 1000,
            width: 180,
            height: 64,
        };
        assert_eq!(nearest_corner(widget, MONITOR, 16), (16, 1000));
    }

    #[test]
    fn nearest_corner_on_monitor_with_negative_origin() {
        let monitor = Rect {
            x: -1920,
            y: 0,
            width: 1920,
            height: 1080,
        };
        let widget = Rect {
            x: -1900,
            y: 10,
            width: 180,
            height: 64,
        };
        assert_eq!(nearest_corner(widget, monitor, 16), (-1904, 16));
    }

    const WIDGET_AT_TOP_LEFT: Rect = Rect {
        x: 16,
        y: 16,
        width: 200,
        height: 64,
    };

    #[test]
    fn a_horizontal_throw_crosses_to_the_other_side_on_the_same_row() {
        assert_eq!(
            target_corner(WIDGET_AT_TOP_LEFT, MONITOR, 16, (2000.0, 0.0), 500.0),
            (1704, 16)
        );
    }

    #[test]
    fn a_diagonal_throw_goes_to_the_opposite_corner() {
        assert_eq!(
            target_corner(WIDGET_AT_TOP_LEFT, MONITOR, 16, (1500.0, 1500.0), 500.0),
            (1704, 1000)
        );
    }

    #[test]
    fn a_throw_towards_where_it_already_is_changes_nothing() {
        assert_eq!(
            target_corner(WIDGET_AT_TOP_LEFT, MONITOR, 16, (-2000.0, -2000.0), 500.0),
            (16, 16)
        );
    }

    #[test]
    fn a_slow_release_is_not_a_throw() {
        // Released near the left edge, drifting right slowly: it lands on the nearest corner.
        assert_eq!(
            target_corner(WIDGET_AT_TOP_LEFT, MONITOR, 16, (300.0, 0.0), 500.0),
            (16, 16)
        );
    }

    #[test]
    fn release_velocity_is_distance_over_time_across_the_samples() {
        let samples = [(0.00, 0, 0), (0.05, 50, 10), (0.10, 100, 20)];
        assert_eq!(release_velocity(&samples), (1000.0, 200.0));
    }

    #[test]
    fn release_velocity_needs_two_samples_that_differ_in_time() {
        assert_eq!(release_velocity(&[]), (0.0, 0.0));
        assert_eq!(release_velocity(&[(0.0, 5, 5)]), (0.0, 0.0));
        assert_eq!(release_velocity(&[(0.2, 0, 0), (0.2, 90, 90)]), (0.0, 0.0));
    }

    #[test]
    fn ease_out_endpoints_and_monotonic() {
        assert_eq!(ease_out(0.0), 0.0);
        assert_eq!(ease_out(1.0), 1.0);
        assert_eq!(ease_out(-1.0), 0.0);
        assert_eq!(ease_out(2.0), 1.0);
        let mut previous = 0.0;
        for step in 0..=20 {
            let value = ease_out(step as f64 / 20.0);
            assert!(value >= previous, "ease_out went backwards at step {step}");
            previous = value;
        }
    }

    #[test]
    fn slide_position_starts_at_origin_and_ends_exactly_on_target() {
        assert_eq!(slide_position((100, 500), (1724, 16), 0.0), (100, 500));
        assert_eq!(slide_position((100, 500), (1724, 16), 1.0), (1724, 16));
        assert_eq!(slide_position((100, 500), (1724, 16), 3.0), (1724, 16));
    }

    #[test]
    fn slide_position_moves_steadily_towards_the_target() {
        let mut previous = 0;
        for frame in 0..=40 {
            let (x, _) = slide_position((0, 0), (1000, 0), f64::from(frame) / 40.0);
            assert!((0..=1000).contains(&x));
            assert!(x >= previous, "went backwards at frame {frame}");
            previous = x;
        }
        // Eased out: it covers most of the distance before the halfway point in time.
        assert!(slide_position((0, 0), (1000, 0), 0.5).0 > 800);
    }

    #[test]
    fn drag_ends_the_moment_the_mouse_button_is_released() {
        assert!(!drag_finished(Some(true), Duration::from_secs(10)));
        assert!(drag_finished(Some(false), Duration::ZERO));
    }

    #[test]
    fn without_button_state_a_drag_ends_after_a_quiet_moment() {
        assert!(!drag_finished(None, Duration::from_millis(100)));
        assert!(drag_finished(None, SETTLE));
    }

    #[test]
    fn should_show_needs_both() {
        assert!(should_show(true, true));
        assert!(!should_show(true, false));
        assert!(!should_show(false, true));
        assert!(!should_show(false, false));
    }
}
