use crate::models::intentions::IntentionDTO;
use rusqlite::{Connection, Result};

/// The intentions still open, the oldest day first.
pub fn get_open_intentions(conn: &Connection) -> Result<Vec<IntentionDTO>> {
    let mut stmt = conn.prepare(
        "SELECT id, text, day FROM intentions WHERE status = 'open' ORDER BY day, id",
    )?;

    let intentions = stmt
        .query_map([], |row| {
            Ok(IntentionDTO {
                id: row.get(0)?,
                text: row.get(1)?,
                day: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(intentions)
}
