use serde::Serialize;
use std::fmt;

/// Error returned by every Tauri command. It reaches the frontend as
/// `{ "kind": "...", "message": "..." }`, so the UI can show `message` as is.
#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum AppError {
    /// The request is not acceptable (empty name, negative minutes, unknown
    /// project...). The message is meant for the user.
    Validation(String),
    /// The database failed for a reason that isn't the caller's fault.
    Database(String),
    /// Something broke inside the app (e.g. a poisoned lock).
    Internal(String),
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::Validation(message)
            | AppError::Database(message)
            | AppError::Internal(message) => f.write_str(message),
        }
    }
}

impl std::error::Error for AppError {}

impl From<rusqlite::Error> for AppError {
    fn from(error: rusqlite::Error) -> Self {
        match error {
            // Foreign-key / NOT NULL violations: the request pointed at
            // something that doesn't exist (or is missing a required value).
            rusqlite::Error::SqliteFailure(failure, _)
                if failure.code == rusqlite::ErrorCode::ConstraintViolation =>
            {
                AppError::Validation(
                    "The project, goal or task no longer exists. Refresh and try again.".into(),
                )
            }
            other => AppError::Database(other.to_string()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    #[test]
    fn serializes_as_kind_and_message() {
        let json =
            serde_json::to_value(AppError::Validation("Name cannot be empty".into())).unwrap();

        assert_eq!(
            json,
            serde_json::json!({ "kind": "validation", "message": "Name cannot be empty" })
        );
    }

    #[test]
    fn constraint_violations_become_user_facing_validation_errors() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             CREATE TABLE parent (id INTEGER PRIMARY KEY);
             CREATE TABLE child (id_parent INTEGER NOT NULL REFERENCES parent(id));",
        )
        .unwrap();

        let error: AppError = conn
            .execute("INSERT INTO child (id_parent) VALUES (99)", [])
            .unwrap_err()
            .into();

        assert!(matches!(error, AppError::Validation(_)));
    }

    #[test]
    fn other_database_errors_are_not_blamed_on_the_user() {
        let conn = Connection::open_in_memory().unwrap();

        let error: AppError = conn
            .execute("SELECT * FROM missing", [])
            .unwrap_err()
            .into();

        assert!(matches!(error, AppError::Database(_)));
    }
}
