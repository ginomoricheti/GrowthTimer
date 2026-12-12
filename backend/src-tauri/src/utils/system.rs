//! Operating-system integration. Windows has the real thing; everywhere else
//! the calls degrade gracefully so the crate builds and tests on Linux/macOS.

#[cfg(windows)]
mod platform {
    use windows::core::HSTRING;
    use windows::Win32::System::Power::SetThreadExecutionState;
    use windows::Win32::System::Power::{ES_CONTINUOUS, ES_SYSTEM_REQUIRED};
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VIRTUAL_KEY, VK_LBUTTON, VK_RBUTTON,
    };
    use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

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

    /// `GetAsyncKeyState` reports the physical buttons, whatever they are mapped to,
    /// so with swapped buttons the one that drags is the right one: look at both.
    pub fn pointer_button_down() -> Option<bool> {
        let pressed =
            |key: VIRTUAL_KEY| unsafe { GetAsyncKeyState(i32::from(key.0)) } as u16 & 0x8000 != 0;
        Some(pressed(VK_LBUTTON) || pressed(VK_RBUTTON))
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn show_fatal_error(message: &str) {
        // A terminal is the normal place to look on Linux/macOS.
        eprintln!("Growth Timer: {message}");
    }

    // Keeping the machine awake needs a desktop-specific API (logind or the
    // XDG inhibit portal on Linux, IOKit on macOS); until then the timer
    // simply runs without holding off sleep.
    pub fn prevent_sleep() {}

    pub fn allow_sleep() {}

    pub fn pointer_button_down() -> Option<bool> {
        None
    }
}

/// Shows a startup failure to the user. Release builds on Windows have no
/// console (`windows_subsystem = "windows"`), so it is a native modal box.
pub fn show_fatal_error(message: &str) {
    platform::show_fatal_error(message);
}

/// Asks the OS not to sleep while a session runs. A no-op off Windows.
pub fn prevent_sleep() {
    platform::prevent_sleep();
}

/// Lets the OS sleep again.
pub fn allow_sleep() {
    platform::allow_sleep();
}

/// Whether a mouse button is held down right now, or `None` where it cannot be
/// asked (the caller then has to infer it, e.g. from the pointer going quiet).
pub fn pointer_button_down() -> Option<bool> {
    platform::pointer_button_down()
}
