use crate::db::intelligence_queries;
use crate::models::{
    goals::{GoalDTO, GoalEntity, GoalOutcome},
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

/// A goal with its progress and, when it has a deadline, what the pace needs.
/// Days are local (`date('now', 'localtime')`), like every date the app stores.
const GOAL_SELECT: &str = "
    SELECT
        g.id, g.title, g.id_project, g.target_minutes,
        COALESCE(gt.total_minutes, 0),
        COALESCE(gt.total_minutes, 0) > 0
            AND COALESCE(gt.total_minutes, 0) >= g.target_minutes,
        g.created_at, g.updated_at,
        g.due_date,
        CASE WHEN g.due_date IS NULL THEN NULL
             ELSE CAST(ROUND(julianday(g.due_date) - julianday(date('now', 'localtime'))) AS INTEGER)
        END,
        COALESCE((
            SELECT SUM(p.minutes) FROM pomodoros p
            WHERE p.id_goal = g.id AND p.created_at >= date('now', 'localtime', '-6 days')
        ), 0),
        g.outcome, g.closed_at
    FROM goals g
    LEFT JOIN goal_totals gt ON gt.id = g.id
";

fn goal_from_row(row: &rusqlite::Row) -> Result<GoalEntity> {
    Ok(GoalEntity {
        id: row.get(0)?,
        title: row.get(1)?,
        id_project: row.get(2)?,
        target_minutes: row.get(3)?,
        completed_minutes: row.get(4)?,
        is_completed: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
        due_date: row.get(8)?,
        days_until_due: row.get(9)?,
        last_7_days_minutes: row.get(10)?,
        outcome: row
            .get::<_, Option<String>>(11)?
            .and_then(|value| GoalOutcome::from_db(&value)),
        closed_at: row.get(12)?,
    })
}

pub fn get_goal(conn: &Connection, id: i32) -> Result<GoalDTO> {
    conn.query_row(
        &format!("{GOAL_SELECT} WHERE g.id = ?1"),
        [id],
        goal_from_row,
    )
    .map(GoalDTO::from)
}

fn goals_by_project(conn: &Connection) -> Result<HashMap<i32, Vec<GoalDTO>>> {
    let mut stmt = conn.prepare(&format!("{GOAL_SELECT} ORDER BY g.id"))?;

    let mut grouped: HashMap<i32, Vec<GoalDTO>> = HashMap::new();
    let rows = stmt.query_map([], goal_from_row)?;
    for entity in rows {
        let entity = entity?;
        grouped
            .entry(entity.id_project)
            .or_default()
            .push(entity.into());
    }

    Ok(grouped)
}
