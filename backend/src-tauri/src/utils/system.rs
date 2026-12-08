use windows::core::HSTRING;
use windows::Win32::System::Power::SetThreadExecutionState;
use windows::Win32::System::Power::{ES_CONTINUOUS, ES_SYSTEM_REQUIRED};
use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

/// Native modal error box. Release builds have no console
/// (`windows_subsystem = "windows"`), so startup failures must be shown here.
pub fn show_fatal_error(message: &str) {
    unsafe {
        MessageBoxW(
            None,
            &HSTRING::from(message),
            &HSTRING::from("Growth Timer"),
            MB_OK | MB_ICONERROR,
        );
    }
}

pub fn prevent_sleep() {
    unsafe {
        SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED);
    }
}

pub fn allow_sleep() {
    unsafe {
        SetThreadExecutionState(ES_CONTINUOUS);
    }
}
