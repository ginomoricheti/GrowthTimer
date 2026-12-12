use crate::models::thoughts::ThoughtDTO;
use rusqlite::{Connection, Result};
use std::collections::HashMap;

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

/// The thoughts of each session, by session id, in the order they were written. Those let
/// go of are not part of the record.
pub fn get_thoughts_by_session(conn: &Connection) -> Result<HashMap<i32, Vec<String>>> {
    let mut stmt = conn.prepare(
        "SELECT id_pomodoro, text FROM thoughts
         WHERE id_pomodoro IS NOT NULL AND status <> 'dropped'
         ORDER BY id",
    )?;
    let mut by_session: HashMap<i32, Vec<String>> = HashMap::new();
    for pair in stmt.query_map([], |row| {
        Ok((row.get::<_, i32>(0)?, row.get::<_, String>(1)?))
    })? {
        let (session, text) = pair?;
        by_session.entry(session).or_default().push(text);
    }
    Ok(by_session)
}
