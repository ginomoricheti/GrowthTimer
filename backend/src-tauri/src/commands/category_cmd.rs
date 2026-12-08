use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::categories::CategoryDTO;
use crate::services::category_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_categories(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<CategoryDTO>, AppError> {
    category_service::fetch_all_categories(&mut *lock_db(&db)?)
}
