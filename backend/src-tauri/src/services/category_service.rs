use crate::db::category_queries;
use crate::db::database::Database;
use crate::error::AppError;
use crate::models::categories::CategoryDTO;

pub fn fetch_all_categories(db: &mut Database) -> Result<Vec<CategoryDTO>, AppError> {
    let entities = category_queries::get_all_categories(db.get_conn())?;

    Ok(entities.into_iter().map(CategoryDTO::from).collect())
}
