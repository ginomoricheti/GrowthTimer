use serde::{Deserialize, Serialize};

use crate::analytics::goal_pace::{goal_pace, GoalPace};

#[derive(Debug)]
pub struct GoalEntity {
    pub id: i32,
    pub title: String,
    pub id_project: i32,
    pub target_minutes: i32,
    pub completed_minutes: i32,
    pub is_completed: bool,
    pub created_at: String,
    pub updated_at: String,
    /// Local day, `YYYY-MM-DD`.
    pub due_date: Option<String>,
    /// Days from today to the due date (0 = today, negative = passed).
    pub days_until_due: Option<i32>,
    pub last_7_days_minutes: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalCreate {
    pub title: String,
    pub id_project: i32,
    pub target_minutes: i32,
    /// Optional deadline, `YYYY-MM-DD`; it cannot be in the past.
    pub due_date: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalUpdate {
    pub id: i32,
    pub title: String,
    pub target_minutes: i32,
    /// The deadline after the edit; `None` removes it.
    pub due_date: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalDTO {
    pub id: i32,
    pub title: String,
    pub target_minutes: i32,
    pub completed_minutes: i32,
    pub is_completed: bool,
    pub created_at: String,
    pub updated_at: String,
    pub due_date: Option<String>,
    /// The pace the deadline needs; only goals with a due date have one.
    pub pace: Option<GoalPace>,
}

impl From<GoalEntity> for GoalDTO {
    fn from(entity: GoalEntity) -> Self {
        let pace = entity.days_until_due.map(|days| {
            goal_pace(
                entity.target_minutes,
                entity.completed_minutes,
                entity.last_7_days_minutes,
                days,
            )
        });

        Self {
            id: entity.id,
            title: entity.title,
            target_minutes: entity.target_minutes,
            completed_minutes: entity.completed_minutes,
            is_completed: entity.is_completed,
            created_at: entity.created_at,
            updated_at: entity.updated_at,
            due_date: entity.due_date,
            pace,
        }
    }
}
