use crate::models::pomodoros::PomodoroDTO;
use crate::models::tasks::TaskDTO;
use rusqlite::{Connection, Result};

pub fn get_all_pomodoros(conn: &Connection) -> Result<Vec<PomodoroDTO>> {
    let mut stmt = conn.prepare(
        "
        SELECT p.id,
               p.minutes,
               p.created_at,
               pr.name as project_name,
               t.id,
               t.name,
               t.color,
               COALESCE(tt.total_minutes, 0)
        FROM pomodoros p
        JOIN projects pr ON p.id_project = pr.id
        JOIN tasks t ON p.id_task = t.id
        LEFT JOIN task_totals tt ON tt.id = t.id
        ",
    )?;

    let pomodoros = stmt
        .query_map([], |row| {
            Ok(PomodoroDTO {
                date: row.get(2)?,
                minutes: row.get(1)?,
                project: row.get(3)?,
                task: TaskDTO {
                    id: row.get(4)?,
                    name: row.get(5)?,
                    color: row.get(6)?,
                    total_time_minutes: row.get(7)?,
                },
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(pomodoros)
}
