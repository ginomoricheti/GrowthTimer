use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::tasks::TaskDTO;
use crate::services::task_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_tasks(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<TaskDTO>, AppError> {
    task_service::fetch_all_tasks(&mut *lock_db(&db)?)
}
