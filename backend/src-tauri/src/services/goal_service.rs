use crate::db::project_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::goals::{GoalCreate, GoalDTO, GoalUpdate};
use crate::services::validation;
use rusqlite::{params, OptionalExtension};

/// A deadline must be a real day. A new one cannot be in the past; one that is
/// kept as it was (an overdue goal being renamed) is not checked again.
fn checked_due_date(
    conn: &rusqlite::Connection,
    due_date: Option<&str>,
    current: Option<&str>,
) -> Result<Option<String>, AppError> {
    let Some(value) = due_date else {
        return Ok(None);
    };
    let value = validation::real_date(conn, value)?;
    if current == Some(value.as_str()) {
        return Ok(Some(value));
    }

    let today: String = conn.query_row("SELECT date('now', 'localtime')", [], |row| row.get(0))?;
    if value < today {
        return Err(AppError::Validation(
            "The due date cannot be in the past.".into(),
        ));
    }
    Ok(Some(value))
}

pub fn insert_goal(db: &mut Database, goal: &GoalCreate) -> Result<GoalDTO, AppError> {
    let title = validation::name("Goal title", &goal.title)?;
    let id_project = validation::positive("Project", goal.id_project)?;
    let target_minutes = validation::positive("Target minutes", goal.target_minutes)?;

    let conn = db.get_conn();
    let due_date = checked_due_date(conn, goal.due_date.as_deref(), None)?;
    conn.execute(
        "INSERT INTO goals (title, id_project, target_minutes, due_date) VALUES (?1, ?2, ?3, ?4)",
        params![title, id_project, target_minutes, due_date],
    )?;
    let id = conn.last_insert_rowid() as i32;

    Ok(project_queries::get_goal(conn, id)?)
}

/// Renames a goal or changes its target. Its progress is derived from the
/// sessions, so it follows the new target by itself.
pub fn update_goal(db: &mut Database, goal: &GoalUpdate) -> Result<(), AppError> {
    let id = validation::positive("Goal", goal.id)?;
    let title = validation::name("Goal title", &goal.title)?;
    let target_minutes = validation::positive("Target minutes", goal.target_minutes)?;

    let conn = db.get_conn();
    let current: Option<Option<String>> = conn
        .query_row("SELECT due_date FROM goals WHERE id = ?1", [id], |row| {
            row.get(0)
        })
        .optional()?;
    let due_date = checked_due_date(
        conn,
        goal.due_date.as_deref(),
        current.as_ref().and_then(|due| due.as_deref()),
    )?;

    let changed = conn.execute(
        "UPDATE goals
         SET title = ?1, target_minutes = ?2, due_date = ?3, updated_at = datetime('now', 'localtime')
         WHERE id = ?4",
        params![title, target_minutes, due_date, id],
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
            due_date: None,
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
            due_date: None,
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

#[cfg(test)]
mod due_date_tests {
    use super::*;
    use crate::analytics::goal_pace::PaceStatus;
    use crate::db::{migrations, project_queries};

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    /// A local day relative to today, as SQLite computes it (what the app compares with).
    fn day(db: &mut Database, offset_days: i32) -> String {
        db.get_conn()
            .query_row(
                "SELECT date('now', 'localtime', ?1)",
                [format!("{offset_days:+} days")],
                |row| row.get(0),
            )
            .unwrap()
    }

    fn goal_with(due_date: Option<String>, target_minutes: i32) -> GoalCreate {
        GoalCreate {
            title: "Deadline".into(),
            id_project: 1,
            target_minutes,
            due_date,
        }
    }

    fn log(db: &mut Database, goal_id: i32, minutes: i32, days_ago: i32) {
        db.get_conn()
            .execute(
                "INSERT INTO pomodoros (minutes, id_project, id_task, id_goal, created_at)
                 VALUES (?1, 1, 1, ?2, datetime('now', 'localtime', ?3))",
                params![minutes, goal_id, format!("-{days_ago} days")],
            )
            .unwrap();
    }

    fn reload(db: &mut Database, id: i32) -> GoalDTO {
        project_queries::get_goal(db.get_conn(), id).unwrap()
    }

    #[test]
    fn a_goal_without_a_due_date_has_no_pace() {
        let mut db = migrated_db();

        let created = insert_goal(&mut db, &goal_with(None, 600)).unwrap();

        assert_eq!(created.due_date, None);
        assert!(created.pace.is_none());
    }

    #[test]
    fn a_new_goal_with_a_due_date_returns_its_pace() {
        let mut db = migrated_db();
        let due = day(&mut db, 9);

        let created = insert_goal(&mut db, &goal_with(Some(due.clone()), 600)).unwrap();

        assert_eq!(created.due_date.as_deref(), Some(due.as_str()));
        let pace = created.pace.unwrap();
        assert_eq!(pace.days_left, 10);
        assert_eq!(pace.required_minutes_per_day, 60);
        assert_eq!(pace.status, PaceStatus::Behind); // nothing done yet this week
    }

    #[test]
    fn the_pace_counts_the_last_seven_days_only() {
        let mut db = migrated_db();
        let due = day(&mut db, 9);
        let id = insert_goal(&mut db, &goal_with(Some(due), 1000))
            .unwrap()
            .id;

        log(&mut db, id, 100, 0); // today
        log(&mut db, id, 120, 6); // the oldest day of the window
        log(&mut db, id, 300, 7); // outside it, but still progress

        let pace = reload(&mut db, id).pace.unwrap();
        assert_eq!(pace.last_7_days_minutes, 220);
        assert_eq!(reload(&mut db, id).completed_minutes, 520);
        assert_eq!(pace.remaining_minutes, 480);
    }

    #[test]
    fn due_today_overdue_and_completed_goals_are_told_apart() {
        let mut db = migrated_db();
        let today = day(&mut db, 0);
        let due_today = insert_goal(&mut db, &goal_with(Some(today), 120)).unwrap();
        let pace = due_today.pace.unwrap();
        assert_eq!((pace.days_left, pace.required_minutes_per_day), (1, 120));

        // A goal that was set to the past before (inserted directly: new ones cannot be).
        let yesterday = day(&mut db, -1);
        db.get_conn()
            .execute(
                "INSERT INTO goals (title, id_project, target_minutes, due_date) VALUES ('Old', 1, 500, ?1)",
                [&yesterday],
            )
            .unwrap();
        let old = db.get_conn().last_insert_rowid() as i32;
        assert_eq!(
            reload(&mut db, old).pace.unwrap().status,
            PaceStatus::Overdue
        );

        log(&mut db, old, 500, 0);
        assert_eq!(
            reload(&mut db, old).pace.unwrap().status,
            PaceStatus::Completed
        );
    }

    #[test]
    fn a_new_due_date_cannot_be_in_the_past_or_made_up() {
        let mut db = migrated_db();
        let yesterday = day(&mut db, -1);

        for bad in [yesterday.as_str(), "2026-02-31", "soon", "2026-13-01"] {
            assert!(
                matches!(
                    insert_goal(&mut db, &goal_with(Some(bad.into()), 60)),
                    Err(AppError::Validation(_))
                ),
                "{bad}"
            );
        }
    }

    #[test]
    fn an_edit_can_set_change_and_remove_the_due_date() {
        let mut db = migrated_db();
        let id = insert_goal(&mut db, &goal_with(None, 600)).unwrap().id;
        let edit_to = |due: Option<String>| GoalUpdate {
            id,
            title: "Deadline".into(),
            target_minutes: 600,
            due_date: due,
        };

        let next_week = day(&mut db, 7);
        update_goal(&mut db, &edit_to(Some(next_week.clone()))).unwrap();
        assert_eq!(reload(&mut db, id).due_date, Some(next_week));

        let later = day(&mut db, 30);
        update_goal(&mut db, &edit_to(Some(later.clone()))).unwrap();
        assert_eq!(reload(&mut db, id).due_date, Some(later));

        update_goal(&mut db, &edit_to(None)).unwrap();
        assert_eq!(reload(&mut db, id).due_date, None);
        assert!(reload(&mut db, id).pace.is_none());
    }

    #[test]
    fn an_overdue_goal_can_still_be_renamed_but_not_moved_to_another_past_day() {
        let mut db = migrated_db();
        let two_days_ago = day(&mut db, -2);
        let yesterday = day(&mut db, -1);
        db.get_conn()
            .execute(
                "INSERT INTO goals (title, id_project, target_minutes, due_date) VALUES ('Old', 1, 500, ?1)",
                [&two_days_ago],
            )
            .unwrap();
        let id = db.get_conn().last_insert_rowid() as i32;
        let edit_to = |title: &str, due: &str| GoalUpdate {
            id,
            title: title.into(),
            target_minutes: 500,
            due_date: Some(due.into()),
        };

        update_goal(&mut db, &edit_to("Renamed", &two_days_ago)).unwrap();
        assert_eq!(reload(&mut db, id).title, "Renamed");

        assert!(matches!(
            update_goal(&mut db, &edit_to("Renamed", &yesterday)),
            Err(AppError::Validation(_))
        ));
        assert_eq!(reload(&mut db, id).due_date, Some(two_days_ago));
    }

    #[test]
    fn existing_goals_keep_working_with_no_date() {
        let mut db = migrated_db();

        let example = reload(&mut db, 1);

        assert_eq!(example.due_date, None);
        assert!(example.pace.is_none());
        assert!(example.is_completed);
    }
}
