use crate::db::{intention_queries, Database};
use crate::error::AppError;
use crate::models::intentions::{IntentionDTO, IntentionStatus};
use crate::services::validation;
use rusqlite::params;

pub fn fetch_open_intentions(db: &mut Database) -> Result<Vec<IntentionDTO>, AppError> {
    Ok(intention_queries::get_open_intentions(db.get_conn())?)
}

/// Adds an intention for today.
pub fn insert_intention(db: &mut Database, text: &str) -> Result<IntentionDTO, AppError> {
    let text = validation::intention(text)?;
    let conn = db.get_conn();

    conn.execute("INSERT INTO intentions (text) VALUES (?1)", params![text])?;
    let id = conn.last_insert_rowid();

    let day = conn.query_row("SELECT day FROM intentions WHERE id = ?1", [id], |row| {
        row.get(0)
    })?;
    Ok(IntentionDTO {
        id: id as i32,
        text,
        day,
    })
}

fn ensure_found(changed: usize) -> Result<(), AppError> {
    if changed == 0 {
        return Err(AppError::Validation(
            "That intention no longer exists. Refresh and try again.".into(),
        ));
    }
    Ok(())
}

/// Marks an intention as done, let go of, or open again.
pub fn set_intention_status(
    db: &mut Database,
    intention_id: i32,
    status: IntentionStatus,
) -> Result<(), AppError> {
    let id = validation::positive("Intention", intention_id)?;
    let changed = db.get_conn().execute(
        "UPDATE intentions SET status = ?1 WHERE id = ?2",
        params![status.as_str(), id],
    )?;
    ensure_found(changed)
}

/// Keeps an open intention: it is now for today.
pub fn carry_over_intention(db: &mut Database, intention_id: i32) -> Result<(), AppError> {
    let id = validation::positive("Intention", intention_id)?;
    let changed = db.get_conn().execute(
        "UPDATE intentions SET day = date('now', 'localtime') WHERE id = ?1 AND status = 'open'",
        params![id],
    )?;
    ensure_found(changed)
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
        fetch_open_intentions(db)
            .unwrap()
            .into_iter()
            .map(|intention| intention.text)
            .collect()
    }

    fn today(db: &mut Database) -> String {
        db.get_conn()
            .query_row("SELECT date('now', 'localtime')", [], |row| row.get(0))
            .unwrap()
    }

    #[test]
    fn a_new_intention_is_open_trimmed_and_for_today() {
        let mut db = migrated_db();

        let intention = insert_intention(&mut db, "  finish the report \n").unwrap();

        assert_eq!(intention.text, "finish the report");
        assert_eq!(intention.day, today(&mut db));
        assert_eq!(texts(&mut db), ["finish the report"]);
    }

    #[test]
    fn blank_or_overlong_intentions_are_rejected() {
        let mut db = migrated_db();

        for text in ["", "  \n ", &"a".repeat(validation::MAX_THOUGHT_LEN + 1)] {
            assert!(
                matches!(
                    insert_intention(&mut db, text),
                    Err(AppError::Validation(_))
                ),
                "{text:?}"
            );
        }
        assert!(texts(&mut db).is_empty());
    }

    #[test]
    fn only_open_intentions_are_listed_the_oldest_day_first() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "
                INSERT INTO intentions (text, day) VALUES ('today', '2026-12-12');
                INSERT INTO intentions (text, day) VALUES ('older', '2026-12-10');
                INSERT INTO intentions (text, day, status) VALUES ('done', '2026-12-10', 'done');
                INSERT INTO intentions (text, day, status) VALUES ('let go', '2026-12-10', 'dropped');
                ",
            )
            .unwrap();

        assert_eq!(texts(&mut db), ["older", "today"]);
    }

    #[test]
    fn done_and_let_go_take_an_intention_off_the_list_and_it_can_come_back() {
        let mut db = migrated_db();
        let done = insert_intention(&mut db, "done").unwrap();
        let dropped = insert_intention(&mut db, "dropped").unwrap();
        insert_intention(&mut db, "kept").unwrap();

        set_intention_status(&mut db, done.id, IntentionStatus::Done).unwrap();
        set_intention_status(&mut db, dropped.id, IntentionStatus::Dropped).unwrap();
        assert_eq!(texts(&mut db), ["kept"]);

        set_intention_status(&mut db, dropped.id, IntentionStatus::Open).unwrap();
        assert_eq!(texts(&mut db), ["dropped", "kept"]);
    }

    #[test]
    fn carrying_over_moves_an_old_intention_to_today_and_keeps_it_open() {
        let mut db = migrated_db();
        db.get_conn()
            .execute(
                "INSERT INTO intentions (text, day) VALUES ('old', '2020-01-01')",
                [],
            )
            .unwrap();
        let id = fetch_open_intentions(&mut db).unwrap()[0].id;

        carry_over_intention(&mut db, id).unwrap();

        let carried = fetch_open_intentions(&mut db).unwrap();
        assert_eq!(carried.len(), 1);
        assert_eq!(carried[0].day, today(&mut db));
    }

    #[test]
    fn something_already_dealt_with_cannot_be_carried_over() {
        let mut db = migrated_db();
        let intention = insert_intention(&mut db, "finished").unwrap();
        set_intention_status(&mut db, intention.id, IntentionStatus::Done).unwrap();

        assert!(matches!(
            carry_over_intention(&mut db, intention.id),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn changing_an_unknown_intention_is_a_validation_error() {
        let mut db = migrated_db();

        for result in [
            set_intention_status(&mut db, 999, IntentionStatus::Done),
            set_intention_status(&mut db, 0, IntentionStatus::Done),
            carry_over_intention(&mut db, 999),
            carry_over_intention(&mut db, -1),
        ] {
            assert!(matches!(result, Err(AppError::Validation(_))));
        }
    }
}
