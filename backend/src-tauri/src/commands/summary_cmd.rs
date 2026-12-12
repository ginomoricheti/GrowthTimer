use super::lock_db;
use crate::analytics::{activity, estimate_accuracy, focus_report, summary_report, time_of_day};
use crate::db::Database;
use crate::error::AppError;
use crate::models::activity::{ActivityRow, TimeOfDayCell};
use crate::models::estimates::EstimateAccuracy;
use crate::models::focus::FocusReport;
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

/// Estimated against actual minutes per project and category, over the sessions that had an
/// estimate, in a period (`YYYY-MM-DD`, included).
#[tauri::command]
pub fn get_estimate_accuracy(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<EstimateAccuracy, AppError> {
    estimate_accuracy::fetch_estimate_accuracy(&mut *lock_db(&db)?, from.as_deref(), to.as_deref())
}

/// Minutes and sessions per weekday and hour of the day in a period (`YYYY-MM-DD`, included).
#[tauri::command]
pub fn get_time_of_day(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<TimeOfDayCell>, AppError> {
    time_of_day::fetch_time_of_day(&mut *lock_db(&db)?, from.as_deref(), to.as_deref())
}

/// What was worked on in a period of at most a month (`YYYY-MM-DD`, included), compared with
/// the period of the same length before it.
#[tauri::command]
pub fn get_focus_report(
    db: State<'_, Arc<Mutex<Database>>>,
    from: String,
    to: String,
) -> Result<FocusReport, AppError> {
    focus_report::fetch_focus_report(&mut *lock_db(&db)?, &from, &to)
}
