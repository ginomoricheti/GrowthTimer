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

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PomodoroUpdate {
    pub id: i32,
    pub minutes: i32,
    pub id_project: i32,
    pub id_goal: Option<i32>,
    pub id_task: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PomodoroDTO {
    pub id: i32,
    pub date: String,
    pub minutes: i32,
    pub project_id: i32,
    pub project: String,
    pub goal_id: Option<i32>,
    pub task: TaskDTO,
}
