use crate::db::Database;
use crate::models::tasks::TaskDTO;
use crate::services::task_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_tasks(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<TaskDTO>, String> {
    let mut db = db.lock().map_err(|_| "Error locking DB")?;
    task_service::fetch_all_tasks(&mut db)
}
