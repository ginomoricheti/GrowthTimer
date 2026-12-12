use crate::db::database::Database;
use crate::db::period::SESSION_IN_PERIOD;
use crate::error::AppError;
use crate::models::activity::TimeOfDayCell;
use crate::services::validation;
use rusqlite::params;

/// Minutes and sessions per weekday and hour of the day, optionally within a period
/// (`YYYY-MM-DD`, both ends included). A session counts entirely in the hour it
/// started in, even if it went on for longer. Hours without work have no row.
pub fn fetch_time_of_day(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<TimeOfDayCell>, AppError> {
    let (from, to) = validation::period(from, to)?;
    // `started_at` is always set by the migration; the fallback is the same approximation it uses.
    let mut stmt = db.get_conn().prepare(&format!(
        "
        WITH started AS (
            SELECT p.minutes,
                   COALESCE(p.started_at, datetime(p.created_at, '-' || p.minutes || ' minutes')) AS at
            FROM pomodoros p
            WHERE {SESSION_IN_PERIOD}
        )
        SELECT (CAST(strftime('%w', at) AS INTEGER) + 6) % 7 AS weekday,
               CAST(strftime('%H', at) AS INTEGER) AS hour,
               SUM(minutes),
               COUNT(*)
        FROM started
        GROUP BY weekday, hour
        ORDER BY weekday, hour
        "
    ))?;
    let cells = stmt
        .query_map(params![from, to], |row| {
            Ok(TimeOfDayCell {
                weekday: row.get(0)?,
                hour: row.get(1)?,
                minutes: row.get(2)?,
                sessions: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(cells)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;

    fn db_with(sessions: &[(&str, &str, i32)]) -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
        for (started_at, created_at, minutes) in sessions {
            db.get_conn()
                .execute(
                    "INSERT INTO pomodoros (minutes, id_project, id_task, created_at, started_at) VALUES (?1, 1, 1, ?2, ?3)",
                    rusqlite::params![minutes, created_at, started_at],
                )
                .unwrap();
        }
        db
    }

    fn cell(cells: &[TimeOfDayCell], weekday: i32, hour: i32) -> Option<(i64, i64)> {
        cells
            .iter()
            .find(|c| c.weekday == weekday && c.hour == hour)
            .map(|c| (c.minutes, c.sessions))
    }

    #[test]
    fn groups_by_weekday_starting_on_monday_and_by_hour() {
        // 2026-04-06 is a Monday, 2026-04-12 a Sunday.
        let mut db = db_with(&[
            ("2026-04-06 09:10:00", "2026-04-06 09:35:00", 25),
            ("2026-04-06 09:50:00", "2026-04-06 10:20:00", 30),
            ("2026-04-12 22:00:00", "2026-04-12 22:45:00", 45),
        ]);

        let cells = fetch_time_of_day(&mut db, None, None).unwrap();

        assert_eq!(
            cell(&cells, 0, 9),
            Some((55, 2)),
            "Monday 9h: both started in that hour"
        );
        assert_eq!(
            cell(&cells, 0, 10),
            None,
            "the second one ended in the 10th hour, it did not start there"
        );
        assert_eq!(cell(&cells, 6, 22), Some((45, 1)), "Sunday is the last day");
    }

    #[test]
    fn a_session_across_midnight_counts_on_the_day_and_hour_it_started() {
        // Started Monday 23:40, saved Tuesday 00:20.
        let mut db = db_with(&[("2026-04-06 23:40:00", "2026-04-07 00:20:00", 40)]);

        let cells = fetch_time_of_day(&mut db, None, None).unwrap();

        assert_eq!(
            cells,
            vec![TimeOfDayCell {
                weekday: 0,
                hour: 23,
                minutes: 40,
                sessions: 1
            }]
        );
    }

    #[test]
    fn the_period_is_decided_by_the_day_the_session_was_saved() {
        let mut db = db_with(&[
            ("2026-03-31 23:40:00", "2026-04-01 00:20:00", 40),
            ("2026-04-10 10:00:00", "2026-04-10 10:30:00", 30),
        ]);

        let cells = fetch_time_of_day(&mut db, Some("2026-04-01"), Some("2026-04-01")).unwrap();

        assert_eq!(cells.len(), 1);
        assert_eq!(cells[0].minutes, 40);
    }

    #[test]
    fn a_session_without_a_start_falls_back_to_its_end_minus_the_minutes() {
        let mut db = db_with(&[]);
        db.get_conn()
            .execute(
                "INSERT INTO pomodoros (minutes, id_project, id_task, created_at, started_at) VALUES (60, 1, 1, '2026-04-06 10:30:00', NULL)",
                [],
            )
            .unwrap();

        let cells = fetch_time_of_day(&mut db, None, None).unwrap();

        assert_eq!(cell(&cells, 0, 9), Some((60, 1)));
    }

    #[test]
    fn no_sessions_no_cells_and_a_bad_period_is_refused() {
        let mut db = db_with(&[]);

        assert!(fetch_time_of_day(&mut db, None, None).unwrap().is_empty());
        assert!(fetch_time_of_day(&mut db, Some("soon"), None).is_err());
    }
}
