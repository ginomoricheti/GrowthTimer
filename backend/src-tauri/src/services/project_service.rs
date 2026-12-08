use crate::db::project_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::projects::{ProjectCreate, ProjectDTO};
use crate::services::validation;
use rusqlite::params;

pub fn fetch_all_projects(db: &mut Database) -> Result<Vec<ProjectDTO>, AppError> {
    Ok(project_queries::get_all_projects(db.get_conn())?)
}

pub fn insert_project(db: &mut Database, project: &ProjectCreate) -> Result<ProjectDTO, AppError> {
    let name = validation::name("Project name", &project.name)?;
    let id_category = validation::positive("Category", project.id_category)?;
    let color = validation::hex_color(&project.color)?;

    let conn = db.get_conn();
    conn.execute(
        "INSERT INTO projects (name, id_category, color) VALUES (?1, ?2, ?3)",
        params![name, id_category, color],
    )?;
    let id = conn.last_insert_rowid() as i32;

    // A brand-new project has no goals, sessions or tracked time yet.
    let created = conn.query_row(
        "
        SELECT pr.name, pr.color, pr.created_at, pr.updated_at, c.name
        FROM projects pr
        JOIN categories c ON c.id = pr.id_category
        WHERE pr.id = ?1
        ",
        params![id],
        |row| {
            Ok(ProjectDTO {
                id,
                name: row.get(0)?,
                color: row.get(1)?,
                created_at: row.get(2)?,
                updated_at: row.get(3)?,
                category_name: row.get(4)?,
                goals: Vec::new(),
                pomodoro_records: Vec::new(),
                total_time_minutes: 0,
            })
        },
    )?;

    Ok(created)
}

pub fn delete_project(db: &mut Database, project_id: i32) -> Result<(), AppError> {
    db.get_conn()
        .execute("DELETE FROM projects WHERE id = ?1", params![project_id])?;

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

    fn new_project(name: &str, id_category: i32, color: &str) -> ProjectCreate {
        ProjectCreate {
            name: name.into(),
            id_category,
            color: color.into(),
        }
    }

    #[test]
    fn creates_a_project_and_returns_it() {
        let mut db = migrated_db();

        let created = insert_project(&mut db, &new_project("  Guitar  ", 9, "#F97316")).unwrap();

        assert_eq!(created.name, "Guitar");
        assert_eq!(created.category_name, "Fitness");
        assert_eq!(created.color, "#F97316");
        assert!(created.goals.is_empty() && created.total_time_minutes == 0);
        let all = fetch_all_projects(&mut db).unwrap();
        assert!(all.iter().any(|p| p.id == created.id));
    }

    #[test]
    fn rejects_invalid_input_without_touching_the_database() {
        let mut db = migrated_db();
        let before = fetch_all_projects(&mut db).unwrap().len();

        for project in [
            new_project("", 1, "#FFFFFF"),
            new_project("   ", 1, "#FFFFFF"),
            new_project("Ok", 0, "#FFFFFF"),
            new_project("Ok", 1, "white"),
        ] {
            assert!(matches!(
                insert_project(&mut db, &project),
                Err(AppError::Validation(_))
            ));
        }

        assert_eq!(fetch_all_projects(&mut db).unwrap().len(), before);
    }

    #[test]
    fn an_unknown_category_is_a_validation_error() {
        let mut db = migrated_db();

        let result = insert_project(&mut db, &new_project("Ok", 999, "#FFFFFF"));

        assert!(matches!(result, Err(AppError::Validation(_))));
    }
}
