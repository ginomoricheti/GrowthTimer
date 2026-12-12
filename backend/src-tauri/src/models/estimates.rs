use serde::Serialize;

/// How a project or category's estimates compare with what the sessions took.
/// The ratio (`actual / estimated`) is left to the caller: it also decides how
/// many samples are enough to show it.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EstimateAccuracyItem {
    pub id: i32,
    pub name: String,
    /// Sessions that had an estimate.
    pub samples: i64,
    pub estimated_minutes: i64,
    pub actual_minutes: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EstimateAccuracy {
    pub by_project: Vec<EstimateAccuracyItem>,
    pub by_category: Vec<EstimateAccuracyItem>,
}
