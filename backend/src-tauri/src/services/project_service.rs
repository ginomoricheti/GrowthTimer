use crate::db::project_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::projects::{ProjectCreate, ProjectDTO, ProjectUpdate};
use crate::services::{intelligence_service, validation};
use rusqlite::params;

pub fn fetch_all_projects(db: &mut Database) -> Result<Vec<ProjectDTO>, AppError> {
    Ok(project_queries::get_all_projects(db.get_conn())?)
}

pub fn insert_project(db: &mut Database, project: &ProjectCreate) -> Result<ProjectDTO, AppError> {
    let name = validation::name("Project name", &project.name)?;
    let id_category = validation::positive("Category", project.id_category)?;
    let color = validation::hex_color(&project.color)?;

    let conn = db.get_conn();
    if let Some(weights) = &project.intelligences {
        intelligence_service::validate_weights(conn, weights)?;
    }

    // The project and its intelligences are written together or not at all.
    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO projects (name, id_category, color) VALUES (?1, ?2, ?3)",
        params![name, id_category, color],
    )?;
    let id = tx.last_insert_rowid() as i32;

    let weights = match &project.intelligences {
        Some(weights) => weights.clone(),
        None => intelligence_service::defaults_for_category(&tx, id_category)?,
    };
    intelligence_service::replace_project_weights(&tx, id, &weights)?;

    // A brand-new project has no goals, sessions or tracked time yet.
    let created = tx.query_row(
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
                id_category,
                category_name: row.get(4)?,
                archived: false,
                goals: Vec::new(),
                intelligences: Vec::new(),
                total_time_minutes: 0,
            })
        },
    )?;
    let created = ProjectDTO {
        intelligences: crate::db::intelligence_queries::get_project_weights(&tx, id)?,
        ..created
    };
    tx.commit()?;

    Ok(created)
}

/// Renames a project, moves it to another category, changes its colour or, when
/// `intelligences` is given, the intelligences it works.
pub fn update_project(db: &mut Database, project: &ProjectUpdate) -> Result<(), AppError> {
    let id = validation::positive("Project", project.id)?;
    let name = validation::name("Project name", &project.name)?;
    let id_category = validation::positive("Category", project.id_category)?;
    let color = validation::hex_color(&project.color)?;

    let conn = db.get_conn();
    if let Some(weights) = &project.intelligences {
        intelligence_service::validate_weights(conn, weights)?;
    }

    let tx = conn.transaction()?;
    let changed = tx.execute(
        "UPDATE projects
         SET name = ?1, id_category = ?2, color = ?3, updated_at = datetime('now', 'localtime')
         WHERE id = ?4",
        params![name, id_category, color, id],
    )?;
    ensure_found(changed, "project")?;

    if let Some(weights) = &project.intelligences {
        intelligence_service::replace_project_weights(&tx, id, weights)?;
    }
    tx.commit()?;
    Ok(())
}

/// Hides a project (or brings it back) without touching its history.
pub fn set_project_archived(
    db: &mut Database,
    project_id: i32,
    archived: bool,
) -> Result<(), AppError> {
    let changed = db.get_conn().execute(
        "UPDATE projects SET archived = ?1, updated_at = datetime('now', 'localtime') WHERE id = ?2",
        params![archived, project_id],
    )?;

    ensure_found(changed, "project")
}

fn ensure_found(changed: usize, what: &str) -> Result<(), AppError> {
    if changed == 0 {
        return Err(AppError::Validation(format!(
            "That {what} no longer exists. Refresh and try again."
        )));
    }
    Ok(())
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
            intelligences: None,
        }
    }

    #[test]
    fn creates_a_project_and_returns_it() {
        let mut db = migrated_db();

        let created = insert_project(&mut db, &new_project("  Guitar  ", 9, "#F97316")).unwrap();

        assert_eq!(created.name, "Guitar");
        assert_eq!(created.category_name, "Fitness");
        assert_eq!(created.color.as_deref(), Some("#F97316"));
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

#[cfg(test)]
mod update_tests {
    use super::*;
    use crate::db::migrations;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn edit(id: i32, name: &str, id_category: i32, color: &str) -> ProjectUpdate {
        ProjectUpdate {
            id,
            name: name.into(),
            id_category,
            color: color.into(),
            intelligences: None,
        }
    }

    fn project(db: &mut Database, id: i32) -> ProjectDTO {
        fetch_all_projects(db)
            .unwrap()
            .into_iter()
            .find(|p| p.id == id)
            .unwrap()
    }

    #[test]
    fn renames_recolours_and_moves_a_project() {
        let mut db = migrated_db();

        update_project(&mut db, &edit(1, "  Rust  ", 9, "#112233")).unwrap();

        let updated = project(&mut db, 1);
        assert_eq!(updated.name, "Rust");
        assert_eq!(updated.id_category, 9);
        assert_eq!(updated.category_name, "Fitness");
        assert_eq!(updated.color.as_deref(), Some("#112233"));
    }

    #[test]
    fn an_edit_keeps_the_projects_goals_and_sessions() {
        let mut db = migrated_db();
        let before = project(&mut db, 1);

        update_project(&mut db, &edit(1, "Renamed", 1, "#FFFFFF")).unwrap();

        let after = project(&mut db, 1);
        assert_eq!(after.goals.len(), before.goals.len());
        assert_eq!(after.total_time_minutes, before.total_time_minutes);
    }

    #[test]
    fn rejects_invalid_edits_and_changes_nothing() {
        let mut db = migrated_db();
        let before = project(&mut db, 1).name;

        for bad in [
            edit(1, "   ", 1, "#FFFFFF"),
            edit(1, "Ok", 0, "#FFFFFF"),
            edit(1, "Ok", 1, "white"),
            edit(0, "Ok", 1, "#FFFFFF"),
            edit(1, "Ok", 9999, "#FFFFFF"), // unknown category
        ] {
            assert!(matches!(
                update_project(&mut db, &bad),
                Err(AppError::Validation(_))
            ));
        }
        assert_eq!(project(&mut db, 1).name, before);
    }

    #[test]
    fn editing_a_project_that_was_deleted_says_so() {
        let mut db = migrated_db();

        let result = update_project(&mut db, &edit(999, "Ghost", 1, "#FFFFFF"));

        assert!(matches!(result, Err(AppError::Validation(m)) if m.contains("no longer exists")));
    }

    #[test]
    fn archiving_hides_the_flag_but_keeps_the_history() {
        let mut db = migrated_db();
        let before = project(&mut db, 1);
        assert!(!before.archived);

        set_project_archived(&mut db, 1, true).unwrap();
        let archived = project(&mut db, 1);
        assert!(archived.archived);
        assert_eq!(archived.total_time_minutes, before.total_time_minutes);
        assert_eq!(archived.goals.len(), before.goals.len());

        set_project_archived(&mut db, 1, false).unwrap();
        assert!(!project(&mut db, 1).archived);
    }

    #[test]
    fn archiving_an_unknown_project_is_a_validation_error() {
        let mut db = migrated_db();

        assert!(matches!(
            set_project_archived(&mut db, 999, true),
            Err(AppError::Validation(_))
        ));
    }
}
