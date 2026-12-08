use crate::db::database::Database;
use crate::error::AppError;
use crate::models::summary::{
    CategorySummaryItem, ProjectSummaryItem, SummaryReport, TaskSummaryItem,
};
use rusqlite::Connection;

pub fn generate_summary_report(db: &mut Database) -> Result<SummaryReport, AppError> {
    let conn = db.get_conn();

    let by_project = fetch_summary_by_project(conn)?;
    let by_category = fetch_summary_by_category(conn)?;
    let by_task = fetch_summary_by_task(conn)?;

    Ok(SummaryReport {
        by_project,
        by_category,
        by_task,
    })
}

pub fn fetch_summary_by_project(
    conn: &Connection,
) -> Result<Vec<ProjectSummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        r#"
        SELECT
            IFNULL(pr.name, 'Sin proyecto') AS project_name,
            IFNULL(SUM(p.minutes), 0) AS total_minutes,
            IFNULL(COUNT(DISTINCT p.id_task), 0) AS unique_tasks
        FROM pomodoros p
        LEFT JOIN projects pr ON p.id_project = pr.id
        GROUP BY project_name
        ORDER BY total_minutes DESC
        "#,
    )?;

    let items = stmt
        .query_map([], |row| {
            Ok(ProjectSummaryItem {
                project_name: row.get(0)?,
                total_minutes: row.get(1)?,
                unique_tasks: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(items)
}

pub fn fetch_summary_by_category(
    conn: &Connection,
) -> Result<Vec<CategorySummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        r#"
        SELECT
            IFNULL(c.name, 'Sin categoría') AS category_name,
            IFNULL(SUM(p.minutes), 0) AS total_minutes,
            IFNULL(COUNT(DISTINCT p.id_task), 0) AS unique_tasks
        FROM pomodoros p
        LEFT JOIN projects pr ON p.id_project = pr.id
        LEFT JOIN categories c ON pr.id_category = c.id
        GROUP BY category_name
        ORDER BY total_minutes DESC
        "#,
    )?;

    let items = stmt
        .query_map([], |row| {
            Ok(CategorySummaryItem {
                category_name: row.get(0)?,
                total_minutes: row.get(1)?,
                unique_tasks: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(items)
}

fn fetch_summary_by_task(conn: &Connection) -> Result<Vec<TaskSummaryItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "
        SELECT
            t.name AS task_name,
            SUM(p.minutes) AS total_minutes,
            COUNT(DISTINCT p.id_project) AS unique_projects
        FROM pomodoros p
        JOIN tasks t ON p.id_task = t.id
        GROUP BY t.name
        ORDER BY total_minutes DESC
        ",
    )?;

    let items = stmt
        .query_map([], |row| {
            Ok(TaskSummaryItem {
                task_name: row.get(0)?,
                total_minutes: row.get(1)?,
                unique_tasks: row.get(2)?, // Aquí cuenta proyectos distintos como tareas únicas para el ejemplo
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

        let report = generate_summary_report(&mut db).unwrap();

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
            .map(|t| (t.task_name.as_str(), t.total_minutes, t.unique_tasks))
            .collect();
        // `unique_tasks` on a task row counts distinct projects (see #9).
        assert_eq!(tasks, [("Practice", 75, 1), ("Read", 35, 2)]);
    }

    #[test]
    fn deleted_projects_no_longer_count() {
        let mut db = migrated_db();
        db.get_conn().execute("DELETE FROM projects", []).unwrap();

        let report = generate_summary_report(&mut db).unwrap();

        assert!(report.by_project.is_empty());
        assert!(report.by_category.is_empty());
        assert!(report.by_task.is_empty());
    }
}
