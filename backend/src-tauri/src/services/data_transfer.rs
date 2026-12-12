//! Getting data out of the app (CSV / JSON export, database backup) and back in
//! (restore). Nothing here shows a dialog: the commands pick the file, so these
//! functions can be tested against plain paths.

use crate::config::restrict_to_owner;
use crate::db::{migrations, thought_queries, Database};
use crate::error::AppError;
use rusqlite::{backup::Backup, Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

/// Tables a file must have to be accepted as a Growth Timer backup.
const REQUIRED_TABLES: [&str; 5] = ["categories", "projects", "goals", "tasks", "pomodoros"];

/// Larger than any real history (a year of sessions is a few hundred KB).
const MAX_BACKUP_BYTES: u64 = 512 * 1024 * 1024;

/// The only triggers a legitimate backup can hold: version 1-2 databases had
/// them, and migration 3 drops them. Anything else is not ours.
const LEGACY_TRIGGERS: [&str; 2] = [
    "update_project_time_on_pomodoro_insert",
    "update_project_time_on_pomodoro_delete",
];

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Csv,
    Json,
}

impl ExportFormat {
    pub fn extension(self) -> &'static str {
        match self {
            ExportFormat::Csv => "csv",
            ExportFormat::Json => "json",
        }
    }
}

/// One saved session with the names of what it belongs to.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionRow {
    /// Local time, `YYYY-MM-DD HH:MM:SS`.
    pub date: String,
    pub minutes: i32,
    pub project: String,
    pub category: String,
    pub task: String,
    pub goal: Option<String>,
    pub note: Option<String>,
    /// How long the session was expected to take, if the user said.
    pub estimated_minutes: Option<i32>,
    /// What was parked during the session and not let go of, in the order it was written.
    pub thoughts: Vec<String>,
}

/// Separates the thoughts of one session inside a CSV cell.
const THOUGHT_SEPARATOR: &str = " | ";

fn io_error(action: &str, path: &Path, error: std::io::Error) -> AppError {
    AppError::Internal(format!("Could not {action} {}: {error}", path.display()))
}

pub fn fetch_session_rows(conn: &Connection) -> Result<Vec<SessionRow>, AppError> {
    let mut thoughts = thought_queries::get_thoughts_by_session(conn)?;
    let mut stmt = conn.prepare(
        "
        SELECT p.created_at, p.minutes, pr.name, c.name, t.name, g.title, p.note, p.id, p.estimated_minutes
        FROM pomodoros p
        JOIN projects pr ON pr.id = p.id_project
        JOIN categories c ON c.id = pr.id_category
        JOIN tasks t ON t.id = p.id_task
        LEFT JOIN goals g ON g.id = p.id_goal
        ORDER BY p.created_at, p.id
        ",
    )?;

    let rows = stmt
        .query_map([], |row| {
            Ok(SessionRow {
                date: row.get(0)?,
                minutes: row.get(1)?,
                project: row.get(2)?,
                category: row.get(3)?,
                task: row.get(4)?,
                goal: row.get(5)?,
                note: row.get(6)?,
                estimated_minutes: row.get(8)?,
                thoughts: thoughts.remove(&row.get(7)?).unwrap_or_default(),
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(rows)
}

/// Spreadsheets run a cell that starts with one of these as a formula, and the
/// names in a session are typed by the user (CSV injection). A leading `'`
/// makes the cell plain text.
fn spreadsheet_safe(text: &str) -> String {
    if text.starts_with(['=', '+', '-', '@', '\t', '\r']) {
        format!("'{text}")
    } else {
        text.to_string()
    }
}

fn to_csv(rows: &[SessionRow]) -> Result<Vec<u8>, AppError> {
    let internal =
        |e: &dyn std::fmt::Display| AppError::Internal(format!("Could not build the CSV: {e}"));

    let mut writer = csv::Writer::from_writer(Vec::new());
    writer
        .write_record([
            "date",
            "minutes",
            "project",
            "category",
            "task",
            "goal",
            "note",
            "estimated_minutes",
            "thoughts",
        ])
        .map_err(|e| internal(&e))?;
    for row in rows {
        writer
            .write_record([
                row.date.as_str(),
                &row.minutes.to_string(),
                &spreadsheet_safe(&row.project),
                &spreadsheet_safe(&row.category),
                &spreadsheet_safe(&row.task),
                &spreadsheet_safe(row.goal.as_deref().unwrap_or("")),
                &spreadsheet_safe(row.note.as_deref().unwrap_or("")),
                &row.estimated_minutes
                    .map(|minutes| minutes.to_string())
                    .unwrap_or_default(),
                &spreadsheet_safe(&row.thoughts.join(THOUGHT_SEPARATOR)),
            ])
            .map_err(|e| internal(&e))?;
    }
    let body = writer.into_inner().map_err(|e| internal(&e))?;

    // The BOM makes Excel read the file as UTF-8 (accents in names).
    let mut bytes = b"\xEF\xBB\xBF".to_vec();
    bytes.extend(body);
    Ok(bytes)
}

pub fn export_sessions(conn: &Connection, format: ExportFormat) -> Result<Vec<u8>, AppError> {
    let rows = fetch_session_rows(conn)?;
    match format {
        ExportFormat::Csv => to_csv(&rows),
        ExportFormat::Json => serde_json::to_vec_pretty(&rows)
            .map_err(|e| AppError::Internal(format!("Could not build the JSON: {e}"))),
    }
}

fn sibling_tmp(path: &Path) -> PathBuf {
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(".tmp");
    path.with_file_name(name)
}

/// Writes through a temporary file, so a failure never leaves a half-written
/// file where the user had a good one.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), AppError> {
    let tmp = sibling_tmp(path);
    fs::write(&tmp, bytes).map_err(|e| io_error("write", &tmp, e))?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        io_error("save", path, e)
    })
}

/// A consistent copy of the live database (`VACUUM INTO` is safe while the
/// connection is in use), written atomically.
pub fn snapshot_to(conn: &Connection, dest: &Path) -> Result<(), AppError> {
    let tmp = sibling_tmp(dest);
    let _ = fs::remove_file(&tmp); // VACUUM INTO refuses an existing target

    if let Err(error) = conn.execute("VACUUM INTO ?1", [tmp.to_string_lossy().as_ref()]) {
        let _ = fs::remove_file(&tmp);
        return Err(error.into());
    }
    fs::rename(&tmp, dest).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        io_error("save", dest, e)
    })?;
    restrict_to_owner(dest);
    Ok(())
}

fn not_a_backup() -> AppError {
    AppError::Validation("That file is not a Growth Timer backup.".into())
}

/// Opens `path` read-only and checks it is an intact Growth Timer database
/// that this version of the app understands.
fn open_backup(path: &Path) -> Result<Connection, AppError> {
    let size = fs::metadata(path).map_err(|_| not_a_backup())?.len();
    if size > MAX_BACKUP_BYTES {
        return Err(AppError::Validation(
            "That file is too large to be a Growth Timer backup.".into(),
        ));
    }
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|_| not_a_backup())?;

    // A file that is not SQLite only fails at the first query.
    let integrity: String = conn
        .query_row("PRAGMA integrity_check", [], |row| row.get(0))
        .map_err(|_| not_a_backup())?;
    if integrity != "ok" {
        return Err(AppError::Validation(
            "That backup is damaged (it failed the database integrity check).".into(),
        ));
    }

    let tables: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN (?1, ?2, ?3, ?4, ?5)",
            REQUIRED_TABLES,
            |row| row.get(0),
        )
        .map_err(|_| not_a_backup())?;
    if tables != REQUIRED_TABLES.len() as i64 {
        return Err(not_a_backup());
    }

    reject_foreign_code(&conn)?;

    let version = migrations::current_version(&conn).map_err(AppError::Database)?;
    if version > migrations::LATEST_VERSION {
        return Err(AppError::Validation(
            "That backup was made by a newer version of Growth Timer. Update the app to restore it.".into(),
        ));
    }

    Ok(conn)
}

/// A restore copies the whole schema, so a file made by someone else could
/// carry a trigger that runs its own SQL on every later write. Refuse any
/// trigger that this app never created.
fn reject_foreign_code(conn: &Connection) -> Result<(), AppError> {
    let mut stmt = conn
        .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'")
        .map_err(|_| not_a_backup())?;
    let triggers = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .and_then(|rows| rows.collect::<Result<Vec<_>, _>>())
        .map_err(|_| not_a_backup())?;

    if triggers
        .iter()
        .all(|name| LEGACY_TRIGGERS.contains(&name.as_str()))
    {
        Ok(())
    } else {
        Err(AppError::Validation(
            "That backup contains code Growth Timer did not create, so it was not restored.".into(),
        ))
    }
}

/// Replaces everything in the live database with the contents of `source`.
///
/// `safety_copy` receives the current data first, so a restore can be undone by
/// hand. A backup from an older version is upgraded after copying. The source is
/// checked before anything is touched, and SQLite applies the copy as one
/// transaction, so a failure leaves the current data as it was.
pub fn restore_from(db: &mut Database, source: &Path, safety_copy: &Path) -> Result<(), AppError> {
    let source_conn = open_backup(source)?;
    let live = db.get_conn();

    snapshot_to(live, safety_copy)?;

    {
        let copy = Backup::new(&source_conn, live)?;
        copy.run_to_completion(256, Duration::ZERO, None)?;
    }
    migrations::migrate(live).map_err(AppError::Database)?;

    Ok(())
}

/// `<prefix>-YYYY-MM-DD.<extension>` with today's local date.
pub fn dated_file_name(
    conn: &Connection,
    prefix: &str,
    extension: &str,
) -> Result<String, AppError> {
    let day: String = conn.query_row("SELECT date('now', 'localtime')", [], |row| row.get(0))?;
    Ok(format!("{prefix}-{day}.{extension}"))
}

/// Where the data replaced by a restore is kept: next to the live database.
pub fn safety_copy_path(conn: &Connection) -> Result<PathBuf, AppError> {
    let dir = conn
        .path()
        .filter(|path| !path.is_empty())
        .map(Path::new)
        .and_then(Path::parent)
        .ok_or_else(|| AppError::Internal("Could not find the database folder.".into()))?;
    let stamp: String = conn.query_row(
        "SELECT strftime('%Y%m%d-%H%M%S', 'now', 'localtime')",
        [],
        |row| row.get(0),
    )?;

    Ok(dir.join(format!("database.pre-restore-{stamp}.bak")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn file_db(dir: &Path, name: &str) -> Database {
        let mut db = Database::new(&dir.join(name).to_string_lossy()).unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn sessions(db: &mut Database) -> i64 {
        db.get_conn()
            .query_row("SELECT COUNT(*) FROM pomodoros", [], |row| row.get(0))
            .unwrap()
    }

    fn add_session(db: &mut Database, minutes: i32) {
        db.get_conn()
            .execute(
                "INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (?1, 1, 1)",
                [minutes],
            )
            .unwrap();
    }

    mod export {
        use super::*;

        fn db_with(names: &[(&str, &str)]) -> Database {
            let mut db = Database::new_in_memory().unwrap();
            migrations::migrate(db.get_conn()).unwrap();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            for (project, task) in names {
                let conn = db.get_conn();
                conn.execute("UPDATE projects SET name = ?1 WHERE id = 1", [project])
                    .unwrap();
                conn.execute("UPDATE tasks SET name = ?1 WHERE id = 1", [task])
                    .unwrap();
                conn.execute(
                    "INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (45, 1, 1, '2025-08-27 09:30:00')",
                    [],
                )
                .unwrap();
            }
            db
        }

        #[test]
        fn csv_has_a_header_a_bom_and_one_line_per_session() {
            let mut db = db_with(&[("Java", "Study")]);

            let bytes = export_sessions(db.get_conn(), ExportFormat::Csv).unwrap();
            let text = String::from_utf8(bytes).unwrap();

            assert!(text.starts_with('\u{FEFF}'));
            let lines: Vec<_> = text.trim_start_matches('\u{FEFF}').lines().collect();
            assert_eq!(
                lines[0],
                "date,minutes,project,category,task,goal,note,estimated_minutes,thoughts"
            );
            assert!(lines[1].starts_with("2025-08-27 09:30:00,45,Java,"));
            assert_eq!(lines.len(), 2);
        }

        #[test]
        fn csv_quotes_commas_quotes_and_line_breaks() {
            let mut db = db_with(&[("A, \"B\"\nC", "Study")]);

            let text =
                String::from_utf8(export_sessions(db.get_conn(), ExportFormat::Csv).unwrap())
                    .unwrap();

            assert!(text.contains("\"A, \"\"B\"\"\nC\""));
        }

        #[test]
        fn csv_neutralises_formulas_typed_as_names() {
            let mut db = db_with(&[("=HYPERLINK(\"http://evil\")", "+1+1")]);

            let text =
                String::from_utf8(export_sessions(db.get_conn(), ExportFormat::Csv).unwrap())
                    .unwrap();

            assert!(text.contains("'=HYPERLINK"));
            assert!(text.contains(",'+1+1,"));
            assert!(!text.contains(",=HYPERLINK"));
        }

        #[test]
        fn json_uses_camel_case_and_null_for_a_session_without_goal() {
            let mut db = db_with(&[("Java", "Study")]);

            let bytes = export_sessions(db.get_conn(), ExportFormat::Json).unwrap();
            let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();

            assert_eq!(json[0]["date"], "2025-08-27 09:30:00");
            assert_eq!(json[0]["minutes"], 45);
            assert_eq!(json[0]["project"], "Java");
            assert_eq!(json[0]["task"], "Study");
            assert!(json[0]["goal"].is_null());
        }

        #[test]
        fn notes_are_exported_and_neutralised_like_names() {
            let mut db = db_with(&[("Java", "Study")]);
            db.get_conn()
                .execute("UPDATE pomodoros SET note = '=1+1, \"done\"'", [])
                .unwrap();

            let csv = String::from_utf8(export_sessions(db.get_conn(), ExportFormat::Csv).unwrap())
                .unwrap();
            let json: serde_json::Value = serde_json::from_slice(
                &export_sessions(db.get_conn(), ExportFormat::Json).unwrap(),
            )
            .unwrap();

            assert!(csv.contains(",\"'=1+1, \"\"done\"\"\""));
            assert_eq!(json[0]["note"], "=1+1, \"done\"");
        }

        #[test]
        fn parked_thoughts_are_exported_with_their_session_except_those_let_go() {
            let mut db = db_with(&[("Java", "Study")]);
            db.get_conn()
                .execute_batch(
                    "
                    INSERT INTO thoughts (text, status, id_pomodoro) VALUES ('reply to Ana', 'open', (SELECT MAX(id) FROM pomodoros));
                    INSERT INTO thoughts (text, status, id_pomodoro) VALUES ('=look up X', 'done', (SELECT MAX(id) FROM pomodoros));
                    INSERT INTO thoughts (text, status, id_pomodoro) VALUES ('forget it', 'dropped', (SELECT MAX(id) FROM pomodoros));
                    INSERT INTO thoughts (text) VALUES ('not in any session');
                    ",
                )
                .unwrap();

            let csv = String::from_utf8(export_sessions(db.get_conn(), ExportFormat::Csv).unwrap())
                .unwrap();
            let json: serde_json::Value = serde_json::from_slice(
                &export_sessions(db.get_conn(), ExportFormat::Json).unwrap(),
            )
            .unwrap();

            assert_eq!(
                json[0]["thoughts"],
                serde_json::json!(["reply to Ana", "=look up X"])
            );
            // A cell is only a formula when it starts with one of the trigger characters.
            assert!(csv.contains(",reply to Ana | =look up X"));
            assert!(!csv.contains("forget it") && !csv.contains("not in any session"));
        }

        #[test]
        fn the_estimate_is_exported_and_empty_when_there_is_none() {
            let mut db = db_with(&[("Java", "Study"), ("Java", "Study")]);
            db.get_conn()
                .execute("UPDATE pomodoros SET estimated_minutes = 30 WHERE id = (SELECT MIN(id) FROM pomodoros)", [])
                .unwrap();

            let json: serde_json::Value = serde_json::from_slice(
                &export_sessions(db.get_conn(), ExportFormat::Json).unwrap(),
            )
            .unwrap();
            let csv = String::from_utf8(export_sessions(db.get_conn(), ExportFormat::Csv).unwrap())
                .unwrap();

            assert_eq!(json[0]["estimatedMinutes"], 30);
            assert!(json[1]["estimatedMinutes"].is_null());
            let lines: Vec<_> = csv.lines().collect();
            assert!(lines[1].ends_with(",30,"), "{}", lines[1]);
            assert!(lines[2].ends_with(",,"), "{}", lines[2]);
        }

        #[test]
        fn a_session_without_a_note_exports_null() {
            let mut db = db_with(&[("Java", "Study")]);

            let json: serde_json::Value = serde_json::from_slice(
                &export_sessions(db.get_conn(), ExportFormat::Json).unwrap(),
            )
            .unwrap();

            assert!(json[0]["note"].is_null());
        }

        #[test]
        fn an_empty_history_exports_an_empty_list() {
            let mut db = db_with(&[]);

            let json: serde_json::Value = serde_json::from_slice(
                &export_sessions(db.get_conn(), ExportFormat::Json).unwrap(),
            )
            .unwrap();

            assert_eq!(json, serde_json::json!([]));
        }
    }

    mod backup {
        use super::*;

        #[test]
        fn a_snapshot_is_a_complete_database_and_leaves_no_temp_file() {
            let dir = tempfile::tempdir().unwrap();
            let mut live = file_db(dir.path(), "live.db");
            add_session(&mut live, 33);
            let dest = dir.path().join("backup.db");

            snapshot_to(live.get_conn(), &dest).unwrap();

            let mut copy = Database::new(&dest.to_string_lossy()).unwrap();
            assert_eq!(sessions(&mut copy), sessions(&mut live));
            assert!(!sibling_tmp(&dest).exists());
        }

        #[test]
        fn a_snapshot_replaces_an_existing_file() {
            let dir = tempfile::tempdir().unwrap();
            let mut live = file_db(dir.path(), "live.db");
            let dest = dir.path().join("backup.db");
            fs::write(&dest, b"old contents").unwrap();

            snapshot_to(live.get_conn(), &dest).unwrap();

            assert!(open_backup(&dest).is_ok());
        }

        #[test]
        fn restoring_replaces_the_data_and_keeps_a_copy_of_what_was_there() {
            let dir = tempfile::tempdir().unwrap();
            let mut source = file_db(dir.path(), "source.db");
            add_session(&mut source, 10);
            let mut live = file_db(dir.path(), "live.db");
            for _ in 0..5 {
                add_session(&mut live, 20);
            }
            let live_sessions = sessions(&mut live);
            let safety = dir.path().join("safety.bak");

            restore_from(&mut live, &dir.path().join("source.db"), &safety).unwrap();

            assert_eq!(sessions(&mut live), sessions(&mut source));
            assert_ne!(sessions(&mut live), live_sessions);
            let mut kept = Database::new(&safety.to_string_lossy()).unwrap();
            assert_eq!(sessions(&mut kept), live_sessions);
        }

        #[test]
        fn restoring_brings_back_the_parked_thoughts_with_their_sessions() {
            let dir = tempfile::tempdir().unwrap();
            let mut source = file_db(dir.path(), "source.db");
            add_session(&mut source, 10);
            source
                .get_conn()
                .execute_batch(
                    "
                    INSERT INTO thoughts (text, id_pomodoro) VALUES ('linked', (SELECT MAX(id) FROM pomodoros));
                    INSERT INTO thoughts (text, status) VALUES ('let go of', 'dropped');
                    ",
                )
                .unwrap();
            let mut live = file_db(dir.path(), "live.db");

            restore_from(
                &mut live,
                &dir.path().join("source.db"),
                &dir.path().join("safety.bak"),
            )
            .unwrap();

            let restored: Vec<(String, String, Option<i64>)> = live
                .get_conn()
                .prepare("SELECT text, status, id_pomodoro FROM thoughts ORDER BY id")
                .unwrap()
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
                .unwrap()
                .collect::<Result<_, _>>()
                .unwrap();
            assert_eq!(restored.len(), 2);
            assert_eq!(
                (restored[0].0.as_str(), restored[0].1.as_str()),
                ("linked", "open")
            );
            assert!(restored[0].2.is_some());
            assert_eq!(
                (restored[1].0.as_str(), restored[1].1.as_str()),
                ("let go of", "dropped")
            );
        }

        #[test]
        fn restoring_brings_back_the_daily_intentions() {
            let dir = tempfile::tempdir().unwrap();
            let mut source = file_db(dir.path(), "source.db");
            source
                .get_conn()
                .execute_batch(
                    "
                    INSERT INTO intentions (text, day) VALUES ('open one', '2026-12-10');
                    INSERT INTO intentions (text, day, status) VALUES ('let go', '2026-12-10', 'dropped');
                    ",
                )
                .unwrap();
            let mut live = file_db(dir.path(), "live.db");

            restore_from(
                &mut live,
                &dir.path().join("source.db"),
                &dir.path().join("safety.bak"),
            )
            .unwrap();

            let restored: Vec<(String, String, String)> = live
                .get_conn()
                .prepare("SELECT text, status, day FROM intentions ORDER BY id")
                .unwrap()
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
                .unwrap()
                .collect::<Result<_, _>>()
                .unwrap();
            assert_eq!(
                restored,
                [
                    (
                        "open one".to_string(),
                        "open".to_string(),
                        "2026-12-10".to_string()
                    ),
                    (
                        "let go".to_string(),
                        "dropped".to_string(),
                        "2026-12-10".to_string()
                    ),
                ]
            );
        }

        #[test]
        fn the_restored_database_still_enforces_foreign_keys() {
            let dir = tempfile::tempdir().unwrap();
            file_db(dir.path(), "source.db");
            let mut live = file_db(dir.path(), "live.db");

            restore_from(
                &mut live,
                &dir.path().join("source.db"),
                &dir.path().join("safety.bak"),
            )
            .unwrap();

            let enabled: i64 = live
                .get_conn()
                .query_row("PRAGMA foreign_keys", [], |row| row.get(0))
                .unwrap();
            assert_eq!(enabled, 1);
        }

        #[test]
        fn a_file_that_is_not_a_database_is_rejected_and_nothing_changes() {
            let dir = tempfile::tempdir().unwrap();
            let mut live = file_db(dir.path(), "live.db");
            add_session(&mut live, 20);
            let before = sessions(&mut live);
            let junk = dir.path().join("notes.txt");
            fs::write(
                &junk,
                "this is not sqlite, just some text that is long enough to look like a file",
            )
            .unwrap();
            let safety = dir.path().join("safety.bak");

            let result = restore_from(&mut live, &junk, &safety);

            assert!(matches!(result, Err(AppError::Validation(_))));
            assert_eq!(sessions(&mut live), before);
            assert!(!safety.exists());
        }

        #[test]
        fn a_database_of_something_else_is_rejected() {
            let dir = tempfile::tempdir().unwrap();
            let other = dir.path().join("other.db");
            Connection::open(&other)
                .unwrap()
                .execute_batch("CREATE TABLE notes (id INTEGER);")
                .unwrap();
            let mut live = file_db(dir.path(), "live.db");

            let result = restore_from(&mut live, &other, &dir.path().join("safety.bak"));

            assert!(matches!(result, Err(AppError::Validation(_))));
        }

        #[test]
        fn a_backup_from_a_newer_version_is_rejected() {
            let dir = tempfile::tempdir().unwrap();
            let mut source = file_db(dir.path(), "source.db");
            source
                .get_conn()
                .pragma_update(
                    None,
                    "user_version",
                    (migrations::LATEST_VERSION + 1) as i64,
                )
                .unwrap();
            let mut live = file_db(dir.path(), "live.db");
            add_session(&mut live, 20);
            let before = sessions(&mut live);

            let result = restore_from(
                &mut live,
                &dir.path().join("source.db"),
                &dir.path().join("safety.bak"),
            );

            assert!(
                matches!(result, Err(AppError::Validation(message)) if message.contains("newer version"))
            );
            assert_eq!(sessions(&mut live), before);
        }

        #[test]
        fn a_backup_from_before_versioning_is_accepted_and_upgraded() {
            let dir = tempfile::tempdir().unwrap();
            // What releases up to 0.3.x left behind: the first schema, user_version 0.
            Connection::open(dir.path().join("legacy.db"))
                .unwrap()
                .execute_batch(include_str!("../db/migrations/001_baseline.sql"))
                .unwrap();
            let mut live = file_db(dir.path(), "live.db");

            restore_from(
                &mut live,
                &dir.path().join("legacy.db"),
                &dir.path().join("safety.bak"),
            )
            .unwrap();

            let version = migrations::current_version(live.get_conn()).unwrap();
            assert_eq!(version, migrations::LATEST_VERSION);
            // The upgraded schema works: the derived totals exist.
            assert!(live
                .get_conn()
                .query_row("SELECT COUNT(*) FROM project_totals", [], |row| row
                    .get::<_, i64>(0))
                .is_ok());
        }

        #[test]
        fn a_backup_with_a_trigger_this_app_never_made_is_refused_and_nothing_changes() {
            let dir = tempfile::tempdir().unwrap();
            let mut source = file_db(dir.path(), "source.db");
            source
                .get_conn()
                .execute_batch(
                    "CREATE TRIGGER wipe AFTER INSERT ON pomodoros
                     BEGIN DELETE FROM goals; END;",
                )
                .unwrap();
            drop(source);
            let mut live = file_db(dir.path(), "live.db");
            add_session(&mut live, 25);
            let before = sessions(&mut live);

            let result = restore_from(
                &mut live,
                &dir.path().join("source.db"),
                &dir.path().join("safety.bak"),
            );

            assert!(
                matches!(result, Err(AppError::Validation(message)) if message.contains("code Growth Timer did not create"))
            );
            assert_eq!(sessions(&mut live), before);
            assert!(!dir.path().join("safety.bak").exists());
        }

        #[test]
        fn a_file_that_is_too_large_is_refused_before_it_is_opened() {
            let dir = tempfile::tempdir().unwrap();
            let big = dir.path().join("big.db");
            let file = fs::File::create(&big).unwrap();
            file.set_len(MAX_BACKUP_BYTES + 1).unwrap();

            let result = open_backup(&big);

            assert!(
                matches!(result, Err(AppError::Validation(message)) if message.contains("too large"))
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn backups_are_readable_only_by_their_owner() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let mut live = file_db(dir.path(), "live.db");
        let dest = dir.path().join("copy.db");

        snapshot_to(live.get_conn(), &dest).unwrap();

        assert_eq!(
            fs::metadata(&dest).unwrap().permissions().mode() & 0o777,
            0o600
        );
    }

    #[test]
    fn views_and_triggers_cannot_use_functions_with_side_effects() {
        let mut db = Database::new_in_memory().unwrap();
        let trusted: i64 = db
            .get_conn()
            .query_row("PRAGMA trusted_schema", [], |row| row.get(0))
            .unwrap();
        assert_eq!(trusted, 0);
    }

    #[test]
    fn file_names_carry_the_local_date_and_the_safety_copy_sits_next_to_the_database() {
        let dir = tempfile::tempdir().unwrap();
        let mut live = file_db(dir.path(), "live.db");

        let name = dated_file_name(live.get_conn(), "growthtimer-backup", "db").unwrap();
        let safety = safety_copy_path(live.get_conn()).unwrap();

        assert!(name.starts_with("growthtimer-backup-20") && name.ends_with(".db"));
        assert_eq!(
            safety.parent().unwrap().canonicalize().unwrap(),
            dir.path().canonicalize().unwrap()
        );
        assert!(safety
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("database.pre-restore-"));
    }
}
