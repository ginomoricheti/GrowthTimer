use serde::{Deserialize, Serialize};

/// One of Gardner's intelligences. A fixed catalogue: the user does not edit it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntelligenceDTO {
    pub id: i32,
    pub key: String,
    pub name: String,
    pub color: String,
}

/// How much of a project's time counts towards an intelligence (percent).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IntelligenceWeight {
    pub id_intelligence: i32,
    pub weight: i32,
}

/// What a new project of a category starts with.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryDefaults {
    pub id_category: i32,
    pub weights: Vec<IntelligenceWeight>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntelligenceCatalog {
    pub intelligences: Vec<IntelligenceDTO>,
    pub category_defaults: Vec<CategoryDefaults>,
}

/// Time spent on an intelligence: each session counts `minutes * weight / 100`
/// for every intelligence of its project, so this can have decimals.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntelligenceSummaryItem {
    pub id: i32,
    pub key: String,
    pub name: String,
    pub color: String,
    pub minutes: f64,
}
