use crate::db::pomodoro_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::pomodoros::{PomodoroCreate, PomodoroDTO};
use crate::services::validation;
use rusqlite::params;

pub fn fetch_all_pomodoros(db: &mut Database) -> Result<Vec<PomodoroDTO>, AppError> {
    Ok(pomodoro_queries::get_all_pomodoros(db.get_conn())?)
}

pub fn insert_pomodoro(db: &mut Database, pomodoro: &PomodoroCreate) -> Result<(), AppError> {
    let minutes = validation::positive("Minutes", pomodoro.minutes)?;
    if minutes > validation::MAX_SESSION_MINUTES {
        return Err(AppError::Validation(format!(
            "A session cannot be longer than {} minutes.",
            validation::MAX_SESSION_MINUTES
        )));
    }
    let id_project = validation::positive("Project", pomodoro.id_project)?;
    let id_task = validation::positive("Task", pomodoro.id_task)?;
    let id_goal = validation::positive("Goal", pomodoro.id_goal)?;

    db.get_conn().execute(
        "INSERT INTO pomodoros (minutes, id_project, id_task, id_goal) VALUES (?1, ?2, ?3, ?4)",
        params![minutes, id_project, id_task, id_goal],
    )?;

    Ok(())
}

pub fn delete_pomodoro(db: &mut Database, pomodoro_id: i32) -> Result<(), AppError> {
    db.get_conn()
        .execute("DELETE FROM pomodoros WHERE id = ?1", params![pomodoro_id])?;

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

    fn session(minutes: i32, id_project: i32, id_goal: i32, id_task: i32) -> PomodoroCreate {
        PomodoroCreate {
            minutes,
            id_project,
            id_goal,
            id_task,
        }
    }

    fn count(db: &mut Database) -> usize {
        fetch_all_pomodoros(db).unwrap().len()
    }

    #[test]
    fn saves_a_valid_session() {
        let mut db = migrated_db();
        let before = count(&mut db);

        insert_pomodoro(&mut db, &session(45, 1, 1, 2)).unwrap();

        assert_eq!(count(&mut db), before + 1);
    }

    #[test]
    fn rejects_impossible_durations() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for minutes in [0, -5, validation::MAX_SESSION_MINUTES + 1] {
            let result = insert_pomodoro(&mut db, &session(minutes, 1, 1, 1));
            assert!(
                matches!(result, Err(AppError::Validation(_))),
                "{minutes} min"
            );
        }

        assert_eq!(count(&mut db), before);
    }

    #[test]
    fn rejects_non_positive_ids_such_as_the_creatable_selector_placeholder() {
        let mut db = migrated_db();

        assert!(matches!(
            insert_pomodoro(&mut db, &session(30, 1, 1, -1)),
            Err(AppError::Validation(_))
        ));
        assert!(matches!(
            insert_pomodoro(&mut db, &session(30, 0, 1, 1)),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn unknown_references_are_validation_errors_not_silent_inserts() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for (project, goal, task) in [(999, 1, 1), (1, 999, 1), (1, 1, 999)] {
            let result = insert_pomodoro(&mut db, &session(30, project, goal, task));
            assert!(matches!(result, Err(AppError::Validation(_))));
        }

        assert_eq!(count(&mut db), before);
    }
}
