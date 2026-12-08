use crate::db::database::Database;
use crate::db::task_queries;
use crate::error::AppError;
use crate::models::tasks::TaskDTO;

pub fn fetch_all_tasks(db: &mut Database) -> Result<Vec<TaskDTO>, AppError> {
    let entities = task_queries::get_all_tasks(db.get_conn())?;

    Ok(entities.into_iter().map(TaskDTO::from).collect())
}
