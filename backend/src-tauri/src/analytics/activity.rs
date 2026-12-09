use crate::db::database::Database;
use crate::db::period::SESSION_IN_PERIOD;
use crate::error::AppError;
use crate::models::activity::ActivityRow;
use crate::services::validation;
use rusqlite::params;

/// Minutes and sessions per day and project, optionally within a period
/// (`YYYY-MM-DD`, both ends included). Days without work have no row; the
/// interface derives totals, series and comparisons from these.
pub fn fetch_activity(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<ActivityRow>, AppError> {
    let (from, to) = validation::period(from, to)?;
    let mut stmt = db.get_conn().prepare(&format!(
        "
        SELECT substr(p.created_at, 1, 10) AS day,
               p.id_project,
               SUM(p.minutes),
               COUNT(*)
        FROM pomodoros p
        WHERE {SESSION_IN_PERIOD}
        GROUP BY day, p.id_project
        ORDER BY day, p.id_project
        "
    ))?;
    let rows = stmt
        .query_map(params![from, to], |row| {
            Ok(ActivityRow {
                date: row.get(0)?,
                id_project: row.get(1)?,
                minutes: row.get(2)?,
                sessions: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;

    fn db_with_sessions() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db.get_conn()
            .execute_batch(
                "
                DELETE FROM pomodoros;
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (25, 1, 1, '2026-03-31 23:59:59');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (50, 1, 1, '2026-04-01 00:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (25, 1, 1, '2026-04-01 18:30:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (30, 1, 1, '2026-06-30 12:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (45, 1, 1, '2026-07-01 08:00:00');
                ",
            )
            .unwrap();
        db
    }

    fn day(rows: &[ActivityRow], date: &str) -> Option<(i64, i64)> {
        rows.iter()
            .find(|r| r.date == date)
            .map(|r| (r.minutes, r.sessions))
    }

    #[test]
    fn groups_sessions_by_day_and_project() {
        let mut db = db_with_sessions();

        let rows = fetch_activity(&mut db, None, None).unwrap();

        assert_eq!(rows.len(), 4);
        assert_eq!(day(&rows, "2026-04-01"), Some((75, 2)));
        assert_eq!(day(&rows, "2026-04-02"), None, "empty days have no row");
    }

    #[test]
    fn a_period_includes_both_of_its_days_entirely() {
        let mut db = db_with_sessions();

        // Q2: the 1st of April from midnight and the 30th of June up to its last second.
        let rows = fetch_activity(&mut db, Some("2026-04-01"), Some("2026-06-30")).unwrap();

        assert_eq!(
            rows.iter().map(|r| r.date.as_str()).collect::<Vec<_>>(),
            ["2026-04-01", "2026-06-30"]
        );
    }

    #[test]
    fn open_ends_are_allowed() {
        let mut db = db_with_sessions();

        assert_eq!(
            fetch_activity(&mut db, Some("2026-06-01"), None)
                .unwrap()
                .len(),
            2
        );
        assert_eq!(
            fetch_activity(&mut db, None, Some("2026-03-31"))
                .unwrap()
                .len(),
            1
        );
    }

    #[test]
    fn rejects_a_backwards_or_malformed_period() {
        let mut db = db_with_sessions();

        assert!(fetch_activity(&mut db, Some("2026-06-01"), Some("2026-05-01")).is_err());
        assert!(fetch_activity(&mut db, Some("June"), None).is_err());
    }
}
