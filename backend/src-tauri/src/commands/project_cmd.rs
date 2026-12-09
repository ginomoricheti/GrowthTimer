use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::projects::{ProjectCreate, ProjectDTO, ProjectUpdate};
use crate::services::project_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn get_projects(db: State<'_, Arc<Mutex<Database>>>) -> Result<Vec<ProjectDTO>, AppError> {
    project_service::fetch_all_projects(&mut *lock_db(&db)?)
}

#[tauri::command]
pub fn create_project(
    db: State<'_, Arc<Mutex<Database>>>,
    project: ProjectCreate,
) -> Result<ProjectDTO, AppError> {
    project_service::insert_project(&mut *lock_db(&db)?, &project)
}

#[tauri::command]
pub fn update_project(
    db: State<'_, Arc<Mutex<Database>>>,
    project: ProjectUpdate,
) -> Result<(), AppError> {
    project_service::update_project(&mut *lock_db(&db)?, &project)
}

#[tauri::command]
pub fn set_project_archived(
    db: State<'_, Arc<Mutex<Database>>>,
    project_id: i32,
    archived: bool,
) -> Result<(), AppError> {
    project_service::set_project_archived(&mut *lock_db(&db)?, project_id, archived)
}

#[tauri::command]
pub fn delete_project(
    db: State<'_, Arc<Mutex<Database>>>,
    project_id: i32,
) -> Result<(), AppError> {
    project_service::delete_project(&mut *lock_db(&db)?, project_id)
}
