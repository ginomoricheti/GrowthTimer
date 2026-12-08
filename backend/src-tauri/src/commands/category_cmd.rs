use crate::db::Database;
use crate::models::categories::CategoryDTO;
use crate::services::category_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_categories(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<CategoryDTO>, String> {
    let mut db = db.lock().map_err(|_| "Error locking DB")?;
    category_service::fetch_all_categories(&mut db)
}
