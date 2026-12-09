use crate::db::Database;
use crate::error::AppError;
use crate::models::goals::{GoalCreate, GoalDTO, GoalUpdate};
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

/// Renames a goal or changes its target. Its progress is derived from the
/// sessions, so it follows the new target by itself.
pub fn update_goal(db: &mut Database, goal: &GoalUpdate) -> Result<(), AppError> {
    let id = validation::positive("Goal", goal.id)?;
    let title = validation::name("Goal title", &goal.title)?;
    let target_minutes = validation::positive("Target minutes", goal.target_minutes)?;

    let changed = db.get_conn().execute(
        "UPDATE goals
         SET title = ?1, target_minutes = ?2, updated_at = datetime('now', 'localtime')
         WHERE id = ?3",
        params![title, target_minutes, id],
    )?;

    if changed == 0 {
        return Err(AppError::Validation(
            "That goal no longer exists. Refresh and try again.".into(),
        ));
    }
    Ok(())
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

#[cfg(test)]
mod update_tests {
    use super::*;
    use crate::db::{migrations, project_queries};

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn goal(db: &mut Database, id: i32) -> GoalDTO {
        project_queries::get_all_projects(db.get_conn())
            .unwrap()
            .into_iter()
            .flat_map(|p| p.goals)
            .find(|g| g.id == id)
            .unwrap()
    }

    fn edit(id: i32, title: &str, target_minutes: i32) -> GoalUpdate {
        GoalUpdate {
            id,
            title: title.into(),
            target_minutes,
        }
    }

    #[test]
    fn changes_the_title_and_the_target() {
        let mut db = migrated_db();

        update_goal(&mut db, &edit(1, "  Ten hours  ", 600)).unwrap();

        let updated = goal(&mut db, 1);
        assert_eq!(updated.title, "Ten hours");
        assert_eq!(updated.target_minutes, 600);
    }

    #[test]
    fn progress_follows_the_new_target() {
        let mut db = migrated_db();
        // The example goal (target 1 min) is complete with its 25 minutes.
        assert!(goal(&mut db, 1).is_completed);

        update_goal(&mut db, &edit(1, "Bigger", 600)).unwrap();

        let updated = goal(&mut db, 1);
        assert_eq!(updated.completed_minutes, 25);
        assert!(!updated.is_completed);
    }

    #[test]
    fn rejects_invalid_edits_and_unknown_goals() {
        let mut db = migrated_db();

        for bad in [
            edit(1, "  ", 60),
            edit(1, "Ok", 0),
            edit(0, "Ok", 60),
            edit(999, "Ok", 60),
        ] {
            assert!(matches!(
                update_goal(&mut db, &bad),
                Err(AppError::Validation(_))
            ));
        }
        assert_eq!(goal(&mut db, 1).title, "Example Goal");
    }
}
