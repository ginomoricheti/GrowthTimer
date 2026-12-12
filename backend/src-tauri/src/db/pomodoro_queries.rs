use crate::models::pomodoros::{PomodoroDTO, TaskNoteDTO};
use crate::models::tasks::TaskDTO;
use rusqlite::{Connection, Result};

/// Sessions of one calendar year. `created_at` holds local time as
/// `YYYY-MM-DD HH:MM:SS`, so a half-open text range uses `idx_pomodoros_date`.
pub fn get_pomodoros_of_year(conn: &Connection, year: i32) -> Result<Vec<PomodoroDTO>> {
    let from = format!("{year:04}-01-01");
    let to = format!("{:04}-01-01", year + 1);

    let mut stmt = conn.prepare(
        "
        SELECT p.id,
               p.minutes,
               p.created_at,
               pr.name as project_name,
               t.id,
               t.name,
               t.color,
               COALESCE(tt.total_minutes, 0),
               p.id_project,
               p.id_goal,
               p.note,
               p.estimated_minutes
        FROM pomodoros p
        JOIN projects pr ON p.id_project = pr.id
        JOIN tasks t ON p.id_task = t.id
        LEFT JOIN task_totals tt ON tt.id = t.id
        WHERE p.created_at >= ?1 AND p.created_at < ?2
        ORDER BY p.created_at, p.id
        ",
    )?;

    let pomodoros = stmt
        .query_map([&from, &to], |row| {
            Ok(PomodoroDTO {
                id: row.get(0)?,
                date: row.get(2)?,
                minutes: row.get(1)?,
                project_id: row.get(8)?,
                project: row.get(3)?,
                goal_id: row.get(9)?,
                note: row.get(10)?,
                estimated_minutes: row.get(11)?,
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

/// The sessions of one task that carry a note, oldest first: how the task progressed.
pub fn get_task_notes(conn: &Connection, task_id: i32) -> Result<Vec<TaskNoteDTO>> {
    let mut stmt = conn.prepare(
        "
        SELECT p.id, p.created_at, p.minutes, pr.name, p.note
        FROM pomodoros p
        JOIN projects pr ON pr.id = p.id_project
        WHERE p.id_task = ?1 AND p.note IS NOT NULL
        ORDER BY p.created_at, p.id
        ",
    )?;

    let notes = stmt
        .query_map([task_id], |row| {
            Ok(TaskNoteDTO {
                id: row.get(0)?,
                date: row.get(1)?,
                minutes: row.get(2)?,
                project: row.get(3)?,
                note: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(notes)
}
