use crate::db::{thought_queries, Database};
use crate::error::AppError;
use crate::models::thoughts::{ThoughtDTO, ThoughtStatus};
use crate::services::validation;
use rusqlite::params;

pub fn fetch_open_thoughts(db: &mut Database) -> Result<Vec<ThoughtDTO>, AppError> {
    Ok(thought_queries::get_open_thoughts(db.get_conn())?)
}

/// Parks a thought. It starts open and is not tied to any session yet.
pub fn insert_thought(db: &mut Database, text: &str) -> Result<ThoughtDTO, AppError> {
    let text = validation::thought(text)?;
    let conn = db.get_conn();

    conn.execute("INSERT INTO thoughts (text) VALUES (?1)", params![text])?;
    let id = conn.last_insert_rowid();

    let date = conn.query_row(
        "SELECT created_at FROM thoughts WHERE id = ?1",
        [id],
        |row| row.get(0),
    )?;
    Ok(ThoughtDTO {
        id: id as i32,
        text,
        date,
    })
}

/// Marks a thought as dealt with, let go, or open again.
pub fn set_thought_status(
    db: &mut Database,
    thought_id: i32,
    status: ThoughtStatus,
) -> Result<(), AppError> {
    let id = validation::positive("Thought", thought_id)?;
    let changed = db.get_conn().execute(
        "UPDATE thoughts SET status = ?1 WHERE id = ?2",
        params![status.as_str(), id],
    )?;

    if changed == 0 {
        return Err(AppError::Validation(
            "That thought no longer exists. Refresh and try again.".into(),
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn texts(db: &mut Database) -> Vec<String> {
        fetch_open_thoughts(db)
            .unwrap()
            .into_iter()
            .map(|thought| thought.text)
            .collect()
    }

    #[test]
    fn a_parked_thought_is_open_and_trimmed() {
        let mut db = migrated_db();

        let thought = insert_thought(&mut db, "  reply to the email \n").unwrap();

        assert_eq!(thought.text, "reply to the email");
        assert_eq!(thought.date.len(), "2026-01-01 00:00:00".len());
        assert_eq!(texts(&mut db), ["reply to the email"]);
    }

    #[test]
    fn blank_or_overlong_thoughts_are_rejected() {
        let mut db = migrated_db();

        for text in ["", "   \n", &"a".repeat(validation::MAX_THOUGHT_LEN + 1)] {
            assert!(
                matches!(insert_thought(&mut db, text), Err(AppError::Validation(_))),
                "{text:?}"
            );
        }
        assert!(texts(&mut db).is_empty());
    }

    #[test]
    fn open_thoughts_come_oldest_first() {
        let mut db = migrated_db();

        insert_thought(&mut db, "first").unwrap();
        insert_thought(&mut db, "second").unwrap();

        assert_eq!(texts(&mut db), ["first", "second"]);
    }

    #[test]
    fn only_open_thoughts_are_listed() {
        let mut db = migrated_db();
        let done = insert_thought(&mut db, "done").unwrap();
        let dropped = insert_thought(&mut db, "dropped").unwrap();
        insert_thought(&mut db, "kept").unwrap();

        set_thought_status(&mut db, done.id, ThoughtStatus::Done).unwrap();
        set_thought_status(&mut db, dropped.id, ThoughtStatus::Dropped).unwrap();

        assert_eq!(texts(&mut db), ["kept"]);
    }

    #[test]
    fn a_thought_can_be_reopened() {
        let mut db = migrated_db();
        let thought = insert_thought(&mut db, "again").unwrap();
        set_thought_status(&mut db, thought.id, ThoughtStatus::Done).unwrap();

        set_thought_status(&mut db, thought.id, ThoughtStatus::Open).unwrap();

        assert_eq!(texts(&mut db), ["again"]);
    }

    #[test]
    fn changing_an_unknown_thought_is_a_validation_error() {
        let mut db = migrated_db();

        assert!(matches!(
            set_thought_status(&mut db, 999, ThoughtStatus::Done),
            Err(AppError::Validation(_))
        ));
        assert!(matches!(
            set_thought_status(&mut db, 0, ThoughtStatus::Done),
            Err(AppError::Validation(_))
        ));
    }
}
