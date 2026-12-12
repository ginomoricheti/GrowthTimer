use serde::{Deserialize, Serialize};

/// Where a parked thought stands: still to deal with, dealt with, or let go.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ThoughtStatus {
    Open,
    Done,
    Dropped,
}

impl ThoughtStatus {
    /// The value stored in `thoughts.status`.
    pub fn as_str(self) -> &'static str {
        match self {
            ThoughtStatus::Open => "open",
            ThoughtStatus::Done => "done",
            ThoughtStatus::Dropped => "dropped",
        }
    }
}

/// An open thought, as the interface lists it.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ThoughtDTO {
    pub id: i32,
    pub text: String,
    /// Local time, `YYYY-MM-DD HH:MM:SS`.
    pub date: String,
}
