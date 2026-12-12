use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::thoughts::{ThoughtDTO, ThoughtStatus};
use crate::services::thought_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_open_thoughts(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<ThoughtDTO>, AppError> {
    thought_service::fetch_open_thoughts(&mut *lock_db(&db)?)
}

#[tauri::command]
pub fn create_thought(
    db: State<'_, Arc<Mutex<Database>>>,
    text: String,
) -> Result<ThoughtDTO, AppError> {
    thought_service::insert_thought(&mut *lock_db(&db)?, &text)
}

#[tauri::command]
pub fn set_thought_status(
    db: State<'_, Arc<Mutex<Database>>>,
    thought_id: i32,
    status: ThoughtStatus,
) -> Result<(), AppError> {
    thought_service::set_thought_status(&mut *lock_db(&db)?, thought_id, status)
}
