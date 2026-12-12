use crate::db::database::Database;
use crate::db::period::SESSION_IN_PERIOD;
use crate::error::AppError;
use crate::models::estimates::{EstimateAccuracy, EstimateAccuracyItem};
use crate::services::validation;
use rusqlite::{params, Connection};

/// Estimated against actual minutes, per project and per category, over the
/// sessions that had an estimate, optionally within a period (`YYYY-MM-DD`,
/// both ends included).
pub fn fetch_estimate_accuracy(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<EstimateAccuracy, AppError> {
    let (from, to) = validation::period(from, to)?;
    let (from, to) = (from.as_deref(), to.as_deref());
    let conn = db.get_conn();

    Ok(EstimateAccuracy {
        by_project: fetch_grouped(conn, "pr.id, pr.name", "pr.id", from, to)?,
        by_category: fetch_grouped(conn, "c.id, c.name", "c.id", from, to)?,
    })
}

/// `columns` are the id and the name of what to group by; both come from this module.
fn fetch_grouped(
    conn: &Connection,
    columns: &str,
    group_by: &str,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<EstimateAccuracyItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(&format!(
        "
        SELECT {columns},
               COUNT(*),
               SUM(p.estimated_minutes),
               SUM(p.minutes)
        FROM pomodoros p
        JOIN projects pr ON pr.id = p.id_project
        JOIN categories c ON c.id = pr.id_category
        WHERE p.estimated_minutes IS NOT NULL AND {SESSION_IN_PERIOD}
        GROUP BY {group_by}
        ORDER BY COUNT(*) DESC, {group_by}
        "
    ))?;

    let items = stmt
        .query_map(params![from, to], |row| {
            Ok(EstimateAccuracyItem {
                id: row.get(0)?,
                name: row.get(1)?,
                samples: row.get(2)?,
                estimated_minutes: row.get(3)?,
                actual_minutes: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;

    /// Sessions of project 1 and, from the second batch, of a project of another category.
    fn db_with_estimates() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db.get_conn()
            .execute_batch(
                "
                DELETE FROM pomodoros;
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 2, '#000000');
                INSERT INTO pomodoros (minutes, estimated_minutes, id_project, id_task, created_at) VALUES (50, 25, 1, 1, '2026-04-01 10:00:00');
                INSERT INTO pomodoros (minutes, estimated_minutes, id_project, id_task, created_at) VALUES (30, 30, 1, 1, '2026-05-01 10:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (90, 1, 1, '2026-05-02 10:00:00');
                INSERT INTO pomodoros (minutes, estimated_minutes, id_project, id_task, created_at) VALUES (20, 40, 2, 1, '2026-05-03 10:00:00');
                ",
            )
            .unwrap();
        db
    }

    fn item(items: &[EstimateAccuracyItem], id: i32) -> (i64, i64, i64) {
        let item = items.iter().find(|item| item.id == id).unwrap();
        (item.samples, item.estimated_minutes, item.actual_minutes)
    }

    #[test]
    fn only_sessions_with_an_estimate_count() {
        let mut db = db_with_estimates();

        let report = fetch_estimate_accuracy(&mut db, None, None).unwrap();

        // Project 1: the 90-minute session had no estimate, so it is not part of the comparison.
        assert_eq!(item(&report.by_project, 1), (2, 55, 80));
        assert_eq!(item(&report.by_project, 2), (1, 40, 20));
    }

    #[test]
    fn categories_add_up_their_projects() {
        let mut db = db_with_estimates();
        let first_category: i32 = db
            .get_conn()
            .query_row("SELECT id_category FROM projects WHERE id = 1", [], |row| {
                row.get(0)
            })
            .unwrap();

        let report = fetch_estimate_accuracy(&mut db, None, None).unwrap();

        assert_eq!(item(&report.by_category, first_category), (2, 55, 80));
        assert_eq!(report.by_category.len(), 2);
    }

    #[test]
    fn a_period_limits_the_sessions_compared() {
        let mut db = db_with_estimates();

        let report =
            fetch_estimate_accuracy(&mut db, Some("2026-05-01"), Some("2026-05-31")).unwrap();

        assert_eq!(item(&report.by_project, 1), (1, 30, 30));
        assert_eq!(item(&report.by_project, 2), (1, 40, 20));
    }

    #[test]
    fn without_estimates_there_is_nothing_to_report() {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();

        let report = fetch_estimate_accuracy(&mut db, None, None).unwrap();

        assert!(report.by_project.is_empty() && report.by_category.is_empty());
    }

    #[test]
    fn rejects_a_malformed_period() {
        let mut db = db_with_estimates();

        assert!(fetch_estimate_accuracy(&mut db, Some("May"), None).is_err());
    }
}
