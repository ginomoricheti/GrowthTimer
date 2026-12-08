use crate::db::Database;
use crate::error::AppError;
use crate::models::goals::{GoalCreate, GoalDTO};
use crate::services::validation;
use rusqlite::params;

pub fn insert_goal(db: &mut Database, goal: &GoalCreate) -> Result<GoalDTO, AppError> {
    let title = validation::name("Goal title", &goal.title)?;
    let id_project = validation::positive("Project", goal.id_project)?;
    let target_minutes = validation::positive("Target minutes", goal.target_minutes)?;

    let conn = db.get_conn();
    conn.execute(
        "INSERT INTO goals (title, id_project, target_minutes) VALUES (?1, ?2, ?3)",
        params![title, id_project, target_minutes],
    )?;
    let id = conn.last_insert_rowid() as i32;

    // A brand-new goal has no tracked time yet.
    let created = conn.query_row(
        "SELECT created_at, updated_at FROM goals WHERE id = ?1",
        params![id],
        |row| {
            Ok(GoalDTO {
                id,
                title,
                target_minutes,
                completed_minutes: 0,
                is_completed: false,
                created_at: row.get(0)?,
                updated_at: row.get(1)?,
            })
        },
    )?;

    Ok(created)
}

pub fn delete_goal(db: &mut Database, goal_id: i32) -> Result<(), AppError> {
    db.get_conn()
        .execute("DELETE FROM goals WHERE id = ?1", params![goal_id])?;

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

    fn new_goal(title: &str, id_project: i32, target_minutes: i32) -> GoalCreate {
        GoalCreate {
            title: title.into(),
            id_project,
            target_minutes,
        }
    }

    #[test]
    fn creates_a_goal_and_returns_it() {
        let mut db = migrated_db();

        let created = insert_goal(&mut db, &new_goal(" Learn Java ", 1, 6000)).unwrap();

        assert_eq!(created.title, "Learn Java");
        assert_eq!(created.target_minutes, 6000);
        assert_eq!(
            (created.completed_minutes, created.is_completed),
            (0, false)
        );
        let stored: String = db
            .get_conn()
            .query_row("SELECT title FROM goals WHERE id = ?1", [created.id], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(stored, "Learn Java");
    }

    #[test]
    fn rejects_empty_titles_and_non_positive_targets() {
        let mut db = migrated_db();

        for goal in [
            new_goal("", 1, 60),
            new_goal("Ok", 1, 0),
            new_goal("Ok", 1, -10),
            new_goal("Ok", 0, 60),
        ] {
            assert!(matches!(
                insert_goal(&mut db, &goal),
                Err(AppError::Validation(_))
            ));
        }
    }

    #[test]
    fn an_unknown_project_is_a_validation_error() {
        let mut db = migrated_db();

        let result = insert_goal(&mut db, &new_goal("Ok", 999, 60));

        assert!(matches!(result, Err(AppError::Validation(_))));
    }
}
