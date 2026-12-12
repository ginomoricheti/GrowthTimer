//! Tells the user a phase is over even when the window cannot. The timer lives in
//! the web view, whose timers are throttled while the window is minimized or hidden,
//! so the end of a phase is also scheduled here, where a sleep is not throttled.
//! At the due time the main window is told (it plays the alarm) and, if it is out of
//! focus, the operating system shows a notification.

use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

const MAIN_LABEL: &str = "main";
/// Sent to the main window when the scheduled phase end arrives.
const PHASE_DUE_EVENT: &str = "phase-due";

/// A phase end to announce: when, and what the notification says.
#[derive(Debug, PartialEq, Eq)]
pub struct Alert {
    due: Instant,
    title: String,
    body: String,
}

enum Command {
    Schedule(Alert),
    Cancel,
}

/// Handle to the worker thread; managed by the app.
pub struct PhaseAlerts(Sender<Command>);

/// Holds at most one alert, the latest scheduled, and hands it to `fire` once it is due.
/// Scheduling replaces the pending alert; cancelling drops it. Returns when every
/// sender is gone.
fn run(commands: Receiver<Command>, mut fire: impl FnMut(Alert)) {
    let mut pending: Option<Alert> = None;
    loop {
        let received = match &pending {
            Some(alert) => {
                commands.recv_timeout(alert.due.saturating_duration_since(Instant::now()))
            }
            None => commands.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match received {
            Ok(Command::Schedule(alert)) => pending = Some(alert),
            Ok(Command::Cancel) => pending = None,
            Err(RecvTimeoutError::Timeout) => {
                if let Some(alert) = pending.take() {
                    fire(alert);
                }
            }
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

/// Starts the worker and registers its handle in the app state.
pub fn start(app: &AppHandle) {
    let (sender, commands) = mpsc::channel();
    app.manage(PhaseAlerts(sender));

    let app = app.clone();
    std::thread::spawn(move || run(commands, |alert| announce(&app, alert)));
}

fn announce(app: &AppHandle, alert: Alert) {
    let Some(main) = app.get_webview_window(MAIN_LABEL) else {
        return;
    };
    if let Err(error) = main.emit(PHASE_DUE_EVENT, ()) {
        log::warn!("Could not tell the window the phase is over: {error}");
    }
    // In front of the user's eyes the alarm is enough.
    if main.is_focused().unwrap_or(false) {
        return;
    }
    if let Err(error) = app
        .notification()
        .builder()
        .title(alert.title)
        .body(alert.body)
        .show()
    {
        log::warn!("Could not show the notification: {error}");
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

/// Announces the end of the running phase at `ends_at_ms` (Unix time, ms), replacing
/// whatever was scheduled before.
#[tauri::command]
pub fn schedule_phase_alert(
    alerts: tauri::State<PhaseAlerts>,
    ends_at_ms: u64,
    title: String,
    body: String,
) {
    let alert = Alert {
        due: Instant::now() + Duration::from_millis(ends_at_ms.saturating_sub(now_ms())),
        title,
        body,
    };
    let _ = alerts.0.send(Command::Schedule(alert));
}

/// The timer stopped or was reset: nothing is due any more.
#[tauri::command]
pub fn cancel_phase_alert(alerts: tauri::State<PhaseAlerts>) {
    let _ = alerts.0.send(Command::Cancel);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    /// Runs the worker on a thread and collects the titles of what it fired.
    fn worker() -> (Sender<Command>, Arc<Mutex<Vec<String>>>) {
        let (sender, commands) = mpsc::channel();
        let fired = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&fired);
        std::thread::spawn(move || run(commands, |alert| sink.lock().unwrap().push(alert.title)));
        (sender, fired)
    }

    fn alert_in(millis: u64, title: &str) -> Command {
        Command::Schedule(Alert {
            due: Instant::now() + Duration::from_millis(millis),
            title: title.to_string(),
            body: String::new(),
        })
    }

    fn wait(millis: u64) {
        std::thread::sleep(Duration::from_millis(millis));
    }

    #[test]
    fn fires_once_when_due() {
        let (sender, fired) = worker();
        sender.send(alert_in(20, "work over")).unwrap();

        wait(150);

        assert_eq!(*fired.lock().unwrap(), ["work over"]);
    }

    #[test]
    fn does_not_fire_before_it_is_due() {
        let (sender, fired) = worker();
        sender.send(alert_in(60_000, "later")).unwrap();

        wait(50);

        assert!(fired.lock().unwrap().is_empty());
    }

    #[test]
    fn a_cancelled_alert_never_fires() {
        let (sender, fired) = worker();
        sender.send(alert_in(40, "cancelled")).unwrap();
        sender.send(Command::Cancel).unwrap();

        wait(150);

        assert!(fired.lock().unwrap().is_empty());
    }

    #[test]
    fn a_new_alert_replaces_the_pending_one() {
        let (sender, fired) = worker();
        sender.send(alert_in(40, "old")).unwrap();
        sender.send(alert_in(60, "new")).unwrap();

        wait(200);

        assert_eq!(*fired.lock().unwrap(), ["new"]);
    }

    #[test]
    fn an_alert_already_due_fires_at_once() {
        let (sender, fired) = worker();
        sender.send(alert_in(0, "late")).unwrap();

        wait(100);

        assert_eq!(*fired.lock().unwrap(), ["late"]);
    }
}
