use crate::db::pomodoro_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::pomodoros::{PomodoroCreate, PomodoroDTO, PomodoroUpdate, TaskNoteDTO};
use crate::services::validation;
use rusqlite::{params, Connection, OptionalExtension};

/// Years the app accepts. Keeps the text range used by the query well-formed.
const SUPPORTED_YEARS: std::ops::RangeInclusive<i32> = 1970..=2999;

pub fn fetch_pomodoros_of_year(db: &mut Database, year: i32) -> Result<Vec<PomodoroDTO>, AppError> {
    if !SUPPORTED_YEARS.contains(&year) {
        return Err(AppError::Validation(format!(
            "Year must be between {} and {}.",
            SUPPORTED_YEARS.start(),
            SUPPORTED_YEARS.end()
        )));
    }
    Ok(pomodoro_queries::get_pomodoros_of_year(
        db.get_conn(),
        year,
    )?)
}

/// The sessions of a task that have a note, oldest first.
pub fn fetch_task_notes(db: &mut Database, task_id: i32) -> Result<Vec<TaskNoteDTO>, AppError> {
    let task_id = validation::positive("Task", task_id)?;
    Ok(pomodoro_queries::get_task_notes(db.get_conn(), task_id)?)
}

/// What a saved session holds, checked.
struct Session {
    minutes: i32,
    id_project: i32,
    id_task: i32,
    id_goal: Option<i32>,
    note: Option<String>,
}

/// The rules for creating and for editing a session are the same. `editing` is the id of the
/// session being edited: it may keep a goal that was closed after it was logged.
fn validate_session(
    conn: &Connection,
    editing: Option<i32>,
    minutes: i32,
    id_project: i32,
    id_task: i32,
    id_goal: Option<i32>,
    note: Option<&str>,
) -> Result<Session, AppError> {
    let minutes = validation::positive("Minutes", minutes)?;
    if minutes > validation::MAX_SESSION_MINUTES {
        return Err(AppError::Validation(format!(
            "A session cannot be longer than {} minutes.",
            validation::MAX_SESSION_MINUTES
        )));
    }
    let id_project = validation::positive("Project", id_project)?;
    let id_task = validation::positive("Task", id_task)?;
    let id_goal = id_goal
        .map(|id| validation::positive("Goal", id))
        .transpose()?;

    // A goal counts the sessions of its own project only.
    if let Some(goal) = id_goal {
        let found: Option<(i32, bool)> = conn
            .query_row(
                "SELECT id_project, outcome IS NOT NULL FROM goals WHERE id = ?1",
                [goal],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?;
        // An unknown goal is left to the foreign key, which reports it.
        if let Some((project, closed)) = found {
            if project != id_project {
                return Err(AppError::Validation(
                    "That goal belongs to a different project.".into(),
                ));
            }
            // A closed goal has its result: more time would change what it was measured on.
            if closed && !is_session_of_goal(conn, editing, goal)? {
                return Err(AppError::Validation(
                    "That goal is closed. Reopen it to add time to it.".into(),
                ));
            }
        }
    }

    Ok(Session {
        minutes,
        id_project,
        id_task,
        id_goal,
        note: validation::note(note)?,
    })
}

fn is_session_of_goal(
    conn: &Connection,
    session: Option<i32>,
    goal: i32,
) -> rusqlite::Result<bool> {
    let Some(session) = session else {
        return Ok(false);
    };
    conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM pomodoros WHERE id = ?1 AND id_goal = ?2)",
        params![session, goal],
        |row| row.get(0),
    )
}

pub fn insert_pomodoro(db: &mut Database, pomodoro: &PomodoroCreate) -> Result<(), AppError> {
    let conn = db.get_conn();
    let session = validate_session(
        conn,
        None,
        pomodoro.minutes,
        pomodoro.id_project,
        pomodoro.id_task,
        pomodoro.id_goal,
        pomodoro.note.as_deref(),
    )?;

    let estimated_minutes = validation::estimate(pomodoro.estimated_minutes)?;
    let started_at = pomodoro
        .started_at
        .as_deref()
        .map(|value| validation::real_local_datetime(conn, value))
        .transpose()?;

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO pomodoros (minutes, id_project, id_task, id_goal, note, estimated_minutes, started_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6,
                 COALESCE(MIN(?7, datetime('now', 'localtime')),
                          datetime('now', 'localtime', '-' || ?1 || ' minutes')))",
        params![
            session.minutes,
            session.id_project,
            session.id_task,
            session.id_goal,
            session.note,
            estimated_minutes,
            started_at
        ],
    )?;
    let id_pomodoro = tx.last_insert_rowid();

    // A thought belongs to the first session saved after it; one already linked stays where it is.
    let mut link =
        tx.prepare("UPDATE thoughts SET id_pomodoro = ?1 WHERE id = ?2 AND id_pomodoro IS NULL")?;
    for thought_id in &pomodoro.thought_ids {
        link.execute(params![id_pomodoro, thought_id])?;
    }
    drop(link);
    tx.commit()?;

    Ok(())
}

/// Fixes a wrongly logged session. Its date does not change.
pub fn update_pomodoro(db: &mut Database, pomodoro: &PomodoroUpdate) -> Result<(), AppError> {
    let id = validation::positive("Session", pomodoro.id)?;
    let conn = db.get_conn();
    let session = validate_session(
        conn,
        Some(id),
        pomodoro.minutes,
        pomodoro.id_project,
        pomodoro.id_task,
        pomodoro.id_goal,
        pomodoro.note.as_deref(),
    )?;

    let changed = conn.execute(
        "UPDATE pomodoros SET minutes = ?1, id_project = ?2, id_task = ?3, id_goal = ?4, note = ?5 WHERE id = ?6",
        params![
            session.minutes,
            session.id_project,
            session.id_task,
            session.id_goal,
            session.note,
            id
        ],
    )?;

    if changed == 0 {
        return Err(AppError::Validation(
            "That session no longer exists. Refresh and try again.".into(),
        ));
    }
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
    use crate::services::thought_service;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn session(
        minutes: i32,
        id_project: i32,
        id_goal: Option<i32>,
        id_task: i32,
    ) -> PomodoroCreate {
        PomodoroCreate {
            minutes,
            id_project,
            id_goal,
            id_task,
            note: None,
            thought_ids: Vec::new(),
            estimated_minutes: None,
            started_at: None,
        }
    }

    fn count(db: &mut Database) -> usize {
        let count: i64 = db
            .get_conn()
            .query_row("SELECT COUNT(*) FROM pomodoros", [], |row| row.get(0))
            .unwrap();
        count as usize
    }

    fn minutes_in(db: &mut Database, year: i32) -> Vec<i32> {
        fetch_pomodoros_of_year(db, year)
            .unwrap()
            .iter()
            .map(|p| p.minutes)
            .collect()
    }

    #[test]
    fn only_the_requested_year_is_returned_including_its_edges() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "
                DELETE FROM pomodoros;
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (1, 1, 1, '2024-12-31 23:59:59');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (2, 1, 1, '2025-01-01 00:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (3, 1, 1, '2025-12-31 23:59:59');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (4, 1, 1, '2026-01-01 00:00:00');
                ",
            )
            .unwrap();

        assert_eq!(minutes_in(&mut db, 2024), [1]);
        assert_eq!(minutes_in(&mut db, 2025), [2, 3]);
        assert_eq!(minutes_in(&mut db, 2026), [4]);
        assert_eq!(minutes_in(&mut db, 2027), Vec::<i32>::new());
    }

    #[test]
    fn rejects_years_outside_the_supported_range() {
        let mut db = migrated_db();

        for year in [0, 1969, 3000, -5] {
            assert!(
                matches!(
                    fetch_pomodoros_of_year(&mut db, year),
                    Err(AppError::Validation(_))
                ),
                "{year}"
            );
        }
    }

    #[test]
    fn saves_a_valid_session() {
        let mut db = migrated_db();
        let before = count(&mut db);

        insert_pomodoro(&mut db, &session(45, 1, Some(1), 2)).unwrap();

        assert_eq!(count(&mut db), before + 1);
    }

    #[test]
    fn a_session_without_a_goal_is_saved_with_a_null_goal() {
        let mut db = migrated_db();

        insert_pomodoro(&mut db, &session(30, 1, None, 1)).unwrap();

        let goal: Option<i32> = db
            .get_conn()
            .query_row(
                "SELECT id_goal FROM pomodoros ORDER BY id DESC LIMIT 1",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(goal, None);
    }

    #[test]
    fn a_goal_given_must_still_be_valid() {
        let mut db = migrated_db();

        assert!(matches!(
            insert_pomodoro(&mut db, &session(30, 1, Some(0), 1)),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn rejects_impossible_durations() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for minutes in [0, -5, validation::MAX_SESSION_MINUTES + 1] {
            let result = insert_pomodoro(&mut db, &session(minutes, 1, Some(1), 1));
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
            insert_pomodoro(&mut db, &session(30, 1, Some(1), -1)),
            Err(AppError::Validation(_))
        ));
        assert!(matches!(
            insert_pomodoro(&mut db, &session(30, 0, Some(1), 1)),
            Err(AppError::Validation(_))
        ));
    }

    fn thought_session(thought_ids: Vec<i32>) -> PomodoroCreate {
        PomodoroCreate {
            thought_ids,
            ..session(30, 1, None, 1)
        }
    }

    fn linked_session(db: &mut Database, thought_id: i32) -> Option<i64> {
        db.get_conn()
            .query_row(
                "SELECT id_pomodoro FROM thoughts WHERE id = ?1",
                [thought_id],
                |row| row.get(0),
            )
            .unwrap()
    }

    #[test]
    fn the_thoughts_parked_during_a_session_are_linked_to_it() {
        let mut db = migrated_db();
        let first = thought_service::insert_thought(&mut db, "first").unwrap();
        let second = thought_service::insert_thought(&mut db, "second").unwrap();
        let unrelated = thought_service::insert_thought(&mut db, "unrelated").unwrap();

        insert_pomodoro(&mut db, &thought_session(vec![first.id, second.id])).unwrap();

        let session_id: i64 = db
            .get_conn()
            .query_row("SELECT MAX(id) FROM pomodoros", [], |row| row.get(0))
            .unwrap();
        assert_eq!(linked_session(&mut db, first.id), Some(session_id));
        assert_eq!(linked_session(&mut db, second.id), Some(session_id));
        assert_eq!(linked_session(&mut db, unrelated.id), None);
    }

    #[test]
    fn a_thought_already_linked_stays_with_its_first_session() {
        let mut db = migrated_db();
        let thought = thought_service::insert_thought(&mut db, "mine").unwrap();
        insert_pomodoro(&mut db, &thought_session(vec![thought.id])).unwrap();
        let first = linked_session(&mut db, thought.id);

        insert_pomodoro(&mut db, &thought_session(vec![thought.id])).unwrap();

        assert_eq!(linked_session(&mut db, thought.id), first);
    }

    #[test]
    fn a_session_that_fails_links_nothing() {
        let mut db = migrated_db();
        let thought = thought_service::insert_thought(&mut db, "stays free").unwrap();

        let result = insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                minutes: 0,
                ..thought_session(vec![thought.id])
            },
        );

        assert!(result.is_err());
        assert_eq!(linked_session(&mut db, thought.id), None);
    }

    #[test]
    fn deleting_a_session_keeps_its_thoughts() {
        let mut db = migrated_db();
        let thought = thought_service::insert_thought(&mut db, "survives").unwrap();
        insert_pomodoro(&mut db, &thought_session(vec![thought.id])).unwrap();
        let session_id = linked_session(&mut db, thought.id).unwrap() as i32;

        delete_pomodoro(&mut db, session_id).unwrap();

        assert_eq!(linked_session(&mut db, thought.id), None);
        assert_eq!(
            thought_service::fetch_open_thoughts(&mut db).unwrap().len(),
            1
        );
    }

    fn stored_estimate(db: &mut Database) -> Option<i32> {
        db.get_conn()
            .query_row(
                "SELECT estimated_minutes FROM pomodoros ORDER BY id DESC LIMIT 1",
                [],
                |row| row.get(0),
            )
            .unwrap()
    }

    fn stored_start(db: &mut Database) -> (String, String) {
        db.get_conn()
            .query_row(
                "SELECT started_at, created_at FROM pomodoros ORDER BY id DESC LIMIT 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap()
    }

    #[test]
    fn a_session_without_a_start_is_taken_to_start_its_minutes_before_it_ended() {
        let mut db = migrated_db();

        insert_pomodoro(&mut db, &session(90, 1, None, 1)).unwrap();

        let (started_at, created_at) = stored_start(&mut db);
        let minutes_between: i64 = db
            .get_conn()
            .query_row(
                "SELECT CAST(ROUND((julianday(?1) - julianday(?2)) * 1440) AS INTEGER)",
                [&created_at, &started_at],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(minutes_between, 90);
    }

    #[test]
    fn the_start_the_app_reports_is_kept() {
        let mut db = migrated_db();

        insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                started_at: Some("2020-05-04 09:15:30".into()),
                ..session(30, 1, None, 1)
            },
        )
        .unwrap();

        assert_eq!(stored_start(&mut db).0, "2020-05-04 09:15:30");
    }

    #[test]
    fn a_start_in_the_future_is_cut_at_the_moment_of_saving() {
        let mut db = migrated_db();

        insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                started_at: Some("2999-01-01 00:00:00".into()),
                ..session(30, 1, None, 1)
            },
        )
        .unwrap();

        let (started_at, created_at) = stored_start(&mut db);
        assert!(started_at <= created_at, "{started_at} {created_at}");
    }

    #[test]
    fn a_malformed_or_made_up_start_is_rejected_and_nothing_is_saved() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for start in [
            "yesterday",
            "2026-04-06",
            "2026-04-06T10:00:00",
            "2026-02-31 10:00:00",
            "2026-04-06 25:00:00",
            "2026-04-06 10:61:00",
        ] {
            let result = insert_pomodoro(
                &mut db,
                &PomodoroCreate {
                    started_at: Some(start.into()),
                    ..session(30, 1, None, 1)
                },
            );
            assert!(matches!(result, Err(AppError::Validation(_))), "{start}");
        }

        assert_eq!(count(&mut db), before);
    }

    #[test]
    fn a_session_without_an_estimate_stores_none() {
        let mut db = migrated_db();

        insert_pomodoro(&mut db, &session(30, 1, None, 1)).unwrap();

        assert_eq!(stored_estimate(&mut db), None);
    }

    #[test]
    fn the_estimate_is_stored_and_listed_with_the_session() {
        let mut db = migrated_db();

        insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                estimated_minutes: Some(25),
                ..session(40, 1, None, 1)
            },
        )
        .unwrap();

        assert_eq!(stored_estimate(&mut db), Some(25));
        let year: i32 = db
            .get_conn()
            .query_row(
                "SELECT CAST(strftime('%Y', 'now', 'localtime') AS INTEGER)",
                [],
                |row| row.get(0),
            )
            .unwrap();
        let listed = fetch_pomodoros_of_year(&mut db, year).unwrap();
        assert_eq!(listed.last().unwrap().estimated_minutes, Some(25));
    }

    #[test]
    fn an_impossible_estimate_is_rejected_and_nothing_is_saved() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for estimate in [0, -5, validation::MAX_SESSION_MINUTES + 1] {
            let result = insert_pomodoro(
                &mut db,
                &PomodoroCreate {
                    estimated_minutes: Some(estimate),
                    ..session(30, 1, None, 1)
                },
            );
            assert!(matches!(result, Err(AppError::Validation(_))), "{estimate}");
        }

        assert_eq!(count(&mut db), before);
    }

    #[test]
    fn editing_a_session_keeps_its_estimate() {
        let mut db = migrated_db();
        insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                estimated_minutes: Some(25),
                ..session(40, 1, None, 1)
            },
        )
        .unwrap();
        let id: i32 = db
            .get_conn()
            .query_row("SELECT MAX(id) FROM pomodoros", [], |row| row.get(0))
            .unwrap();

        update_pomodoro(
            &mut db,
            &PomodoroUpdate {
                id,
                minutes: 45,
                id_project: 1,
                id_goal: None,
                id_task: 1,
                note: None,
            },
        )
        .unwrap();

        assert_eq!(stored_estimate(&mut db), Some(25));
    }

    #[test]
    fn unknown_references_are_validation_errors_not_silent_inserts() {
        let mut db = migrated_db();
        let before = count(&mut db);

        for (project, goal, task) in [(999, 1, 1), (1, 999, 1), (1, 1, 999)] {
            let result = insert_pomodoro(&mut db, &session(30, project, Some(goal), task));
            assert!(matches!(result, Err(AppError::Validation(_))));
        }

        assert_eq!(count(&mut db), before);
    }
}

#[cfg(test)]
mod update_tests {
    use super::*;
    use crate::db::migrations;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    /// Adds a second project with its own goal, plus a session of 30 minutes in project 1.
    fn two_projects(db: &mut Database) -> i32 {
        let conn = db.get_conn();
        conn.execute_batch(
            "
            INSERT INTO projects (name, id_category, color) VALUES ('Second', 2, '#000000');
            INSERT INTO goals (title, id_project, target_minutes) VALUES ('Second goal', 2, 60);
            INSERT INTO pomodoros (minutes, id_project, id_goal, id_task) VALUES (30, 1, 1, 1);
            ",
        )
        .unwrap();
        conn.last_insert_rowid() as i32
    }

    fn row(db: &mut Database, id: i32) -> (i32, i32, i32, Option<i32>) {
        db.get_conn()
            .query_row(
                "SELECT minutes, id_project, id_task, id_goal FROM pomodoros WHERE id = ?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .unwrap()
    }

    fn edit(
        id: i32,
        minutes: i32,
        id_project: i32,
        id_goal: Option<i32>,
        id_task: i32,
    ) -> PomodoroUpdate {
        PomodoroUpdate {
            id,
            minutes,
            id_project,
            id_goal,
            id_task,
            note: None,
        }
    }

    #[test]
    fn fixes_the_minutes_project_task_and_goal_of_a_session() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);

        update_pomodoro(&mut db, &edit(id, 45, 2, Some(2), 3)).unwrap();

        assert_eq!(row(&mut db, id), (45, 2, 3, Some(2)));
    }

    #[test]
    fn a_session_can_lose_its_goal() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);

        update_pomodoro(&mut db, &edit(id, 30, 1, None, 1)).unwrap();

        assert_eq!(row(&mut db, id).3, None);
    }

    #[test]
    fn keeps_the_date_of_the_session() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);
        let date = |db: &mut Database| -> String {
            db.get_conn()
                .query_row(
                    "SELECT created_at FROM pomodoros WHERE id = ?1",
                    [id],
                    |r| r.get(0),
                )
                .unwrap()
        };
        let before = date(&mut db);

        update_pomodoro(&mut db, &edit(id, 10, 1, None, 1)).unwrap();

        assert_eq!(date(&mut db), before);
    }

    #[test]
    fn totals_follow_the_edit() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);
        let project_total = |db: &mut Database, project: i32| -> i64 {
            db.get_conn()
                .query_row(
                    "SELECT COALESCE((SELECT total_minutes FROM project_totals WHERE id = ?1), 0)",
                    [project],
                    |r| r.get(0),
                )
                .unwrap()
        };
        let in_first = project_total(&mut db, 1);

        update_pomodoro(&mut db, &edit(id, 30, 2, Some(2), 1)).unwrap();

        assert_eq!(project_total(&mut db, 1), in_first - 30);
        assert_eq!(project_total(&mut db, 2), 30);
    }

    #[test]
    fn rejects_the_same_invalid_values_as_creating_one() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);

        for bad in [
            edit(id, 0, 1, None, 1),
            edit(id, validation::MAX_SESSION_MINUTES + 1, 1, None, 1),
            edit(id, 30, 0, None, 1),
            edit(id, 30, 1, None, -1),
            edit(id, 30, 1, Some(0), 1),
            edit(0, 30, 1, None, 1),
            edit(id, 30, 999, None, 1), // unknown project
            edit(id, 30, 1, None, 999), // unknown task
        ] {
            assert!(matches!(
                update_pomodoro(&mut db, &bad),
                Err(AppError::Validation(_))
            ));
        }
        assert_eq!(row(&mut db, id), (30, 1, 1, Some(1)));
    }

    #[test]
    fn a_goal_must_belong_to_the_sessions_project() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);

        // Goal 2 is project 2's.
        let result = update_pomodoro(&mut db, &edit(id, 30, 1, Some(2), 1));

        assert!(matches!(result, Err(AppError::Validation(m)) if m.contains("different project")));
        assert_eq!(row(&mut db, id).3, Some(1));
    }

    #[test]
    fn the_same_rule_applies_when_creating_a_session() {
        let mut db = migrated_db();
        two_projects(&mut db);

        let result = insert_pomodoro(
            &mut db,
            &PomodoroCreate {
                minutes: 20,
                id_project: 1,
                id_goal: Some(2),
                id_task: 1,
                note: None,
                thought_ids: Vec::new(),
                estimated_minutes: None,
                started_at: None,
            },
        );

        assert!(matches!(result, Err(AppError::Validation(m)) if m.contains("different project")));
    }

    #[test]
    fn editing_a_session_that_was_deleted_says_so() {
        let mut db = migrated_db();
        let id = two_projects(&mut db);
        delete_pomodoro(&mut db, id).unwrap();

        let result = update_pomodoro(&mut db, &edit(id, 30, 1, None, 1));

        assert!(matches!(result, Err(AppError::Validation(m)) if m.contains("no longer exists")));
    }
}

#[cfg(test)]
mod note_tests {
    use super::*;
    use crate::db::migrations;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn with_note(note: Option<&str>) -> PomodoroCreate {
        PomodoroCreate {
            minutes: 25,
            id_project: 1,
            id_goal: None,
            id_task: 1,
            note: note.map(str::to_string),
            thought_ids: Vec::new(),
            estimated_minutes: None,
            started_at: None,
        }
    }

    fn stored_note(db: &mut Database, id: i64) -> Option<String> {
        db.get_conn()
            .query_row("SELECT note FROM pomodoros WHERE id = ?1", [id], |r| {
                r.get(0)
            })
            .unwrap()
    }

    fn last_id(db: &mut Database) -> i64 {
        db.get_conn().last_insert_rowid()
    }

    fn count(db: &mut Database) -> i64 {
        db.get_conn()
            .query_row("SELECT COUNT(*) FROM pomodoros", [], |r| r.get(0))
            .unwrap()
    }

    #[test]
    fn a_session_saves_its_trimmed_note() {
        let mut db = migrated_db();

        insert_pomodoro(&mut db, &with_note(Some("  Wired up the cache  "))).unwrap();

        let id = last_id(&mut db);
        assert_eq!(
            stored_note(&mut db, id).as_deref(),
            Some("Wired up the cache")
        );
    }

    #[test]
    fn the_note_is_optional_and_a_blank_one_is_no_note() {
        let mut db = migrated_db();

        insert_pomodoro(&mut db, &with_note(None)).unwrap();
        let first = last_id(&mut db);
        insert_pomodoro(&mut db, &with_note(Some("   "))).unwrap();
        let second = last_id(&mut db);

        assert_eq!(stored_note(&mut db, first), None);
        assert_eq!(stored_note(&mut db, second), None);
    }

    #[test]
    fn a_note_that_is_too_long_is_rejected_and_nothing_is_saved() {
        let mut db = migrated_db();
        let before = count(&mut db);

        let result = insert_pomodoro(
            &mut db,
            &with_note(Some(&"a".repeat(validation::MAX_NOTE_LEN + 1))),
        );

        assert!(matches!(result, Err(AppError::Validation(m)) if m.contains("note")));
        assert_eq!(count(&mut db), before);
    }

    #[test]
    fn a_note_can_be_added_changed_and_removed_when_editing() {
        let mut db = migrated_db();
        insert_pomodoro(&mut db, &with_note(None)).unwrap();
        let id = last_id(&mut db);
        let edit = |note: Option<&str>| PomodoroUpdate {
            id: id as i32,
            minutes: 25,
            id_project: 1,
            id_goal: None,
            id_task: 1,
            note: note.map(str::to_string),
        };

        update_pomodoro(&mut db, &edit(Some("First draft"))).unwrap();
        assert_eq!(stored_note(&mut db, id).as_deref(), Some("First draft"));

        update_pomodoro(&mut db, &edit(Some("Second draft"))).unwrap();
        assert_eq!(stored_note(&mut db, id).as_deref(), Some("Second draft"));

        update_pomodoro(&mut db, &edit(None)).unwrap();
        assert_eq!(stored_note(&mut db, id), None);
    }

    #[test]
    fn the_year_listing_carries_the_note() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "DELETE FROM pomodoros;
                 INSERT INTO pomodoros (minutes, id_project, id_task, created_at, note)
                 VALUES (30, 1, 1, '2025-03-01 10:00:00', 'Read the spec');",
            )
            .unwrap();

        let sessions = fetch_pomodoros_of_year(&mut db, 2025).unwrap();

        assert_eq!(sessions[0].note.as_deref(), Some("Read the spec"));
    }

    #[test]
    fn a_tasks_timeline_lists_only_its_notes_oldest_first_across_years() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "DELETE FROM pomodoros;
                 INSERT INTO tasks (name, color) VALUES ('Other', '#000000');
                 INSERT INTO pomodoros (minutes, id_project, id_task, created_at, note) VALUES (30, 1, 1, '2026-02-01 10:00:00', 'Second');
                 INSERT INTO pomodoros (minutes, id_project, id_task, created_at, note) VALUES (20, 1, 1, '2025-12-31 23:30:00', 'First');
                 INSERT INTO pomodoros (minutes, id_project, id_task, created_at, note) VALUES (45, 1, 1, '2026-03-01 09:00:00', NULL);
                 INSERT INTO pomodoros (minutes, id_project, id_task, created_at, note) VALUES (15, 1, 2, '2026-03-02 09:00:00', 'Not this task');",
            )
            .unwrap();

        let notes = fetch_task_notes(&mut db, 1).unwrap();

        let shown: Vec<_> = notes.iter().map(|n| (n.note.as_str(), n.minutes)).collect();
        assert_eq!(shown, [("First", 20), ("Second", 30)]);
        assert_eq!(notes[0].date, "2025-12-31 23:30:00");
        assert!(matches!(
            fetch_task_notes(&mut db, 0),
            Err(AppError::Validation(_))
        ));
    }
}
