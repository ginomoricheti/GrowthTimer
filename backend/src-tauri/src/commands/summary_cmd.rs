use super::lock_db;
use crate::analytics::summary_report;
use crate::db::Database;
use crate::error::AppError;
use crate::models::summary::SummaryReport;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_summary_report(db: State<'_, Arc<Mutex<Database>>>) -> Result<SummaryReport, AppError> {
    summary_report::generate_summary_report(&mut *lock_db(&db)?)
}
