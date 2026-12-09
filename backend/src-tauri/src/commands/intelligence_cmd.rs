use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::intelligences::{
    IntelligenceCatalog, IntelligenceProjectItem, IntelligenceSummaryItem, IntelligenceWeight,
};
use crate::services::intelligence_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_intelligences(
    db: State<'_, Arc<Mutex<Database>>>,
) -> Result<IntelligenceCatalog, AppError> {
    intelligence_service::fetch_catalog(&mut *lock_db(&db)?)
}

#[tauri::command]
pub fn set_project_intelligences(
    db: State<'_, Arc<Mutex<Database>>>,
    project_id: i32,
    intelligences: Vec<IntelligenceWeight>,
) -> Result<(), AppError> {
    intelligence_service::set_project_intelligences(&mut *lock_db(&db)?, project_id, &intelligences)
}

/// Minutes per intelligence; `from` / `to` (`YYYY-MM-DD`, included) limit it to a period.
#[tauri::command]
pub fn get_intelligence_summary(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<IntelligenceSummaryItem>, AppError> {
    intelligence_service::fetch_summary(&mut *lock_db(&db)?, from.as_deref(), to.as_deref())
}

/// Minutes per project and intelligence, for drawing each project inside the radar.
#[tauri::command]
pub fn get_intelligence_summary_by_project(
    db: State<'_, Arc<Mutex<Database>>>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<IntelligenceProjectItem>, AppError> {
    intelligence_service::fetch_summary_by_project(
        &mut *lock_db(&db)?,
        from.as_deref(),
        to.as_deref(),
    )
}
