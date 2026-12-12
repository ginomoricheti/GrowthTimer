use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::analytics::focus_report;
use crate::services::data_transfer::{self, ExportFormat};
use crate::services::focus_markdown;
use serde::Serialize;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

// The file is always picked here, with the OS dialog, and never passed in from
// the frontend: the webview can ask for an export, not choose where to write.
// The dialogs block, so these are async (they run off the main thread).

fn save_dialog(app: &AppHandle, file_name: &str, label: &str, extension: &str) -> Option<PathBuf> {
    app.dialog()
        .file()
        .set_file_name(file_name)
        .add_filter(label, &[extension])
        .blocking_save_file()
        .and_then(|path| path.into_path().ok())
}

fn display(path: PathBuf) -> String {
    path.to_string_lossy().into_owned()
}

/// Exports every session. Returns where it was saved, or `None` if the user cancelled.
#[tauri::command]
pub async fn export_sessions(
    app: AppHandle,
    db: State<'_, Arc<Mutex<Database>>>,
    format: ExportFormat,
) -> Result<Option<String>, AppError> {
    let file_name = {
        let mut db = lock_db(&db)?;
        data_transfer::dated_file_name(db.get_conn(), "growthtimer-sessions", format.extension())?
    };
    let label = match format {
        ExportFormat::Csv => "CSV",
        ExportFormat::Json => "JSON",
    };
    let Some(path) = save_dialog(&app, &file_name, label, format.extension()) else {
        return Ok(None);
    };

    let bytes = {
        let mut db = lock_db(&db)?;
        data_transfer::export_sessions(db.get_conn(), format)?
    };
    data_transfer::write_atomic(&path, &bytes)?;

    Ok(Some(display(path)))
}

/// Exports the focus report of a period as a Markdown document. Returns where it was
/// saved, or `None` if the user cancelled.
#[tauri::command]
pub async fn export_focus_markdown(
    app: AppHandle,
    db: State<'_, Arc<Mutex<Database>>>,
    from: String,
    to: String,
) -> Result<Option<String>, AppError> {
    // Building the report validates the dates, so they are safe to put in the file name.
    let markdown = {
        let mut db = lock_db(&db)?;
        focus_markdown::render(&focus_report::fetch_focus_report(&mut db, &from, &to)?)
    };
    let file_name = format!("growthtimer-focus-{from}-to-{to}.md");
    let Some(path) = save_dialog(&app, &file_name, "Markdown", "md") else {
        return Ok(None);
    };
    data_transfer::write_atomic(&path, markdown.as_bytes())?;

    Ok(Some(display(path)))
}

/// Saves a full copy of the database. Returns where, or `None` if the user cancelled.
#[tauri::command]
pub async fn backup_database(
    app: AppHandle,
    db: State<'_, Arc<Mutex<Database>>>,
) -> Result<Option<String>, AppError> {
    let file_name = {
        let mut db = lock_db(&db)?;
        data_transfer::dated_file_name(db.get_conn(), "growthtimer-backup", "db")?
    };
    let Some(path) = save_dialog(&app, &file_name, "Growth Timer backup", "db") else {
        return Ok(None);
    };

    let mut db = lock_db(&db)?;
    data_transfer::snapshot_to(db.get_conn(), &path)?;

    Ok(Some(display(path)))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreOutcome {
    /// Where the data that was replaced was kept.
    pub safety_copy: String,
}

/// Replaces all data with a backup the user picks. `None` if they cancelled.
#[tauri::command]
pub async fn restore_database(
    app: AppHandle,
    db: State<'_, Arc<Mutex<Database>>>,
) -> Result<Option<RestoreOutcome>, AppError> {
    let Some(source) = app
        .dialog()
        .file()
        .add_filter("Growth Timer backup", &["db", "bak"])
        .blocking_pick_file()
        .and_then(|path| path.into_path().ok())
    else {
        return Ok(None);
    };

    let mut db = lock_db(&db)?;
    let safety_copy = data_transfer::safety_copy_path(db.get_conn())?;
    data_transfer::restore_from(&mut db, &source, &safety_copy)?;

    Ok(Some(RestoreOutcome {
        safety_copy: display(safety_copy),
    }))
}
