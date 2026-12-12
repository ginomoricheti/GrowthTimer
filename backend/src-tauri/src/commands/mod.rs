pub mod category_cmd;
pub mod data_cmd;
pub mod goal_cmd;
pub mod intelligence_cmd;
pub mod intention_cmd;
pub mod pomodoro_cmd;
pub mod project_cmd;
pub mod summary_cmd;
pub mod system_cmd;
pub mod task_cmd;
pub mod thought_cmd;

use crate::db::Database;
use crate::error::AppError;
use std::sync::{Arc, Mutex, MutexGuard};
use tauri::State;

/// Locks the shared connection. A poisoned lock means another command panicked
/// while holding it, which is an app bug, not something the user can fix.
fn lock_db<'a>(
    db: &'a State<'_, Arc<Mutex<Database>>>,
) -> Result<MutexGuard<'a, Database>, AppError> {
    db.lock().map_err(|_| {
        AppError::Internal("The database is unavailable (internal lock error).".into())
    })
}

pub use category_cmd::*;
pub use data_cmd::*;
pub use goal_cmd::*;
pub use intelligence_cmd::*;
pub use intention_cmd::*;
pub use pomodoro_cmd::*;
pub use project_cmd::*;
pub use summary_cmd::*;
pub use system_cmd::*;
pub use task_cmd::*;
pub use thought_cmd::*;
