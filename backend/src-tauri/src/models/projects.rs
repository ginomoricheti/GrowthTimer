use serde::{Deserialize, Serialize};

use crate::models::goals::GoalDTO;
use crate::models::intelligences::IntelligenceWeight;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectCreate {
    pub name: String,
    pub id_category: i32,
    pub color: String,
    /// Left out, the project starts with the defaults of its category.
    #[serde(default)]
    pub intelligences: Option<Vec<IntelligenceWeight>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectUpdate {
    pub id: i32,
    pub name: String,
    pub id_category: i32,
    pub color: String,
    /// Left out, the project keeps the intelligences it has.
    #[serde(default)]
    pub intelligences: Option<Vec<IntelligenceWeight>>,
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
    /// The intelligences this skill works, the main one first.
    pub intelligences: Vec<IntelligenceWeight>,
    pub total_time_minutes: i32,
    pub created_at: String,
    pub updated_at: String,
    pub color: Option<String>,
}
