use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::intentions::{IntentionDTO, IntentionStatus};
use crate::services::intention_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_intentions(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<IntentionDTO>, AppError> {
    intention_service::fetch_open_intentions(&mut *lock_db(&db)?)
}

#[tauri::command]
pub fn create_intention(
    db: State<'_, Arc<Mutex<Database>>>,
    text: String,
) -> Result<IntentionDTO, AppError> {
    intention_service::insert_intention(&mut *lock_db(&db)?, &text)
}

#[tauri::command]
pub fn set_intention_status(
    db: State<'_, Arc<Mutex<Database>>>,
    intention_id: i32,
    status: IntentionStatus,
) -> Result<(), AppError> {
    intention_service::set_intention_status(&mut *lock_db(&db)?, intention_id, status)
}

#[tauri::command]
pub fn carry_over_intention(
    db: State<'_, Arc<Mutex<Database>>>,
    intention_id: i32,
) -> Result<(), AppError> {
    intention_service::carry_over_intention(&mut *lock_db(&db)?, intention_id)
}
