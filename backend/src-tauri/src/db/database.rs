use rusqlite::{Connection, Result};

pub struct Database {
    conn: Connection,
}

impl Database {
    /// Open DB
    pub fn new(db_path: &str) -> Result<Self> {
        Self::from_connection(Connection::open(db_path)?)
    }

    /// DB in Memory (for testing)
    pub fn new_in_memory() -> Result<Self> {
        Self::from_connection(Connection::open_in_memory()?)
    }

    /// SQLite only enforces FOREIGN KEY / ON DELETE clauses when this pragma is
    /// on for the connection. rusqlite's bundled build defaults it to on; we set
    /// it explicitly so correctness doesn't depend on a compile-time flag.
    ///
    /// `trusted_schema = OFF` stops views and triggers from calling SQL
    /// functions that have side effects, so a schema that came from a restored
    /// file cannot do more than plain SELECT/INSERT/UPDATE/DELETE.
    fn from_connection(conn: Connection) -> Result<Self> {
        conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF;")?;
        Ok(Self { conn })
    }

    /// Return a mutable reference to the conexion
    pub fn get_conn(&mut self) -> &mut Connection {
        &mut self.conn
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{category_queries, migrations, project_queries, task_queries};

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| {
            row.get(0)
        })
        .unwrap()
    }

    /// Adds project 2 (category 'Work') with one goal and one 30 min session.
    fn add_project_with_goal_and_session(conn: &Connection) {
        conn.execute_batch(
            "
            INSERT INTO projects (name, id_category, color) VALUES ('Second', 2, '#000000');
            INSERT INTO goals (title, id_project, target_minutes) VALUES ('Goal', 2, 60);
            INSERT INTO pomodoros (minutes, id_project, id_goal, id_task) VALUES (30, 2, 2, 1);
            ",
        )
        .unwrap();
    }

    #[test]
    fn rejects_a_session_for_a_missing_project_or_task() {
        let mut db = migrated_db();
        let conn = db.get_conn();

        let bad_project = conn.execute(
            "INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (10, 999, 1)",
            [],
        );
        let bad_task = conn.execute(
            "INSERT INTO pomodoros (minutes, id_project, id_task) VALUES (10, 1, -1)",
            [],
        );

        assert!(bad_project.is_err());
        assert!(bad_task.is_err());
    }

    #[test]
    fn deleting_a_project_removes_its_goals_and_sessions() {
        let mut db = migrated_db();
        let conn = db.get_conn();
        add_project_with_goal_and_session(conn);
        assert_eq!((count(conn, "goals"), count(conn, "pomodoros")), (2, 2));

        conn.execute("DELETE FROM projects WHERE id = 2", [])
            .unwrap();

        assert_eq!(count(conn, "goals"), 1, "only the example goal is left");
        assert_eq!(
            count(conn, "pomodoros"),
            1,
            "only the example session is left"
        );
    }

    #[test]
    fn deleting_a_goal_keeps_its_sessions_without_a_goal() {
        let mut db = migrated_db();
        let conn = db.get_conn();
        add_project_with_goal_and_session(conn);

        conn.execute("DELETE FROM goals WHERE id = 2", []).unwrap();

        let goal: Option<i64> = conn
            .query_row(
                "SELECT id_goal FROM pomodoros WHERE id_project = 2",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(goal, None);
    }

    fn project_total(conn: &Connection, id: i32) -> i32 {
        project_queries::get_all_projects(conn)
            .unwrap()
            .into_iter()
            .find(|p| p.id == id)
            .unwrap()
            .total_time_minutes
    }

    fn category_total(conn: &Connection, id: i32) -> i32 {
        category_queries::get_all_categories(conn)
            .unwrap()
            .into_iter()
            .find(|c| c.id == id)
            .unwrap()
            .total_time_minutes
    }

    fn task_total(conn: &Connection, id: i32) -> i32 {
        task_queries::get_all_tasks(conn)
            .unwrap()
            .into_iter()
            .find(|t| t.id == id)
            .unwrap()
            .total_time_minutes
    }

    /// (completed_minutes, is_completed) of the goal with `goal_id` in project `project_id`.
    fn goal_progress(conn: &Connection, project_id: i32, goal_id: i32) -> (i32, bool) {
        let project = project_queries::get_all_projects(conn)
            .unwrap()
            .into_iter()
            .find(|p| p.id == project_id)
            .unwrap();
        let goal = project.goals.into_iter().find(|g| g.id == goal_id).unwrap();
        (goal.completed_minutes, goal.is_completed)
    }

    #[test]
    fn totals_include_the_example_session_and_follow_new_ones() {
        let mut db = migrated_db();
        let conn = db.get_conn();
        // Example data: a 25 min session of project 1 / category 1 / task 1 / goal 1.
        assert_eq!(project_total(conn, 1), 25);
        assert_eq!(category_total(conn, 1), 25);
        assert_eq!(task_total(conn, 1), 25);

        add_project_with_goal_and_session(conn); // 30 min, project 2 / category 2 / task 1

        assert_eq!(project_total(conn, 2), 30);
        assert_eq!(category_total(conn, 2), 30);
        assert_eq!(task_total(conn, 1), 55);

        conn.execute("DELETE FROM pomodoros WHERE id_project = 2", [])
            .unwrap();

        assert_eq!(project_total(conn, 2), 0);
        assert_eq!(category_total(conn, 2), 0);
        assert_eq!(task_total(conn, 1), 25);
    }

    #[test]
    fn deleting_a_project_updates_category_and_task_totals() {
        let mut db = migrated_db();
        let conn = db.get_conn();
        add_project_with_goal_and_session(conn);

        conn.execute("DELETE FROM projects WHERE id = 2", [])
            .unwrap();

        assert_eq!(category_total(conn, 2), 0);
        assert_eq!(task_total(conn, 1), 25);
    }

    #[test]
    fn goal_completion_follows_its_target_and_sessions() {
        let mut db = migrated_db();
        let conn = db.get_conn();
        add_project_with_goal_and_session(conn); // goal 2: target 60, 30 done

        assert_eq!(goal_progress(conn, 2, 2), (30, false));

        conn.execute("UPDATE goals SET target_minutes = 20 WHERE id = 2", [])
            .unwrap();
        assert_eq!(
            goal_progress(conn, 2, 2),
            (30, true),
            "lowering the target completes it"
        );

        conn.execute("UPDATE goals SET target_minutes = 100 WHERE id = 2", [])
            .unwrap();
        assert_eq!(
            goal_progress(conn, 2, 2),
            (30, false),
            "raising it reopens the goal"
        );

        conn.execute("DELETE FROM pomodoros WHERE id_goal = 2", [])
            .unwrap();
        assert_eq!(goal_progress(conn, 2, 2), (0, false));
    }
}
