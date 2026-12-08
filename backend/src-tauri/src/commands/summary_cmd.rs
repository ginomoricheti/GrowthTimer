use crate::analytics::summary_report;
use crate::db::Database;
use crate::models::summary::SummaryReport;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_summary_report(db: State<'_, Arc<Mutex<Database>>>) -> Result<SummaryReport, String> {
    let mut db = db.lock().map_err(|_| "Failed to lock DB")?;
    summary_report::generate_summary_report(&mut db)
        .map_err(|e| format!("Failed to generate report: {}", e))
}
