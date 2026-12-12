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

/// What was worked in one hour of one weekday, over a period.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TimeOfDayCell {
    /// 0 is Monday, 6 is Sunday.
    pub weekday: i32,
    /// Hour the sessions started in, 0 to 23, local time.
    pub hour: i32,
    pub minutes: i64,
    pub sessions: i64,
}
