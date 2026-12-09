use crate::models::tasks::TaskEntity;
use rusqlite::{Connection, Result};

pub fn get_all_tasks(conn: &Connection) -> Result<Vec<TaskEntity>> {
    let mut stmt = conn.prepare(
        "
    SELECT t.id,
          t.name,
          COALESCE(tt.total_minutes, 0),
          t.color,
          t.created_at
    FROM tasks t
    LEFT JOIN task_totals tt ON tt.id = t.id
    ",
    )?;

    let tasks = stmt
        .query_map([], |row| {
            Ok(TaskEntity {
                id: row.get(0)?,
                name: row.get(1)?,
                total_time_minutes: row.get(2)?,
                color: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(tasks)
}
