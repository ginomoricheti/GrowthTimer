use crate::db::database::Database;
use crate::db::{period::SESSION_IN_PERIOD, thought_queries};
use crate::error::AppError;
use crate::models::focus::{FocusDay, FocusItem, FocusReport, FocusSession};
use crate::services::validation;
use rusqlite::{params, Connection};

/// The longest period a focus report covers.
pub const MAX_REPORT_DAYS: i64 = 31;

/// What was worked on between `from` and `to` (`YYYY-MM-DD`, both included, at most a
/// month), compared with the period of the same length right before it.
pub fn fetch_focus_report(
    db: &mut Database,
    from: &str,
    to: &str,
) -> Result<FocusReport, AppError> {
    let conn = db.get_conn();
    let from = validation::real_date(conn, from)?;
    let to = validation::real_date(conn, to)?;
    validation::period(Some(&from), Some(&to))?; // the start cannot come after the end

    let days: i64 = conn.query_row(
        "SELECT CAST(julianday(?2) - julianday(?1) AS INTEGER) + 1",
        [&from, &to],
        |row| row.get(0),
    )?;
    if days > MAX_REPORT_DAYS {
        return Err(AppError::Validation(format!(
            "A report covers at most {MAX_REPORT_DAYS} days."
        )));
    }
    let (previous_from, previous_to): (String, String) = conn.query_row(
        "SELECT date(?1, '-' || ?3 || ' days'), date(?1, '-1 day')",
        params![from, to, days],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;

    let ranges = Ranges {
        from: &from,
        to: &to,
        previous_from: &previous_from,
        previous_to: &previous_to,
    };
    let (total_minutes, session_count) = totals(conn, &from, &to)?;
    let (previous_total_minutes, _) = totals(conn, &previous_from, &previous_to)?;

    Ok(FocusReport {
        by_project: grouped(conn, "pr.id, pr.name", "pr.id", &ranges)?,
        by_category: grouped(conn, "c.id, c.name", "c.id", &ranges)?,
        by_task: grouped(conn, "t.id, t.name", "t.id", &ranges)?,
        days: sessions_by_day(conn, &from, &to)?,
        from,
        to,
        previous_from,
        previous_to,
        total_minutes,
        previous_total_minutes,
        session_count,
    })
}

struct Ranges<'a> {
    from: &'a str,
    to: &'a str,
    previous_from: &'a str,
    previous_to: &'a str,
}

fn totals(conn: &Connection, from: &str, to: &str) -> Result<(i64, i64), rusqlite::Error> {
    conn.query_row(
        &format!("SELECT COALESCE(SUM(p.minutes), 0), COUNT(*) FROM pomodoros p WHERE {SESSION_IN_PERIOD}"),
        params![from, to],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
}

/// `columns` are the id and the name of what to group by; both come from this module.
fn grouped(
    conn: &Connection,
    columns: &str,
    group_by: &str,
    ranges: &Ranges,
) -> Result<Vec<FocusItem>, rusqlite::Error> {
    let mut stmt = conn.prepare(&format!(
        "
        SELECT {columns},
               SUM(CASE WHEN substr(p.created_at, 1, 10) BETWEEN ?1 AND ?2 THEN p.minutes ELSE 0 END) AS in_period,
               SUM(CASE WHEN substr(p.created_at, 1, 10) BETWEEN ?3 AND ?4 THEN p.minutes ELSE 0 END)
        FROM pomodoros p
        JOIN projects pr ON pr.id = p.id_project
        JOIN categories c ON c.id = pr.id_category
        JOIN tasks t ON t.id = p.id_task
        WHERE substr(p.created_at, 1, 10) BETWEEN ?3 AND ?2
        GROUP BY {group_by}
        HAVING in_period > 0
        ORDER BY in_period DESC, {group_by}
        "
    ))?;
    let items = stmt
        .query_map(
            params![
                ranges.from,
                ranges.to,
                ranges.previous_from,
                ranges.previous_to
            ],
            |row| {
                Ok(FocusItem {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    minutes: row.get(2)?,
                    previous_minutes: row.get(3)?,
                })
            },
        )?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

fn sessions_by_day(
    conn: &Connection,
    from: &str,
    to: &str,
) -> Result<Vec<FocusDay>, rusqlite::Error> {
    let mut thoughts = thought_queries::get_thoughts_by_session(conn)?;
    let mut stmt = conn.prepare(&format!(
        "
        SELECT substr(p.created_at, 1, 10),
               substr(COALESCE(p.started_at, datetime(p.created_at, '-' || p.minutes || ' minutes')), 12, 5),
               pr.name, t.name, p.minutes, p.estimated_minutes, p.note, p.id
        FROM pomodoros p
        JOIN projects pr ON pr.id = p.id_project
        JOIN tasks t ON t.id = p.id_task
        WHERE {SESSION_IN_PERIOD}
        ORDER BY p.created_at, p.id
        "
    ))?;

    let mut days: Vec<FocusDay> = Vec::new();
    let rows = stmt.query_map(params![from, to], |row| {
        let id: i32 = row.get(7)?;
        Ok((
            row.get::<_, String>(0)?,
            FocusSession {
                time: row.get(1)?,
                project: row.get(2)?,
                task: row.get(3)?,
                minutes: row.get(4)?,
                estimated_minutes: row.get(5)?,
                note: row.get(6)?,
                thoughts: Vec::new(),
            },
            id,
        ))
    })?;
    for row in rows {
        let (date, mut session, id) = row?;
        session.thoughts = thoughts.remove(&id).unwrap_or_default();
        match days.last_mut() {
            Some(day) if day.date == date => {
                day.minutes += i64::from(session.minutes);
                day.sessions.push(session);
            }
            _ => days.push(FocusDay {
                date,
                minutes: i64::from(session.minutes),
                sessions: vec![session],
            }),
        }
    }
    Ok(days)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;

    fn db_with_sessions() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db.get_conn()
            .execute_batch(
                "
                DELETE FROM pomodoros;
                INSERT INTO projects (name, id_category, color) VALUES ('Guitar', 2, '#000000');
                -- The week before (Dec 1-7)
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (60, 1, 1, '2026-12-03 10:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (30, 2, 1, '2026-12-07 23:59:59');
                -- The week itself (Dec 8-14)
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at, started_at, note, estimated_minutes)
                    VALUES (90, 1, 1, '2026-12-08 00:00:00', '2026-12-07 22:30:00', 'Chapter 3', 60);
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at, started_at) VALUES (45, 1, 2, '2026-12-08 18:45:00', '2026-12-08 18:00:00');
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at, started_at) VALUES (25, 2, 1, '2026-12-14 09:25:00', '2026-12-14 09:00:00');
                -- After it
                INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (99, 1, 1, '2026-12-15 00:00:00');
                ",
            )
            .unwrap();
        db
    }

    fn report(db: &mut Database) -> FocusReport {
        fetch_focus_report(db, "2026-12-08", "2026-12-14").unwrap()
    }

    #[test]
    fn totals_cover_the_period_and_the_one_before_it() {
        let mut db = db_with_sessions();

        let report = report(&mut db);

        assert_eq!((report.total_minutes, report.session_count), (160, 3));
        assert_eq!(report.previous_total_minutes, 90);
        assert_eq!(
            (report.previous_from.as_str(), report.previous_to.as_str()),
            ("2026-12-01", "2026-12-07")
        );
    }

    #[test]
    fn projects_come_with_their_previous_minutes_most_worked_first() {
        let mut db = db_with_sessions();

        let report = report(&mut db);

        let names: Vec<_> = report
            .by_project
            .iter()
            .map(|item| item.name.as_str())
            .collect();
        assert_eq!(names, ["Example Project", "Guitar"]);
        assert_eq!(
            (
                report.by_project[0].minutes,
                report.by_project[0].previous_minutes
            ),
            (135, 60)
        );
        assert_eq!(
            (
                report.by_project[1].minutes,
                report.by_project[1].previous_minutes
            ),
            (25, 30)
        );
        assert_eq!(report.by_category.len(), 2);
        assert_eq!(
            report.by_task.iter().map(|task| task.minutes).sum::<i64>(),
            160
        );
    }

    #[test]
    fn what_was_only_worked_in_the_previous_period_is_left_out() {
        let mut db = db_with_sessions();
        db.get_conn()
            .execute(
                "INSERT INTO tasks (name, color) VALUES ('Old task', '#111111')",
                [],
            )
            .unwrap();
        db.get_conn()
            .execute(
                "INSERT INTO pomodoros (minutes, id_project, id_task, created_at) VALUES (20, 1, (SELECT MAX(id) FROM tasks), '2026-12-02 10:00:00')",
                [],
            )
            .unwrap();

        let report = report(&mut db);

        assert!(report.by_task.iter().all(|task| task.name != "Old task"));
    }

    #[test]
    fn days_list_their_sessions_oldest_first_with_the_day_they_were_saved() {
        let mut db = db_with_sessions();

        let report = report(&mut db);

        let dates: Vec<_> = report
            .days
            .iter()
            .map(|day| (day.date.as_str(), day.minutes))
            .collect();
        assert_eq!(dates, [("2026-12-08", 135), ("2026-12-14", 25)]);
        let first = &report.days[0].sessions[0];
        assert_eq!(
            (first.time.as_str(), first.minutes),
            ("22:30", 90),
            "it started the evening before"
        );
        assert_eq!(first.note.as_deref(), Some("Chapter 3"));
        assert_eq!(first.estimated_minutes, Some(60));
        assert_eq!(report.days[0].sessions.len(), 2);
    }

    #[test]
    fn parked_thoughts_come_with_their_session_except_those_let_go() {
        let mut db = db_with_sessions();
        db.get_conn()
            .execute_batch(
                "
                INSERT INTO thoughts (text, status, id_pomodoro) VALUES ('reply to Ana', 'open', (SELECT id FROM pomodoros WHERE created_at = '2026-12-08 18:45:00'));
                INSERT INTO thoughts (text, status, id_pomodoro) VALUES ('forget it', 'dropped', (SELECT id FROM pomodoros WHERE created_at = '2026-12-08 18:45:00'));
                ",
            )
            .unwrap();

        let report = report(&mut db);

        assert_eq!(report.days[0].sessions[1].thoughts, ["reply to Ana"]);
        assert!(report.days[0].sessions[0].thoughts.is_empty());
    }

    #[test]
    fn an_empty_period_is_a_valid_report_with_nothing_in_it() {
        let mut db = db_with_sessions();

        let report = fetch_focus_report(&mut db, "2025-01-01", "2025-01-07").unwrap();

        assert_eq!(
            (
                report.total_minutes,
                report.session_count,
                report.previous_total_minutes
            ),
            (0, 0, 0)
        );
        assert!(report.by_project.is_empty() && report.days.is_empty());
    }

    #[test]
    fn a_report_is_at_most_a_month_long() {
        let mut db = db_with_sessions();

        assert!(
            fetch_focus_report(&mut db, "2026-12-01", "2026-12-31").is_ok(),
            "31 days"
        );
        assert!(matches!(
            fetch_focus_report(&mut db, "2026-12-01", "2027-01-01"),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn rejects_a_backwards_malformed_or_made_up_period() {
        let mut db = db_with_sessions();

        for (from, to) in [
            ("2026-12-14", "2026-12-08"),
            ("soon", "2026-12-08"),
            ("2026-02-31", "2026-03-05"),
        ] {
            assert!(
                matches!(
                    fetch_focus_report(&mut db, from, to),
                    Err(AppError::Validation(_))
                ),
                "{from} {to}"
            );
        }
    }
}
