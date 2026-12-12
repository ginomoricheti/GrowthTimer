use crate::utils::system;

#[tauri::command]
pub fn prevent_sleep() {
    system::prevent_sleep();
}

#[tauri::command]
pub fn allow_sleep() {
    system::allow_sleep();
}

/// The widget shown while the app is minimized brings the window back with this.
#[tauri::command]
pub fn restore_main_window(app: tauri::AppHandle) {
    crate::mini_widget::restore_main_window(&app);
}
