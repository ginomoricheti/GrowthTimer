//! A global shortcut that starts or pauses the timer from any app. It is registered here,
//! not from the web view, so a combination that another app already owns is reported as
//! a plain error and the chosen one is kept in one place.

use std::sync::Mutex;
use tauri::{AppHandle, State, Wry};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::error::AppError;
use crate::timer_control::{self, TimerCommand};

/// The plugin: a press of the registered shortcut toggles the timer.
pub fn plugin() -> tauri::plugin::TauriPlugin<Wry> {
    tauri_plugin_global_shortcut::Builder::<Wry>::new()
        .with_handler(|app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                timer_control::send(app, TimerCommand::Toggle);
            }
        })
        .build()
}

/// The shortcut that is registered now, if any.
#[derive(Default)]
pub struct Current(Mutex<Option<Shortcut>>);

/// A shortcut as the plugin writes them (`Ctrl+Alt+P`), valid for taking over a key
/// combination system-wide: it needs Ctrl, Alt or Cmd/Super besides the key, or typing
/// that key would stop working in every other app.
pub fn parse(accelerator: &str) -> Result<Shortcut, AppError> {
    let shortcut: Shortcut = accelerator.trim().parse().map_err(|_| {
        AppError::Validation("That is not a valid shortcut. Press the keys you want to use.".into())
    })?;
    if !shortcut
        .mods
        .intersects(Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER)
    {
        return Err(AppError::Validation(
            "Use Ctrl, Alt or Cmd together with a key, so the key keeps working in other apps."
                .into(),
        ));
    }
    Ok(shortcut)
}

/// Replaces the registered shortcut with `accelerator` (`None` or blank turns it off). The new
/// one is registered before the old one is let go, so if another app owns it the previous
/// shortcut stays.
pub fn set(app: &AppHandle, current: &Current, accelerator: Option<&str>) -> Result<(), AppError> {
    let wanted = accelerator
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .map(parse)
        .transpose()?;
    let mut slot = current.0.lock().map_err(|_| {
        AppError::Internal("The shortcut is unavailable (internal lock error).".into())
    })?;
    if slot.map(|shortcut| shortcut.id) == wanted.map(|shortcut| shortcut.id) {
        return Ok(());
    }

    let shortcuts = app.global_shortcut();
    if let Some(shortcut) = wanted {
        shortcuts.register(shortcut).map_err(|error| {
            log::warn!("Could not register the global shortcut: {error}");
            AppError::Validation(
                "Another app is already using that combination. Choose a different one.".into(),
            )
        })?;
    }
    if let Some(previous) = slot.take() {
        if let Err(error) = shortcuts.unregister(previous) {
            log::warn!("Could not release the previous global shortcut: {error}");
        }
    }
    *slot = wanted;
    Ok(())
}

/// Sets, changes or removes the global shortcut that toggles the timer.
#[tauri::command]
pub fn set_global_shortcut(
    app: AppHandle,
    current: State<Current>,
    accelerator: Option<String>,
) -> Result<(), AppError> {
    set(&app, &current, accelerator.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri_plugin_global_shortcut::Code;

    #[test]
    fn a_modifier_and_a_key_is_a_shortcut() {
        let shortcut = parse("Ctrl+Alt+P").unwrap();

        assert_eq!(shortcut.key, Code::KeyP);
        assert!(shortcut.mods.contains(Modifiers::CONTROL | Modifiers::ALT));
    }

    #[test]
    fn it_reads_what_the_settings_field_writes() {
        for accelerator in [
            "Ctrl+Alt+P",
            "Ctrl+Shift+F5",
            "Alt+Space",
            "Super+Up",
            "Ctrl+Alt+7",
            "  Ctrl+Alt+P  ",
            "Ctrl+Alt+Left",
            "Ctrl+Alt+Down",
            "Ctrl+Alt+Home",
            "Ctrl+Alt+End",
            "Ctrl+Alt+PageUp",
            "Ctrl+Alt+PageDown",
            "Ctrl+Alt+Insert",
            "Ctrl+Alt+Delete",
            "Ctrl+Alt+F24",
        ] {
            assert!(parse(accelerator).is_ok(), "{accelerator}");
        }
    }

    #[test]
    fn a_key_alone_or_with_only_shift_would_take_it_from_every_app() {
        for accelerator in ["P", "F5", "Shift+P", "Space"] {
            assert!(
                matches!(parse(accelerator), Err(AppError::Validation(m)) if m.contains("Ctrl, Alt or Cmd")),
                "{accelerator}"
            );
        }
    }

    #[test]
    fn nonsense_is_not_a_shortcut() {
        for accelerator in ["", "Ctrl+", "Ctrl+Alt", "Ctrl+Nope", "P+Ctrl", "Ctrl+P+Q"] {
            assert!(
                matches!(parse(accelerator), Err(AppError::Validation(_))),
                "{accelerator:?}"
            );
        }
    }

    #[test]
    fn the_same_combination_written_differently_is_the_same_shortcut() {
        assert_eq!(
            parse("Ctrl+Alt+P").unwrap().id,
            parse("alt+control+p").unwrap().id
        );
    }
}
