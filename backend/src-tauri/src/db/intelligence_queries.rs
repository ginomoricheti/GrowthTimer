use crate::db::period::SESSION_IN_PERIOD;
use crate::models::intelligences::{
    CategoryDefaults, IntelligenceDTO, IntelligenceProjectItem, IntelligenceSummaryItem,
    IntelligenceWeight,
};
use rusqlite::{params, Connection, Result};
use std::collections::HashMap;

pub fn get_intelligences(conn: &Connection) -> Result<Vec<IntelligenceDTO>> {
    let mut stmt = conn.prepare("SELECT id, key, name, color FROM intelligences ORDER BY id")?;
    let rows = stmt.query_map([], |row| {
        Ok(IntelligenceDTO {
            id: row.get(0)?,
            key: row.get(1)?,
            name: row.get(2)?,
            color: row.get(3)?,
        })
    })?;
    rows.collect()
}

fn weight_from(row: &rusqlite::Row) -> Result<IntelligenceWeight> {
    Ok(IntelligenceWeight {
        id_intelligence: row.get(0)?,
        weight: row.get(1)?,
    })
}

/// Biggest weight first, so the main intelligence of a project is the first one.
pub fn get_category_weights(
    conn: &Connection,
    id_category: i32,
) -> Result<Vec<IntelligenceWeight>> {
    let mut stmt = conn.prepare(
        "SELECT id_intelligence, weight FROM category_intelligences
         WHERE id_category = ?1 ORDER BY weight DESC, id_intelligence",
    )?;
    let rows = stmt.query_map(params![id_category], weight_from)?;
    rows.collect()
}

pub fn get_all_category_defaults(conn: &Connection) -> Result<Vec<CategoryDefaults>> {
    let mut stmt = conn.prepare(
        "SELECT id_category, id_intelligence, weight FROM category_intelligences
         ORDER BY id_category, weight DESC, id_intelligence",
    )?;
    let mut grouped: Vec<CategoryDefaults> = Vec::new();
    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, i32>(0)?,
            IntelligenceWeight {
                id_intelligence: row.get(1)?,
                weight: row.get(2)?,
            },
        ))
    })?;
    for row in rows {
        let (id_category, weight) = row?;
        match grouped.last_mut() {
            Some(last) if last.id_category == id_category => last.weights.push(weight),
            _ => grouped.push(CategoryDefaults {
                id_category,
                weights: vec![weight],
            }),
        }
    }
    Ok(grouped)
}

/// One query for every project, however many there are.
pub fn weights_by_project(conn: &Connection) -> Result<HashMap<i32, Vec<IntelligenceWeight>>> {
    let mut stmt = conn.prepare(
        "SELECT id_project, id_intelligence, weight FROM project_intelligences
         ORDER BY id_project, weight DESC, id_intelligence",
    )?;
    let mut grouped: HashMap<i32, Vec<IntelligenceWeight>> = HashMap::new();
    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, i32>(0)?,
            IntelligenceWeight {
                id_intelligence: row.get(1)?,
                weight: row.get(2)?,
            },
        ))
    })?;
    for row in rows {
        let (id_project, weight) = row?;
        grouped.entry(id_project).or_default().push(weight);
    }
    Ok(grouped)
}

pub fn get_project_weights(conn: &Connection, id_project: i32) -> Result<Vec<IntelligenceWeight>> {
    let mut stmt = conn.prepare(
        "SELECT id_intelligence, weight FROM project_intelligences
         WHERE id_project = ?1 ORDER BY weight DESC, id_intelligence",
    )?;
    let rows = stmt.query_map(params![id_project], weight_from)?;
    rows.collect()
}

pub fn intelligence_exists(conn: &Connection, id: i32) -> Result<bool> {
    conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM intelligences WHERE id = ?1)",
        params![id],
        |row| row.get(0),
    )
}

pub fn clear_project_weights(conn: &Connection, id_project: i32) -> Result<()> {
    conn.execute(
        "DELETE FROM project_intelligences WHERE id_project = ?1",
        params![id_project],
    )?;
    Ok(())
}

pub fn insert_project_weight(
    conn: &Connection,
    id_project: i32,
    weight: &IntelligenceWeight,
) -> Result<()> {
    conn.execute(
        "INSERT INTO project_intelligences (id_project, id_intelligence, weight)
         VALUES (?1, ?2, ?3)",
        params![id_project, weight.id_intelligence, weight.weight],
    )?;
    Ok(())
}

/// Minutes per intelligence, one row for each of them (zero when nothing was
/// worked on it), optionally only for sessions within a period (see
/// [`SESSION_IN_PERIOD`]).
pub fn summary(
    conn: &Connection,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<IntelligenceSummaryItem>> {
    let mut stmt = conn.prepare(&format!(
        "
        SELECT i.id, i.key, i.name, i.color,
               COALESCE(SUM(p.minutes * pi.weight), 0) / 100.0
        FROM intelligences i
        LEFT JOIN project_intelligences pi ON pi.id_intelligence = i.id
        LEFT JOIN pomodoros p ON p.id_project = pi.id_project
                             AND {SESSION_IN_PERIOD}
        GROUP BY i.id
        ORDER BY i.id
        "
    ))?;
    let rows = stmt.query_map(params![from, to], |row| {
        Ok(IntelligenceSummaryItem {
            id: row.get(0)?,
            key: row.get(1)?,
            name: row.get(2)?,
            color: row.get(3)?,
            minutes: row.get(4)?,
        })
    })?;
    rows.collect()
}

/// Minutes per project and intelligence, only where the project has work in
/// the period (as in [`summary`]).
pub fn summary_by_project(
    conn: &Connection,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<IntelligenceProjectItem>> {
    let mut stmt = conn.prepare(&format!(
        "
        SELECT pi.id_project, pi.id_intelligence,
               SUM(p.minutes * pi.weight) / 100.0
        FROM project_intelligences pi
        JOIN pomodoros p ON p.id_project = pi.id_project
                        AND {SESSION_IN_PERIOD}
        GROUP BY pi.id_project, pi.id_intelligence
        ORDER BY pi.id_project, pi.id_intelligence
        "
    ))?;
    let rows = stmt.query_map(params![from, to], |row| {
        Ok(IntelligenceProjectItem {
            id_project: row.get(0)?,
            id_intelligence: row.get(1)?,
            minutes: row.get(2)?,
        })
    })?;
    rows.collect()
}
