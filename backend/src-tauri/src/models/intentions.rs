use serde::{Deserialize, Serialize};

/// Where an intention stands: still to do, done, or let go of on purpose.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum IntentionStatus {
    Open,
    Done,
    Dropped,
}

impl IntentionStatus {
    /// The value stored in `intentions.status`.
    pub fn as_str(self) -> &'static str {
        match self {
            IntentionStatus::Open => "open",
            IntentionStatus::Done => "done",
            IntentionStatus::Dropped => "dropped",
        }
    }
}

/// An open intention, as the interface lists it.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct IntentionDTO {
    pub id: i32,
    pub text: String,
    /// Local day it is for, `YYYY-MM-DD`.
    pub day: String,
}
