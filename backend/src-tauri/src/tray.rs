//! The system tray icon: the time left in its tooltip and a menu to start, pause or reset
//! the timer without bringing the window forward. The timer itself lives in the main
//! window; the tray follows the `timer-state` it already publishes for the minimized widget
//! and counts the clock by itself in between, and sends commands back.

use serde::Deserialize;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Listener, Manager, Wry};

use crate::mini_widget::restore_main_window;
use crate::timer_control::{self, TimerCommand};

const TRAY_ID: &str = "growth-timer";
const MAIN_LABEL: &str = "main";
const APP_NAME: &str = "Growth Timer";
/// How often the clock in the tooltip is looked at; the text only changes once a second.
const REFRESH: Duration = Duration::from_millis(250);

/// The timer as the main window publishes it (`TimerState` in `shared/miniTimer.ts`).
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TimerSnapshot {
    pub status: String,
    pub is_break: bool,
    pub wrap_up: bool,
    pub overtime: bool,
    /// Running: Unix ms at which the phase ends (in overtime, when it began).
    pub ends_at: f64,
    /// Idle or paused: ms left (in overtime, how much has elapsed).
    pub remaining_ms: f64,
}

impl TimerSnapshot {
    fn is(&self, status: &str) -> bool {
        self.status == status
    }

    /// Seconds to show: what is left, or how long the overtime has lasted.
    pub fn seconds(&self, now_ms: f64) -> u64 {
        let ms = match (self.overtime, self.is("running")) {
            (true, true) => now_ms - self.ends_at,
            (true, false) => self.remaining_ms,
            (false, true) => self.ends_at - now_ms,
            (false, false) => self.remaining_ms,
        };
        let seconds = if self.overtime {
            (ms / 1000.0).floor()
        } else {
            (ms / 1000.0).ceil()
        };
        seconds.max(0.0) as u64
    }

    /// The same words the timer uses for its phase.
    pub fn phase(&self) -> &'static str {
        if self.is("idle") || self.status.is_empty() {
            "Ready"
        } else if self.is("paused") {
            "Paused"
        } else if self.is_break {
            "Break"
        } else if self.overtime {
            "Overtime"
        } else if self.wrap_up {
            "Wrap up"
        } else {
            "Work"
        }
    }

    /// `mm:ss`, with a `+` for overtime; minutes keep counting past 59.
    pub fn clock(&self, now_ms: f64) -> String {
        let seconds = self.seconds(now_ms);
        format!(
            "{}{:02}:{:02}",
            if self.overtime { "+" } else { "" },
            seconds / 60,
            seconds % 60
        )
    }

    /// What the tooltip says: the app's name while nothing is going on.
    pub fn tooltip(&self, now_ms: f64) -> String {
        if self.is("idle") || self.status.is_empty() {
            APP_NAME.to_string()
        } else {
            format!("{} · {}", self.phase(), self.clock(now_ms))
        }
    }

    /// The first menu line: the phase and the clock, or what the timer is waiting for.
    pub fn headline(&self, now_ms: f64) -> String {
        if self.is("idle") || self.status.is_empty() {
            "Ready to start".to_string()
        } else {
            self.tooltip(now_ms)
        }
    }

    /// What the start/pause entry does right now.
    pub fn toggle_label(&self) -> &'static str {
        match self.status.as_str() {
            "running" => "Pause",
            "paused" => "Resume",
            _ => "Start",
        }
    }

    /// Reset is for a timer that is stopped partway; a running one is paused first.
    pub fn can_reset(&self) -> bool {
        self.is("paused")
    }
}

/// What is currently shown, so that only a change is sent to the operating system.
#[derive(Debug, Default, PartialEq)]
struct Shown {
    tooltip: String,
    headline: String,
    toggle: &'static str,
    can_reset: bool,
}

struct Tray {
    headline: MenuItem<Wry>,
    toggle: MenuItem<Wry>,
    reset: MenuItem<Wry>,
    snapshot: Mutex<TimerSnapshot>,
    shown: Mutex<Shown>,
}

fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0.0, |elapsed| elapsed.as_millis() as f64)
}

/// Builds the tray icon and keeps it up to date. Where there is no tray (a Linux desktop
/// without one) the error is only logged: the app works the same without it.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let headline = MenuItem::with_id(app, "headline", "Ready to start", false, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", "Start", true, None::<&str>)?;
    let reset = MenuItem::with_id(app, "reset", "Reset", false, None::<&str>)?;
    let show = MenuItem::with_id(app, "show", format!("Show {APP_NAME}"), true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &headline,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &reset,
            &PredefinedMenuItem::separator(app)?,
            &show,
            &quit,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip(APP_NAME)
        .menu(&menu)
        // The left click opens the app; the menu is for the right one.
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle" => timer_control::send(app, TimerCommand::Toggle),
            "reset" => timer_control::send(app, TimerCommand::Reset),
            "show" => restore_main_window(app),
            "quit" => quit_app(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                restore_main_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;

    app.manage(Tray {
        headline,
        toggle,
        reset,
        snapshot: Mutex::new(TimerSnapshot::default()),
        shown: Mutex::new(Shown::default()),
    });

    let handle = app.clone();
    app.listen_any("timer-state", move |event| {
        let Ok(snapshot) = serde_json::from_str::<TimerSnapshot>(event.payload()) else {
            return;
        };
        if let Some(tray) = handle.try_state::<Tray>() {
            if let Ok(mut current) = tray.snapshot.lock() {
                *current = snapshot;
            }
        }
        refresh(&handle);
    });

    // The window publishes the state when it changes, not every second.
    let handle = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(REFRESH);
        refresh(&handle);
    });

    refresh(app);
    Ok(())
}

fn refresh(app: &AppHandle) {
    let Some(tray) = app.try_state::<Tray>() else {
        return;
    };
    let (Ok(snapshot), Ok(mut shown)) = (tray.snapshot.lock(), tray.shown.lock()) else {
        return;
    };
    let now = now_ms();
    let next = Shown {
        tooltip: snapshot.tooltip(now),
        headline: snapshot.headline(now),
        toggle: snapshot.toggle_label(),
        can_reset: snapshot.can_reset(),
    };
    if *shown == next {
        return;
    }

    if next.tooltip != shown.tooltip {
        if let Some(icon) = app.tray_by_id(TRAY_ID) {
            let _ = icon.set_tooltip(Some(&next.tooltip));
        }
    }
    if next.headline != shown.headline {
        let _ = tray.headline.set_text(&next.headline);
    }
    if next.toggle != shown.toggle {
        let _ = tray.toggle.set_text(next.toggle);
    }
    if next.can_reset != shown.can_reset {
        let _ = tray.reset.set_enabled(next.can_reset);
    }
    *shown = next;
}

/// Closing goes through the window's own close request, so work that is not saved yet is
/// asked about, as with the close button, instead of being thrown away.
fn quit_app(app: &AppHandle) {
    restore_main_window(app);
    if let Some(main) = app.get_webview_window(MAIN_LABEL) {
        if let Err(error) = main.close() {
            log::warn!("Could not close the main window: {error}");
        }
    } else {
        app.exit(0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snapshot(json: &str) -> TimerSnapshot {
        serde_json::from_str(json).unwrap()
    }

    fn running(ends_at: u64) -> TimerSnapshot {
        snapshot(&format!(
            r#"{{"status":"running","isBreak":false,"wrapUp":false,"overtime":false,"endsAt":{ends_at},"remainingMs":0}}"#
        ))
    }

    #[test]
    fn it_reads_what_the_window_publishes() {
        let timer = snapshot(
            r#"{"status":"paused","isBreak":true,"wrapUp":false,"overtime":false,"endsAt":1700000000000,"remainingMs":90500}"#,
        );

        assert_eq!(timer.status, "paused");
        assert!(timer.is_break);
        assert_eq!(timer.remaining_ms, 90_500.0);
    }

    #[test]
    fn a_running_timer_counts_down_to_the_end_of_the_phase() {
        let timer = running(100_000);

        assert_eq!(timer.seconds(40_000.0), 60);
        assert_eq!(timer.seconds(40_001.0), 60);
        assert_eq!(timer.seconds(99_001.0), 1);
        assert_eq!(timer.seconds(100_000.0), 0);
        assert_eq!(timer.seconds(250_000.0), 0, "never below zero");
    }

    #[test]
    fn a_paused_timer_shows_what_was_left_whatever_the_clock_says() {
        let timer = snapshot(r#"{"status":"paused","remainingMs":90500}"#);

        assert_eq!(timer.seconds(0.0), 91);
        assert_eq!(timer.seconds(999_999.0), 91);
    }

    #[test]
    fn overtime_counts_up_from_when_it_began() {
        let timer = snapshot(r#"{"status":"running","overtime":true,"endsAt":100000}"#);

        assert_eq!(timer.seconds(165_900.0), 65);
        assert_eq!(timer.clock(165_900.0), "+01:05");
        assert_eq!(timer.phase(), "Overtime");

        let paused = snapshot(r#"{"status":"paused","overtime":true,"remainingMs":90900}"#);
        assert_eq!(paused.seconds(0.0), 90);
        assert_eq!(paused.phase(), "Paused");
    }

    #[test]
    fn the_phase_has_the_same_words_as_the_timer() {
        let phase = |json: &str| snapshot(json).phase();

        assert_eq!(phase(r#"{"status":"idle"}"#), "Ready");
        assert_eq!(phase(r#"{"status":"paused"}"#), "Paused");
        assert_eq!(phase(r#"{"status":"running","isBreak":true}"#), "Break");
        assert_eq!(phase(r#"{"status":"running","wrapUp":true}"#), "Wrap up");
        assert_eq!(phase(r#"{"status":"running"}"#), "Work");
        assert_eq!(TimerSnapshot::default().phase(), "Ready");
    }

    #[test]
    fn the_clock_pads_and_lets_minutes_pass_59() {
        assert_eq!(running(5_000).clock(0.0), "00:05");
        assert_eq!(running(3_725_000).clock(0.0), "62:05");
    }

    #[test]
    fn the_tooltip_names_the_app_until_there_is_a_timer_to_show() {
        assert_eq!(TimerSnapshot::default().tooltip(0.0), "Growth Timer");
        assert_eq!(
            snapshot(r#"{"status":"idle"}"#).tooltip(0.0),
            "Growth Timer"
        );
        assert_eq!(running(1_500_000).tooltip(0.0), "Work · 25:00");
        assert_eq!(
            snapshot(r#"{"status":"paused","isBreak":true,"remainingMs":300000}"#).tooltip(0.0),
            "Paused · 05:00"
        );
    }

    #[test]
    fn the_menu_headline_says_what_the_timer_waits_for_when_idle() {
        assert_eq!(TimerSnapshot::default().headline(0.0), "Ready to start");
        assert_eq!(running(60_000).headline(0.0), "Work · 01:00");
    }

    #[test]
    fn the_toggle_entry_says_what_it_will_do() {
        let label = |status: &str| snapshot(&format!(r#"{{"status":"{status}"}}"#)).toggle_label();

        assert_eq!(label("idle"), "Start");
        assert_eq!(label("running"), "Pause");
        assert_eq!(label("paused"), "Resume");
        assert_eq!(TimerSnapshot::default().toggle_label(), "Start");
    }

    #[test]
    fn only_a_paused_timer_can_be_reset_from_the_menu() {
        let can = |status: &str| snapshot(&format!(r#"{{"status":"{status}"}}"#)).can_reset();

        assert!(can("paused"));
        assert!(!can("running"));
        assert!(!can("idle"));
    }
}
