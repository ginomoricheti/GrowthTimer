use std::env;
use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

const DB_FILE_NAME: &str = "database.db";

/// Resolves the DB file inside the per-user app data directory
/// (`%APPDATA%\<identifier>` on Windows), creating it if needed.
///
/// Releases up to v0.3.x stored the DB in `data/database.db` next to the
/// executable; that file is copied over once so existing history is kept.
pub fn get_db_path(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not resolve the app data directory: {e}"))?;

    prepare_db_path(&data_dir, legacy_db_path().as_deref())
}

/// Where releases <= v0.3.x kept the DB (next to the executable).
fn legacy_db_path() -> Option<PathBuf> {
    let exe_path = env::current_exe().ok()?;
    Some(exe_path.parent()?.join("data").join(DB_FILE_NAME))
}

fn prepare_db_path(data_dir: &Path, legacy_db: Option<&Path>) -> Result<PathBuf, String> {
    fs::create_dir_all(data_dir)
        .map_err(|e| format!("Could not create {}: {e}", data_dir.display()))?;

    let db_path = data_dir.join(DB_FILE_NAME);

    if let Some(legacy) = legacy_db {
        if !db_path.exists() && legacy.is_file() {
            // Copy to a temp name first so an interrupted copy is never
            // mistaken for a real DB on the next start.
            let tmp_path = data_dir.join(format!("{DB_FILE_NAME}.migrating"));
            fs::copy(legacy, &tmp_path)
                .and_then(|_| fs::rename(&tmp_path, &db_path))
                .map_err(|e| {
                    format!(
                        "Could not migrate the existing database from {} to {}: {e}",
                        legacy.display(),
                        db_path.display()
                    )
                })?;
        }
    }

    Ok(db_path)
}

/// Copies the DB next to itself (`database.pre-migration-v<N>.bak`) before a
/// schema upgrade, so a bad migration can be undone by hand.
pub fn backup_db(db_path: &Path, from_version: usize) -> Result<PathBuf, String> {
    let backup_path = db_path.with_extension(format!("pre-migration-v{from_version}.bak"));
    fs::copy(db_path, &backup_path).map_err(|e| {
        format!(
            "Could not back up the database to {}: {e}",
            backup_path.display()
        )
    })?;
    Ok(backup_path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = env::temp_dir().join(format!("growth-timer-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn fresh_install_creates_data_dir_without_db() {
        let root = temp_dir("fresh");
        let data_dir = root.join("app-data");

        let db_path = prepare_db_path(&data_dir, None).unwrap();

        assert!(data_dir.is_dir());
        assert_eq!(db_path, data_dir.join(DB_FILE_NAME));
        assert!(!db_path.exists());
    }

    #[test]
    fn legacy_db_is_copied_once_and_kept_in_place() {
        let root = temp_dir("legacy");
        let legacy = root.join("legacy.db");
        fs::write(&legacy, b"old data").unwrap();
        let data_dir = root.join("app-data");

        let db_path = prepare_db_path(&data_dir, Some(&legacy)).unwrap();

        assert_eq!(fs::read(&db_path).unwrap(), b"old data");
        assert!(legacy.exists(), "the original must not be deleted");
        assert!(!data_dir.join(format!("{DB_FILE_NAME}.migrating")).exists());

        // A later start must not overwrite the DB the app has been using.
        fs::write(&db_path, b"new data").unwrap();
        prepare_db_path(&data_dir, Some(&legacy)).unwrap();
        assert_eq!(fs::read(&db_path).unwrap(), b"new data");
    }

    #[test]
    fn backup_is_a_copy_named_after_the_old_version() {
        let root = temp_dir("backup");
        let db_path = root.join(DB_FILE_NAME);
        fs::write(&db_path, b"user data").unwrap();

        let backup = backup_db(&db_path, 0).unwrap();

        assert_eq!(backup.file_name().unwrap(), "database.pre-migration-v0.bak");
        assert_eq!(fs::read(&backup).unwrap(), b"user data");
        assert_eq!(fs::read(&db_path).unwrap(), b"user data");
    }

    #[test]
    fn failing_to_create_data_dir_is_an_error() {
        let root = temp_dir("blocked");
        let blocker = root.join("file");
        fs::write(&blocker, b"").unwrap();

        // A directory cannot be created under a regular file.
        assert!(prepare_db_path(&blocker.join("app-data"), None).is_err());
    }
}
