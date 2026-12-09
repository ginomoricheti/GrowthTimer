use super::lock_db;
use crate::analytics::{activity, summary_report};
use crate::db::Database;
use crate::error::AppError;
use crate::models::activity::ActivityRow;
use crate::models::summary::SummaryReport;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
/// Totals per project, category and task; `from` / `to` (`YYYY-MM-DD`, included) limit them to a period.
pub fn get_summary_report(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<SummaryReport, AppError> {
    summary_report::generate_summary_report(&mut *lock_db(&db)?, from.as_deref(), to.as_deref())
}

/// Minutes and sessions per day and project in a period (`YYYY-MM-DD`, included).
#[tauri::command]
pub fn get_activity(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<ActivityRow>, AppError> {
    activity::fetch_activity(&mut *lock_db(&db)?, from.as_deref(), to.as_deref())
}
