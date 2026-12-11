use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::pomodoros::{PomodoroCreate, PomodoroDTO, PomodoroUpdate, TaskNoteDTO};
use crate::services::pomodoro_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_pomodoros(
    db: State<'_, Arc<Mutex<Database>>>,
    year: i32,
) -> Result<Vec<PomodoroDTO>, AppError> {
    pomodoro_service::fetch_pomodoros_of_year(&mut *lock_db(&db)?, year)
}

#[tauri::command]
pub fn get_task_notes(
    db: State<'_, Arc<Mutex<Database>>>,
    task_id: i32,
) -> Result<Vec<TaskNoteDTO>, AppError> {
    pomodoro_service::fetch_task_notes(&mut *lock_db(&db)?, task_id)
}

#[tauri::command]
pub fn create_pomodoro(
    db: State<'_, Arc<Mutex<Database>>>,
    pomodoro: PomodoroCreate,
) -> Result<(), AppError> {
    pomodoro_service::insert_pomodoro(&mut *lock_db(&db)?, &pomodoro)
}

#[tauri::command]
pub fn update_pomodoro(
    db: State<'_, Arc<Mutex<Database>>>,
    pomodoro: PomodoroUpdate,
) -> Result<(), AppError> {
    pomodoro_service::update_pomodoro(&mut *lock_db(&db)?, &pomodoro)
}

#[tauri::command]
pub fn delete_pomodoro(
    db: State<'_, Arc<Mutex<Database>>>,
    pomodoro_id: i32,
) -> Result<(), AppError> {
    pomodoro_service::delete_pomodoro(&mut *lock_db(&db)?, pomodoro_id)
}
