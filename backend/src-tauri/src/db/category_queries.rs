use crate::models::categories::CategoryEntity;
use rusqlite::{Connection, Result};

pub fn get_all_categories(conn: &Connection) -> Result<Vec<CategoryEntity>> {
    let mut stmt = conn.prepare(
        "
      SELECT c.id,
            c.name,
            COALESCE(ct.total_minutes, 0),
            c.color,
            c.created_at
      FROM categories c
      LEFT JOIN category_totals ct ON ct.id = c.id
      ",
    )?;

    let categories = stmt
        .query_map([], |row| {
            Ok(CategoryEntity {
                id: row.get(0)?,
                name: row.get(1)?,
                total_time_minutes: row.get(2)?,
                color: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(categories)
}
