use crate::db::intelligence_queries;
use crate::models::{
    goals::{GoalDTO, GoalEntity},
    projects::ProjectDTO,
};
use rusqlite::{Connection, Result};
use std::collections::HashMap;

/// Two queries in total (projects, goals) however many projects exist. The
/// sessions are not embedded: they are served by `get_pomodoros_of_year`.
pub fn get_all_projects(conn: &Connection) -> Result<Vec<ProjectDTO>> {
    let mut goals_by_project = goals_by_project(conn)?;
    let mut weights_by_project = intelligence_queries::weights_by_project(conn)?;

    let mut stmt = conn.prepare(
        "
        SELECT
            pr.id,
            pr.name,
            pr.color,
            COALESCE(pt.total_minutes, 0),
            pr.created_at,
            pr.updated_at,
            c.name as category_name,
            pr.id_category,
            pr.archived
        FROM projects pr
        JOIN categories c ON pr.id_category = c.id
        LEFT JOIN project_totals pt ON pt.id = pr.id
        ORDER BY pr.id
        ",
    )?;

    let projects = stmt
        .query_map([], |row| {
            let id: i32 = row.get(0)?;
            Ok(ProjectDTO {
                id,
                name: row.get(1)?,
                color: row.get(2)?,
                total_time_minutes: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
                category_name: row.get(6)?,
                id_category: row.get(7)?,
                archived: row.get(8)?,
                goals: goals_by_project.remove(&id).unwrap_or_default(),
                intelligences: weights_by_project.remove(&id).unwrap_or_default(),
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(projects)
}

fn goals_by_project(conn: &Connection) -> Result<HashMap<i32, Vec<GoalDTO>>> {
    let mut stmt = conn.prepare(
        "
        SELECT
            g.id, g.title, g.id_project, g.target_minutes,
            COALESCE(gt.total_minutes, 0),
            COALESCE(gt.total_minutes, 0) > 0
                AND COALESCE(gt.total_minutes, 0) >= g.target_minutes,
            g.created_at, g.updated_at
        FROM goals g
        LEFT JOIN goal_totals gt ON gt.id = g.id
        ORDER BY g.id
        ",
    )?;

    let mut grouped: HashMap<i32, Vec<GoalDTO>> = HashMap::new();
    let rows = stmt.query_map([], |row| {
        Ok(GoalEntity {
            id: row.get(0)?,
            title: row.get(1)?,
            id_project: row.get(2)?,
            target_minutes: row.get(3)?,
            completed_minutes: row.get(4)?,
            is_completed: row.get(5)?,
            created_at: row.get(6)?,
            updated_at: row.get(7)?,
        })
    })?;
    for entity in rows {
        let entity = entity?;
        grouped
            .entry(entity.id_project)
            .or_default()
            .push(entity.into());
    }

    Ok(grouped)
}
