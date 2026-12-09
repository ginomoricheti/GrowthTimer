use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSummaryItem {
    pub id: i32,
    pub project_name: String,
    pub color: Option<String>,
    pub total_minutes: i64,
    pub unique_tasks: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CategorySummaryItem {
    pub id: i32,
    pub category_name: String,
    pub color: String,
    pub total_minutes: i64,
    pub unique_tasks: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskSummaryItem {
    pub id: i32,
    pub task_name: String,
    pub color: Option<String>,
    pub total_minutes: i64,
    pub unique_projects: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryReport {
    pub by_project: Vec<ProjectSummaryItem>,
    pub by_category: Vec<CategorySummaryItem>,
    pub by_task: Vec<TaskSummaryItem>,
}
