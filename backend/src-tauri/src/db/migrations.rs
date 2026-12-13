//! Schema versioning based on `PRAGMA user_version`.
//!
//! `MIGRATIONS[i]` upgrades a database from schema version `i` to `i + 1`.
//! Each one runs in its own transaction together with the version bump, so a
//! failure leaves the database untouched at the previous version.
//!
//! To change the schema, **append** a function to `MIGRATIONS` (for SQL, add a
//! `migrations/NNN_name.sql` file and `include_str!` it). Never edit a
//! migration that has shipped: it already ran on users' databases.

use rusqlite::{Connection, Transaction};

type Migration = fn(&Transaction) -> rusqlite::Result<()>;

const MIGRATIONS: &[Migration] = &[
    m001_baseline,
    m002_remove_orphans,
    m003_derived_totals,
    m004_archive_projects,
    m005_intelligences,
    m006_session_note,
    m007_goal_due_date,
    m008_thoughts,
    m009_session_estimate,
    m010_session_started_at,
    m011_intentions,
    m012_goal_outcome,
];

pub const LATEST_VERSION: usize = MIGRATIONS.len();

pub fn current_version(conn: &Connection) -> Result<usize, String> {
    conn.query_row("PRAGMA user_version", [], |row| row.get::<_, i64>(0))
        .map(|version| version as usize)
        .map_err(|e| format!("Could not read the database schema version: {e}"))
}

/// Brings the database up to `LATEST_VERSION`. Already-applied migrations are
/// skipped, so calling it on every start is safe.
pub fn migrate(conn: &mut Connection) -> Result<(), String> {
    let current = current_version(conn)?;

    if current > LATEST_VERSION {
        return Err(format!(
            "This database was created by a newer version of Growth Timer \
             (schema v{current}, this app supports up to v{LATEST_VERSION}). \
             Please update the app."
        ));
    }

    for (index, migration) in MIGRATIONS.iter().enumerate().skip(current) {
        let version = index + 1;
        apply(conn, version, *migration)
            .map_err(|e| format!("Database migration {version} failed: {e}"))?;
    }

    Ok(())
}

fn apply(conn: &mut Connection, version: usize, migration: Migration) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    migration(&tx)?;
    tx.pragma_update(None, "user_version", version as i64)?;
    tx.commit()
}

/// The schema as shipped up to v0.3.x (which had no versioning). Idempotent, so
/// it also upgrades those existing databases in place.
fn m001_baseline(tx: &Transaction) -> rusqlite::Result<()> {
    let is_new_database: bool = tx.query_row(
        "SELECT COUNT(*) = 0 FROM sqlite_master WHERE type = 'table' AND name = 'projects'",
        [],
        |row| row.get(0),
    )?;

    tx.execute_batch(include_str!("migrations/001_baseline.sql"))?;

    // Only a brand-new database gets the example project; an existing one
    // whose user deleted everything must not get it back.
    if is_new_database {
        tx.execute_batch(
            "
            INSERT INTO projects (name, id_category, color) VALUES ('Example Project', 1, '#FFFFFF');
            INSERT INTO goals (title, id_project, target_minutes) VALUES ('Example Goal', 1, 1);
            INSERT INTO pomodoros (minutes, id_project, id_goal, id_task) VALUES (25, 1, 1, 1);
            ",
        )?;
    }

    Ok(())
}

/// Foreign keys were never enforced before: clean up what that left behind.
fn m002_remove_orphans(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/002_remove_orphans.sql"))
}

/// Replaces the trigger-maintained counters with views over `pomodoros`.
fn m003_derived_totals(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/003_derived_totals.sql"))
}

/// Adds the `archived` flag to projects.
fn m004_archive_projects(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/004_archive_projects.sql"))
}

/// Gardner's intelligences, and the weights that spread each project over them.
fn m005_intelligences(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/005_intelligences.sql"))
}

/// An optional note on each session.
fn m006_session_note(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/006_session_note.sql"))
}

/// An optional deadline on each goal.
fn m007_goal_due_date(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/007_goal_due_date.sql"))
}

/// Thought parking.
fn m008_thoughts(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/008_thoughts.sql"))
}

/// An optional estimate on each session.
fn m009_session_estimate(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/009_session_estimate.sql"))
}

/// When each session started.
fn m010_session_started_at(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/010_session_started_at.sql"))
}

/// What the user means to do each day.
fn m011_intentions(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/011_intentions.sql"))
}

/// How a goal ended, as said by the person.
fn m012_goal_outcome(tx: &Transaction) -> rusqlite::Result<()> {
    tx.execute_batch(include_str!("migrations/012_goal_outcome.sql"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| {
            row.get(0)
        })
        .unwrap()
    }

    #[test]
    fn fresh_database_gets_latest_version_and_seed_data() {
        let mut conn = Connection::open_in_memory().unwrap();

        migrate(&mut conn).unwrap();

        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
        assert_eq!(count(&conn, "categories"), 10);
        assert_eq!(count(&conn, "tasks"), 14);
        assert_eq!(count(&conn, "projects"), 1, "example project");
        assert_eq!(count(&conn, "pomodoros"), 1, "example session");
    }

    #[test]
    fn sessions_from_before_estimates_have_none() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        for (index, migration) in MIGRATIONS.iter().enumerate().take(8) {
            apply(&mut conn, index + 1, *migration).unwrap();
        }
        conn.execute("UPDATE pomodoros SET minutes = 25", [])
            .unwrap();

        migrate(&mut conn).unwrap();

        let estimate: Option<i64> = conn
            .query_row("SELECT estimated_minutes FROM pomodoros", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(estimate, None);
        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
    }

    #[test]
    fn earlier_sessions_get_a_start_approximated_from_their_end() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        for (index, migration) in MIGRATIONS.iter().enumerate().take(9) {
            apply(&mut conn, index + 1, *migration).unwrap();
        }
        conn.execute(
            "UPDATE pomodoros SET minutes = 90, created_at = '2026-04-06 10:30:00'",
            [],
        )
        .unwrap();

        migrate(&mut conn).unwrap();

        let started_at: String = conn
            .query_row("SELECT started_at FROM pomodoros", [], |row| row.get(0))
            .unwrap();
        assert_eq!(started_at, "2026-04-06 09:00:00");
    }

    #[test]
    fn migrating_again_changes_nothing() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();
        conn.execute("DELETE FROM projects", []).unwrap();

        migrate(&mut conn).unwrap();

        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
        assert_eq!(
            count(&conn, "projects"),
            0,
            "example project must not come back"
        );
    }

    #[test]
    fn unversioned_v0_3_x_database_is_upgraded_without_data_loss() {
        let mut conn = Connection::open_in_memory().unwrap();
        // What v0.3.x left on disk: baseline schema, user_version 0, user data.
        conn.execute_batch(include_str!("migrations/001_baseline.sql"))
            .unwrap();
        conn.execute_batch(
            "
            INSERT INTO projects (name, id_category, color) VALUES ('Mine', 2, '#000000');
            INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (40, 1, 3);
            ",
        )
        .unwrap();
        assert_eq!(current_version(&conn).unwrap(), 0);

        migrate(&mut conn).unwrap();

        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
        assert_eq!(count(&conn, "projects"), 1, "no example project added");
        assert_eq!(count(&conn, "pomodoros"), 1);
        let name: String = conn
            .query_row("SELECT name FROM projects", [], |row| row.get(0))
            .unwrap();
        assert_eq!(name, "Mine");
    }

    #[test]
    fn orphans_left_by_the_missing_foreign_keys_are_cleaned_up() {
        let mut conn = Connection::open_in_memory().unwrap();
        apply(&mut conn, 1, m001_baseline).unwrap(); // example project/goal/session = id 1
                                                     // rusqlite's bundled SQLite enables foreign keys by default, so switch
                                                     // them off to be able to create the orphans an unenforced DB could hold.
        conn.execute_batch(
            "
            PRAGMA foreign_keys = OFF;
            INSERT INTO goals (title, id_project) VALUES ('goal of a deleted project', 99);
            INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (10, 99, 1);
            INSERT INTO pomodoros (minutes, id_project, id_goal, id_task) VALUES (20, 1, 77, 1);
            INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (30, 1, -1);
            ",
        )
        .unwrap();
        // The app turns them on before migrating.
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();

        migrate(&mut conn).unwrap();

        assert_eq!(count(&conn, "goals"), 1, "orphan goal removed");
        assert_eq!(
            count(&conn, "pomodoros"),
            3,
            "orphan session removed, others kept"
        );
        let dangling_goals: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM pomodoros WHERE id_goal = 77",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(dangling_goals, 0, "reference to a missing goal is cleared");
        let invalid_task_kept: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM pomodoros WHERE id_task = -1",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(
            invalid_task_kept, 1,
            "time saved with an invalid task is not discarded"
        );
    }

    #[test]
    fn database_from_a_newer_app_is_rejected() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "user_version", (LATEST_VERSION + 1) as i64)
            .unwrap();

        assert!(migrate(&mut conn).is_err());
    }

    #[test]
    fn existing_projects_are_not_archived_by_the_archive_migration() {
        let mut conn = Connection::open_in_memory().unwrap();
        // A database as v0.4 shipped it (schema v3), with a user's project.
        for (index, migration) in MIGRATIONS[..3].iter().enumerate() {
            apply(&mut conn, index + 1, *migration).unwrap();
        }
        conn.execute(
            "INSERT INTO projects (name, id_category, color) VALUES ('Old', 1, '#000000')",
            [],
        )
        .unwrap();

        migrate(&mut conn).unwrap();

        let archived: i64 = conn
            .query_row(
                "SELECT archived FROM projects WHERE name = 'Old'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(archived, 0);
        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
    }

    #[test]
    fn failed_migration_is_rolled_back() {
        fn broken(tx: &Transaction) -> rusqlite::Result<()> {
            tx.execute_batch("CREATE TABLE half_done (x); SELECT * FROM missing_table;")
        }
        let mut conn = Connection::open_in_memory().unwrap();

        assert!(apply(&mut conn, 1, broken).is_err());

        assert_eq!(current_version(&conn).unwrap(), 0);
        let tables: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE name = 'half_done'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(tables, 0);
    }

    fn weights(conn: &Connection, id_project: i32) -> Vec<(i32, i32)> {
        let mut stmt = conn
            .prepare(
                "SELECT id_intelligence, weight FROM project_intelligences
                 WHERE id_project = ?1 ORDER BY weight DESC, id_intelligence",
            )
            .unwrap();
        stmt.query_map([id_project], |row| Ok((row.get(0)?, row.get(1)?)))
            .unwrap()
            .collect::<Result<Vec<_>, _>>()
            .unwrap()
    }

    #[test]
    fn gardners_eight_intelligences_are_seeded() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        assert_eq!(count(&conn, "intelligences"), 8);
        let keys: Vec<String> = conn
            .prepare("SELECT key FROM intelligences ORDER BY id")
            .unwrap()
            .query_map([], |row| row.get(0))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap();
        assert_eq!(
            keys,
            [
                "linguistic",
                "logical_mathematical",
                "spatial",
                "bodily_kinesthetic",
                "musical",
                "interpersonal",
                "intrapersonal",
                "naturalist"
            ]
        );
    }

    #[test]
    fn every_category_default_is_a_valid_set_of_weights() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        let categories: Vec<i32> = conn
            .prepare("SELECT id FROM categories")
            .unwrap()
            .query_map([], |row| row.get(0))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap();
        assert_eq!(categories.len(), 10);

        for id_category in categories {
            let (rows, total): (i64, i64) = conn
                .query_row(
                    "SELECT COUNT(*), SUM(weight) FROM category_intelligences WHERE id_category = ?1",
                    [id_category],
                    |row| Ok((row.get(0)?, row.get(1)?)),
                )
                .unwrap();
            assert!(
                (1..=3).contains(&rows),
                "category {id_category} has {rows} intelligences"
            );
            assert_eq!(total, 100, "category {id_category} weights");
        }
    }

    #[test]
    fn the_example_project_starts_with_the_defaults_of_its_category() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        // Example Project is in category 1 (Personal): intrapersonal 60, interpersonal 20, linguistic 20.
        assert_eq!(weights(&conn, 1), [(7, 60), (1, 20), (6, 20)]);
    }

    #[test]
    fn projects_that_already_exist_are_given_their_categorys_defaults() {
        let mut conn = Connection::open_in_memory().unwrap();
        // A database as v0.5 shipped it (schema v4), with the user's projects.
        for (index, migration) in MIGRATIONS[..4].iter().enumerate() {
            apply(&mut conn, index + 1, *migration).unwrap();
        }
        conn.execute_batch(
            "INSERT INTO projects (name, id_category, color) VALUES ('Gym', 9, '#000000');
             INSERT INTO projects (name, id_category, color) VALUES ('Java', 4, '#000000');",
        )
        .unwrap();

        migrate(&mut conn).unwrap();

        assert_eq!(current_version(&conn).unwrap(), LATEST_VERSION);
        assert_eq!(weights(&conn, 2), [(4, 80), (7, 20)], "Gym: Fitness");
        assert_eq!(
            weights(&conn, 3),
            [(1, 40), (2, 40), (7, 20)],
            "Java: Studies"
        );
    }

    #[test]
    fn a_weight_outside_1_to_100_is_refused_by_the_database() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();

        for weight in [0, 101, -5] {
            let result = conn.execute(
                "INSERT INTO project_intelligences (id_project, id_intelligence, weight) VALUES (1, 3, ?1)",
                [weight],
            );
            assert!(result.is_err(), "weight {weight} should be refused");
        }
    }
}
