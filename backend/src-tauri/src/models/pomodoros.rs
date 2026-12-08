use serde::{Deserialize, Serialize};

use crate::models::tasks::TaskDTO;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PomodoroCreate {
    pub minutes: i32,
    pub id_project: i32,
    /// A session does not have to count towards a goal.
    pub id_goal: Option<i32>,
    pub id_task: i32,
}

#[derive(Debug, Serialize)]
pub struct PomodoroDTO {
    pub date: String,
    pub minutes: i32,
    pub project: String,
    pub task: TaskDTO,
}
