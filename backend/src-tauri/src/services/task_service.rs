use crate::db::database::Database;
use crate::db::task_queries;
use crate::error::AppError;
use crate::models::tasks::{TaskCreate, TaskDTO};
use crate::services::validation;
use rusqlite::params;

/// Tasks created by the user all share this neutral colour.
const NEW_TASK_COLOR: &str = "#9CA3AF";

pub fn fetch_all_tasks(db: &mut Database) -> Result<Vec<TaskDTO>, AppError> {
    let entities = task_queries::get_all_tasks(db.get_conn())?;

    Ok(entities.into_iter().map(TaskDTO::from).collect())
}

/// Creates a task, or returns the existing one when the name is already taken
/// (ignoring case), so typing "read" never duplicates "Read".
pub fn insert_task(db: &mut Database, task: &TaskCreate) -> Result<TaskDTO, AppError> {
    let name = validation::name("Task name", &task.name)?;
    let conn = db.get_conn();

    let existing = task_queries::get_all_tasks(conn)?
        .into_iter()
        .find(|t| t.name.to_lowercase() == name.to_lowercase());
    if let Some(existing) = existing {
        return Ok(existing.into());
    }

    conn.execute(
        "INSERT INTO tasks (name, color) VALUES (?1, ?2)",
        params![name, NEW_TASK_COLOR],
    )?;

    Ok(TaskDTO {
        id: conn.last_insert_rowid() as i32,
        name,
        total_time_minutes: 0,
        color: NEW_TASK_COLOR.to_string(),
    })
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

    fn new_task(name: &str) -> TaskCreate {
        TaskCreate { name: name.into() }
    }

    #[test]
    fn creates_a_task_with_a_usable_id() {
        let mut db = migrated_db();
        let before = fetch_all_tasks(&mut db).unwrap().len();

        let created = insert_task(&mut db, &new_task("  Writing ")).unwrap();

        assert_eq!(created.name, "Writing");
        assert!(created.id > 0);
        assert_eq!(created.total_time_minutes, 0);
        assert_eq!(fetch_all_tasks(&mut db).unwrap().len(), before + 1);
    }

    #[test]
    fn a_new_task_can_be_used_for_a_session() {
        let mut db = migrated_db();
        let created = insert_task(&mut db, &new_task("Writing")).unwrap();

        let saved = db.get_conn().execute(
            "INSERT INTO pomodoros (minutes, id_project, id_task, id_goal) VALUES (30, 1, ?1, 1)",
            [created.id],
        );

        assert!(saved.is_ok());
    }

    #[test]
    fn an_existing_name_returns_that_task_instead_of_a_duplicate() {
        let mut db = migrated_db();
        let before = fetch_all_tasks(&mut db).unwrap().len();

        let found = insert_task(&mut db, &new_task("  read ")).unwrap();

        assert_eq!((found.id, found.name.as_str()), (1, "Read"));
        assert_eq!(fetch_all_tasks(&mut db).unwrap().len(), before);
    }

    #[test]
    fn rejects_empty_names() {
        let mut db = migrated_db();

        for name in ["", "   "] {
            assert!(matches!(
                insert_task(&mut db, &new_task(name)),
                Err(AppError::Validation(_))
            ));
        }
    }
}
