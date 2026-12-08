use serde::{Deserialize, Serialize};

use crate::models::{
    goals::GoalDTO,
    pomodoros::PomodoroDTO
};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectCreate {
    pub name: String,
    pub id_category: i32,
    pub color: String,
}


#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectDTO {
    pub id: i32,
    pub name: String,
    pub category_name: String,
    pub goals: Vec<GoalDTO>,
    pub pomodoro_records: Vec<PomodoroDTO>,
    pub total_time_minutes: i32,
    pub created_at: String,
    pub updated_at: String,
    pub color: String,
}
