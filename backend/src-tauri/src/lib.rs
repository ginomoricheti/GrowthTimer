mod analytics;
mod commands;
mod config;
mod db;
mod error;
mod mini_widget;
mod models;
mod phase_alert;
mod services;
mod shortcuts;
mod timer_control;
mod tray;
mod utils;

use config::{backup_db, get_db_path, restrict_to_owner};
use db::migrations;
use db::Database;
use std::sync::{Arc, Mutex};
use tauri::Manager;

/// Opens (and prepares) the on-disk database. Never falls back to an
/// in-memory DB: that would silently lose everything the user logs.
fn init_database(app: &tauri::App) -> Result<Database, String> {
    let db_path = get_db_path(app.handle())?;
    log::info!("DB Route: {}", db_path.display());

    let is_existing_db = db_path.exists();
    let mut database = Database::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Could not open the database at {}: {e}", db_path.display()))?;

    let conn = database.get_conn();
    let version = migrations::current_version(conn)?;
    if is_existing_db && version < migrations::LATEST_VERSION {
        backup_db(&db_path, version)?;
    }
    migrations::migrate(conn)?;
    restrict_to_owner(&db_path);

    Ok(database)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Registered first, as the plugin requires. Opening the app again brings the
    // running window forward instead of starting a second one.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

    builder
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(shortcuts::plugin())
        .on_window_event(mini_widget::handle_window_event)
        .invoke_handler(tauri::generate_handler![
            commands::get_categories,
            commands::get_tasks,
            commands::create_task,
            commands::get_pomodoros,
            commands::get_task_notes,
            commands::get_projects,
            commands::create_project,
            commands::create_goal,
            commands::create_pomodoro,
            commands::update_project,
            commands::set_project_archived,
            commands::delete_project,
            commands::update_goal,
            commands::close_goal,
            commands::reopen_goal,
            commands::delete_goal,
            commands::update_pomodoro,
            commands::delete_pomodoro,
            commands::get_summary_report,
            commands::get_intelligences,
            commands::set_project_intelligences,
            commands::get_intelligence_summary,
            commands::get_intelligence_summary_by_project,
            commands::get_activity,
            commands::get_estimate_accuracy,
            commands::get_time_of_day,
            commands::get_focus_report,
            commands::export_focus_markdown,
            commands::export_sessions,
            commands::backup_database,
            commands::restore_database,
            commands::prevent_sleep,
            commands::allow_sleep,
            commands::restore_main_window,
            shortcuts::set_global_shortcut,
            commands::get_open_thoughts,
            commands::create_thought,
            commands::set_thought_status,
            commands::get_intentions,
            commands::create_intention,
            commands::set_intention_status,
            commands::carry_over_intention,
            phase_alert::schedule_phase_alert,
            phase_alert::cancel_phase_alert,
        ])
        .setup(|app| {
            log::info!("Running app...");

            let database = init_database(app).unwrap_or_else(|message| {
                log::error!("{message}");
                utils::system::show_fatal_error(&format!(
                    "Growth Timer could not start.\n\n{message}"
                ));
                std::process::exit(1)
            });

            app.manage(Arc::new(Mutex::new(database)));

            app.manage(shortcuts::Current::default());
            phase_alert::start(app.handle());

            // A nicety, like the widget: the app works the same without a tray icon.
            #[cfg(desktop)]
            if let Err(error) = tray::create(app.handle()) {
                log::warn!("Could not create the tray icon: {error}");
            }

            // A nicety: the app works the same without the widget.
            if let Err(error) = mini_widget::create(app.handle()) {
                log::warn!("Could not create the timer widget: {error}");
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Error running the app");
}
