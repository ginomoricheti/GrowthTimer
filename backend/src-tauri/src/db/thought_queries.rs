use crate::models::thoughts::ThoughtDTO;
use rusqlite::{Connection, Result};

/// The thoughts still to deal with, oldest first.
pub fn get_open_thoughts(conn: &Connection) -> Result<Vec<ThoughtDTO>> {
    let mut stmt = conn.prepare(
        "SELECT id, text, created_at FROM thoughts WHERE status = 'open' ORDER BY created_at, id",
    )?;

    let thoughts = stmt
        .query_map([], |row| {
            Ok(ThoughtDTO {
                id: row.get(0)?,
                text: row.get(1)?,
                date: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(thoughts)
}
