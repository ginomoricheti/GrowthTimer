use crate::db::database::Database;
use crate::db::period::SESSION_IN_PERIOD;
use crate::error::AppError;
use crate::models::summary::{
    CategorySummaryItem, ProjectSummaryItem, SummaryReport, TaskSummaryItem,
};
use crate::services::validation;
use rusqlite::{params, Connection};

/// Totals per project, category and task, optionally within a period
/// (`YYYY-MM-DD`, both ends included).
pub fn generate_summary_report(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<SummaryReport, AppError> {
    let (from, to) = validation::period(from, to)?;
    let (from, to) = (from.as_deref(), to.as_deref());
    let conn = db.get_conn();

    let by_project = fetch_summary_by_project(conn, from, to)?;
    let by_category = fetch_summary_by_category(conn, from, to)?;
    let by_task = fetch_summary_by_task(conn, from, to)?;

    Ok(SummaryReport {
        by_project,
        by_category,
        by_task,
    })
}

pub fn fetch_summary_by_project(
    conn: &Connection,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<ProjectSummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(&format!(
        r#"
        SELECT
            pr.id,
            pr.name,
            pr.color,
            SUM(p.minutes) AS total_minutes,
            COUNT(DISTINCT p.id_task) AS unique_tasks
        FROM pomodoros p
        JOIN projects pr ON p.id_project = pr.id
        WHERE {SESSION_IN_PERIOD}
        GROUP BY pr.id
        ORDER BY total_minutes DESC, pr.id
        "#
    ))?;

    let items = stmt
        .query_map(params![from, to], |row| {
            Ok(ProjectSummaryItem {
                id: row.get(0)?,
                project_name: row.get(1)?,
                color: row.get(2)?,
                total_minutes: row.get(3)?,
                unique_tasks: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(items)
}

pub fn fetch_summary_by_category(
    conn: &Connection,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<CategorySummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(&format!(
        r#"
        SELECT
            c.id,
            c.name,
            c.color,
            SUM(p.minutes) AS total_minutes,
            COUNT(DISTINCT p.id_task) AS unique_tasks
        FROM pomodoros p
        JOIN projects pr ON p.id_project = pr.id
        JOIN categories c ON pr.id_category = c.id
        WHERE {SESSION_IN_PERIOD}
        GROUP BY c.id
        ORDER BY total_minutes DESC, c.id
        "#
    ))?;

    let items = stmt
        .query_map(params![from, to], |row| {
            Ok(CategorySummaryItem {
                id: row.get(0)?,
                category_name: row.get(1)?,
                color: row.get(2)?,
                total_minutes: row.get(3)?,
                unique_tasks: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(items)
}

fn fetch_summary_by_task(
    conn: &Connection,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<TaskSummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(&format!(
        "
        SELECT
            t.id,
            t.name,
            t.color,
            SUM(p.minutes) AS total_minutes,
            COUNT(DISTINCT p.id_project) AS unique_projects
        FROM pomodoros p
        JOIN tasks t ON p.id_task = t.id
        WHERE {SESSION_IN_PERIOD}
        GROUP BY t.id
        ORDER BY total_minutes DESC, t.id
        "
    ))?;

    let items = stmt
        .query_map(params![from, to], |row| {
            Ok(TaskSummaryItem {
                id: row.get(0)?,
                task_name: row.get(1)?,
                color: row.get(2)?,
                total_minutes: row.get(3)?,
                unique_projects: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(items)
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

    #[test]
    fn totals_are_grouped_and_ordered_by_minutes() {
        let mut db = migrated_db();
        // Example data already holds 25 min: 'Example Project' / 'Personal' / 'Read'.
        db.get_conn()
            .execute_batch(
                "
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 10, '#000000');
                INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (60, 2, 3);
                INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (15, 2, 3);
                INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (10, 2, 1);
                ",
            )
            .unwrap();

        let report = generate_summary_report(&mut db, None, None).unwrap();

        let projects: Vec<_> = report
            .by_project
            .iter()
            .map(|p| (p.project_name.as_str(), p.total_minutes, p.unique_tasks))
            .collect();
        assert_eq!(projects, [("Guitar", 85, 2), ("Example Project", 25, 1)]);

        let categories: Vec<_> = report
            .by_category
            .iter()
            .map(|c| (c.category_name.as_str(), c.total_minutes))
            .collect();
        assert_eq!(categories, [("Hobbies", 85), ("Personal", 25)]);

        let tasks: Vec<_> = report
            .by_task
            .iter()
            .map(|t| (t.task_name.as_str(), t.total_minutes, t.unique_projects))
            .collect();
        assert_eq!(tasks, [("Practice", 75, 1), ("Read", 35, 2)]);
    }

    #[test]
    fn projects_sharing_a_name_stay_separate_and_keep_their_own_colour() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 10, '#111111');
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 10, '#222222');
                INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (60, 2, 3);
                INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (90, 3, 3);
                ",
            )
            .unwrap();

        let report = generate_summary_report(&mut db, None, None).unwrap();

        let projects: Vec<_> = report
            .by_project
            .iter()
            .map(|p| (p.id, p.color.as_deref(), p.total_minutes))
            .collect();
        // Ordered by minutes, each row carries the colour of its own project.
        assert_eq!(
            projects[..2],
            [(3, Some("#222222"), 90), (2, Some("#111111"), 60)]
        );
        assert_eq!(projects.len(), 3); // plus the example project
    }

    #[test]
    fn deleted_projects_no_longer_count() {
        let mut db = migrated_db();
        db.get_conn().execute("DELETE FROM projects", []).unwrap();

        let report = generate_summary_report(&mut db, None, None).unwrap();

        assert!(report.by_project.is_empty());
        assert!(report.by_category.is_empty());
        assert!(report.by_task.is_empty());
    }

    #[test]
    fn a_period_limits_every_total_to_its_days() {
        let mut db = migrated_db();
        db.get_conn()
            .execute_batch(
                "
                DELETE FROM pomodoros;
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 10, '#000000');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (60, 2, 3, '2026-03-31 10:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (20, 2, 3, '2026-04-15 10:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (30, 1, 1, '2026-04-30 23:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (99, 1, 1, '2026-05-01 00:00:00');
                ",
            )
            .unwrap();

        let april =
            generate_summary_report(&mut db, Some("2026-04-01"), Some("2026-04-30")).unwrap();

        let projects: Vec<_> = april
            .by_project
            .iter()
            .map(|p| (p.project_name.as_str(), p.total_minutes))
            .collect();
        assert_eq!(projects, [("Example Project", 30), ("Guitar", 20)]);
        assert_eq!(
            april
                .by_category
                .iter()
                .map(|c| c.total_minutes)
                .sum::<i64>(),
            50
        );
        assert_eq!(
            april.by_task.iter().map(|t| t.total_minutes).sum::<i64>(),
            50
        );
        assert!(generate_summary_report(&mut db, Some("2026-05-02"), Some("2026-05-01")).is_err());
    }
}
