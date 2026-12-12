//! Driving the timer from outside its window (the tray, a global shortcut). The timer
//! lives in the main window, so what is sent is the same command the minimized widget
//! sends: the window runs the code of its own buttons.

use tauri::{AppHandle, Emitter};

const MAIN_LABEL: &str = "main";
/// What the window listens to; see `TIMER_COMMAND_EVENT` in `shared/miniTimer.ts`.
const TIMER_COMMAND_EVENT: &str = "timer-command";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TimerCommand {
    /// Start, pause or resume, whichever the timer can do.
    Toggle,
    Reset,
}

impl TimerCommand {
    /// The value of `TimerCommand` in `shared/miniTimer.ts`.
    pub fn as_str(self) -> &'static str {
        match self {
            TimerCommand::Toggle => "toggle",
            TimerCommand::Reset => "reset",
        }
    }
}

pub fn send(app: &AppHandle, command: TimerCommand) {
    if let Err(error) = app.emit_to(MAIN_LABEL, TIMER_COMMAND_EVENT, command.as_str()) {
        log::warn!("Could not send the timer command: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_commands_are_the_words_the_window_understands() {
        assert_eq!(TimerCommand::Toggle.as_str(), "toggle");
        assert_eq!(TimerCommand::Reset.as_str(), "reset");
    }
}
