use super::lock_db;
use crate::db::Database;
use crate::error::AppError;
use crate::models::goals::{GoalCreate, GoalDTO, GoalUpdate};
use crate::services::goal_service;
use std::sync::{Arc, Mutex};
use tauri::State;

#[tauri::command]
pub fn create_goal(
    db: State<'_, Arc<Mutex<Database>>>,
    goal: GoalCreate,
) -> Result<GoalDTO, AppError> {
    goal_service::insert_goal(&mut *lock_db(&db)?, &goal)
}

#[tauri::command]
pub fn update_goal(db: State<'_, Arc<Mutex<Database>>>, goal: GoalUpdate) -> Result<(), AppError> {
    goal_service::update_goal(&mut *lock_db(&db)?, &goal)
}

#[tauri::command]
pub fn delete_goal(db: State<'_, Arc<Mutex<Database>>>, goal_id: i32) -> Result<(), AppError> {
    goal_service::delete_goal(&mut *lock_db(&db)?, goal_id)
}
