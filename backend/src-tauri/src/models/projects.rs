use serde::{Deserialize, Serialize};

use crate::models::goals::GoalDTO;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectCreate {
    pub name: String,
    pub id_category: i32,
    pub color: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectUpdate {
    pub id: i32,
    pub name: String,
    pub id_category: i32,
    pub color: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectDTO {
    pub id: i32,
    pub name: String,
    pub id_category: i32,
    pub category_name: String,
    pub archived: bool,
    pub goals: Vec<GoalDTO>,
    pub total_time_minutes: i32,
    pub created_at: String,
    pub updated_at: String,
    pub color: Option<String>,
}
