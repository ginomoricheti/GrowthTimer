use serde::Serialize;

/// What one project got done on one day.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityRow {
    /// Local calendar day, `YYYY-MM-DD`.
    pub date: String,
    pub id_project: i32,
    pub minutes: i64,
    pub sessions: i64,
}
