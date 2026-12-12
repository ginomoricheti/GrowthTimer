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
    /// What the session got done; optional, short.
    pub note: Option<String>,
    /// Thoughts parked while the session ran; they now belong to it.
    #[serde(default)]
    pub thought_ids: Vec<i32>,
    /// How long the user expected the block to take, in minutes.
    pub estimated_minutes: Option<i32>,
    /// When the block really started, local time `YYYY-MM-DD HH:MM:SS`. Left out, it is
    /// taken as the end minus the minutes worked.
    pub started_at: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PomodoroUpdate {
    pub id: i32,
    pub minutes: i32,
    pub id_project: i32,
    pub id_goal: Option<i32>,
    pub id_task: i32,
    pub note: Option<String>,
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
    pub note: Option<String>,
    pub estimated_minutes: Option<i32>,
}

/// One session of a task that has a note, for the task's timeline.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TaskNoteDTO {
    pub id: i32,
    /// Local time, `YYYY-MM-DD HH:MM:SS`.
    pub date: String,
    pub minutes: i32,
    pub project: String,
    pub note: String,
}
