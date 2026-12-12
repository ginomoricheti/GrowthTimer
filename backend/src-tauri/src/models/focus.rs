use serde::Serialize;

/// One project, category or task in a focus report: its minutes in the period and in the
/// period of the same length right before it.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FocusItem {
    pub id: i32,
    pub name: String,
    pub minutes: i64,
    pub previous_minutes: i64,
}

/// One session of the report, as it is read in the day's list.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FocusSession {
    /// Local time the block started, `HH:MM`.
    pub time: String,
    pub project: String,
    pub task: String,
    pub minutes: i32,
    pub estimated_minutes: Option<i32>,
    pub note: Option<String>,
    /// Thoughts parked during the session, not counting those let go of.
    pub thoughts: Vec<String>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FocusDay {
    /// Local calendar day, `YYYY-MM-DD`.
    pub date: String,
    pub minutes: i64,
    pub sessions: Vec<FocusSession>,
}

/// What the user focused on over a period, compared with the one before it.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FocusReport {
    pub from: String,
    pub to: String,
    pub previous_from: String,
    pub previous_to: String,
    pub total_minutes: i64,
    pub previous_total_minutes: i64,
    pub session_count: i64,
    /// Most minutes first; what had none in the period is left out.
    pub by_project: Vec<FocusItem>,
    pub by_category: Vec<FocusItem>,
    pub by_task: Vec<FocusItem>,
    /// Oldest day first; days without sessions have no entry.
    pub days: Vec<FocusDay>,
}
