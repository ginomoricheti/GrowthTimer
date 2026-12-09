use crate::db::intelligence_queries;
use crate::db::Database;
use crate::error::AppError;
use crate::models::intelligences::{
    IntelligenceCatalog, IntelligenceProjectItem, IntelligenceSummaryItem, IntelligenceWeight,
};
use crate::services::validation;
use rusqlite::Connection;
use std::collections::HashSet;

/// More than this and every project ends up spread thinly over all of them,
/// which makes the radar a regular polygon that says nothing.
pub const MAX_INTELLIGENCES_PER_PROJECT: usize = 3;

pub fn fetch_catalog(db: &mut Database) -> Result<IntelligenceCatalog, AppError> {
    let conn = db.get_conn();
    Ok(IntelligenceCatalog {
        intelligences: intelligence_queries::get_intelligences(conn)?,
        category_defaults: intelligence_queries::get_all_category_defaults(conn)?,
    })
}

/// What a new project of `id_category` starts with.
pub fn defaults_for_category(
    conn: &Connection,
    id_category: i32,
) -> Result<Vec<IntelligenceWeight>, AppError> {
    Ok(intelligence_queries::get_category_weights(
        conn,
        id_category,
    )?)
}

/// A project's weights must name 1 to 3 different, existing intelligences, each
/// worth 1 to 100, and add up to exactly 100.
pub fn validate_weights(conn: &Connection, weights: &[IntelligenceWeight]) -> Result<(), AppError> {
    if weights.is_empty() {
        return Err(AppError::Validation(
            "Pick at least one intelligence for the project.".into(),
        ));
    }
    if weights.len() > MAX_INTELLIGENCES_PER_PROJECT {
        return Err(AppError::Validation(format!(
            "A project can work at most {MAX_INTELLIGENCES_PER_PROJECT} intelligences."
        )));
    }

    let mut seen = HashSet::new();
    for item in weights {
        if !seen.insert(item.id_intelligence) {
            return Err(AppError::Validation(
                "An intelligence can only be listed once.".into(),
            ));
        }
        if !(1..=100).contains(&item.weight) {
            return Err(AppError::Validation(
                "Each weight must be between 1 and 100.".into(),
            ));
        }
        if !intelligence_queries::intelligence_exists(conn, item.id_intelligence)? {
            return Err(AppError::Validation(
                "That intelligence does not exist.".into(),
            ));
        }
    }

    let total: i32 = weights.iter().map(|item| item.weight).sum();
    if total != 100 {
        return Err(AppError::Validation(format!(
            "The weights must add up to 100 (they add up to {total})."
        )));
    }
    Ok(())
}

/// Replaces a project's weights. Call it inside the transaction that also
/// writes the project, and validate first.
pub fn replace_project_weights(
    conn: &Connection,
    id_project: i32,
    weights: &[IntelligenceWeight],
) -> Result<(), AppError> {
    intelligence_queries::clear_project_weights(conn, id_project)?;
    for weight in weights {
        intelligence_queries::insert_project_weight(conn, id_project, weight)?;
    }
    Ok(())
}

/// Changes the intelligences a project works. The history is re-counted
/// because the minutes per intelligence are derived from the weights.
pub fn set_project_intelligences(
    db: &mut Database,
    id_project: i32,
    weights: &[IntelligenceWeight],
) -> Result<(), AppError> {
    let id_project = validation::positive("Project", id_project)?;
    let conn = db.get_conn();
    validate_weights(conn, weights)?;

    let tx = conn.transaction()?;
    let touched = tx.execute(
        "UPDATE projects SET updated_at = datetime('now', 'localtime') WHERE id = ?1",
        [id_project],
    )?;
    if touched == 0 {
        return Err(AppError::Validation(
            "That project no longer exists. Refresh and try again.".into(),
        ));
    }
    replace_project_weights(&tx, id_project, weights)?;
    tx.commit()?;
    Ok(())
}

/// Minutes per intelligence, optionally within a period (`YYYY-MM-DD`, both ends included).
pub fn fetch_summary(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<IntelligenceSummaryItem>, AppError> {
    let (from, to) = validation::period(from, to)?;
    Ok(intelligence_queries::summary(
        db.get_conn(),
        from.as_deref(),
        to.as_deref(),
    )?)
}

/// Minutes per project and intelligence, optionally within a period.
pub fn fetch_summary_by_project(
    db: &mut Database,
    from: Option<&str>,
    to: Option<&str>,
) -> Result<Vec<IntelligenceProjectItem>, AppError> {
    let (from, to) = validation::period(from, to)?;
    Ok(intelligence_queries::summary_by_project(
        db.get_conn(),
        from.as_deref(),
        to.as_deref(),
    )?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations;
    use crate::models::projects::{ProjectCreate, ProjectUpdate};
    use crate::services::project_service;

    const LINGUISTIC: i32 = 1;
    const LOGICAL: i32 = 2;
    const SPATIAL: i32 = 3;
    const BODILY: i32 = 4;
    const MUSICAL: i32 = 5;
    const INTRAPERSONAL: i32 = 7;

    fn migrated_db() -> Database {
        let mut db = Database::new_in_memory().unwrap();
        migrations::migrate(db.get_conn()).unwrap();
        db
    }

    fn w(id_intelligence: i32, weight: i32) -> IntelligenceWeight {
        IntelligenceWeight {
            id_intelligence,
            weight,
        }
    }

    fn weights_of(db: &mut Database, id_project: i32) -> Vec<IntelligenceWeight> {
        project_service::fetch_all_projects(db)
            .unwrap()
            .into_iter()
            .find(|p| p.id == id_project)
            .unwrap()
            .intelligences
    }

    fn minutes(items: &[IntelligenceSummaryItem], id: i32) -> f64 {
        items.iter().find(|i| i.id == id).unwrap().minutes
    }

    /// A project of category 9 (Fitness) with 100 minutes of work on 2025-06-01.
    fn project_with_a_session(db: &mut Database) -> i32 {
        let created = project_service::insert_project(
            db,
            &ProjectCreate {
                name: "Gym".into(),
                id_category: 9,
                color: "#000000".into(),
                intelligences: None,
            },
        )
        .unwrap();
        db.get_conn()
            .execute(
                "INSERT INTO pomodoros (minutes, id_project, id_task, created_at)
                 VALUES (100, ?1, 1, '2025-06-01 10:00:00')",
                [created.id],
            )
            .unwrap();
        created.id
    }

    mod validating {
        use super::*;

        fn check(weights: &[IntelligenceWeight]) -> Result<(), AppError> {
            let db = &mut migrated_db();
            validate_weights(db.get_conn(), weights)
        }

        #[test]
        fn accepts_one_to_three_that_add_up_to_100() {
            assert!(check(&[w(LOGICAL, 100)]).is_ok());
            assert!(check(&[w(LOGICAL, 60), w(LINGUISTIC, 40)]).is_ok());
            assert!(check(&[w(LOGICAL, 50), w(LINGUISTIC, 30), w(SPATIAL, 20)]).is_ok());
        }

        #[test]
        fn rejects_none_and_more_than_three() {
            assert!(
                matches!(check(&[]), Err(AppError::Validation(m)) if m.contains("at least one"))
            );
            let four = [w(1, 25), w(2, 25), w(3, 25), w(4, 25)];
            assert!(
                matches!(check(&four), Err(AppError::Validation(m)) if m.contains("at most 3"))
            );
        }

        #[test]
        fn rejects_weights_that_do_not_add_up_to_100_and_says_by_how_much() {
            assert!(matches!(
                check(&[w(LOGICAL, 60), w(LINGUISTIC, 30)]),
                Err(AppError::Validation(m)) if m.contains("add up to 100") && m.contains("90")
            ));
            assert!(check(&[w(LOGICAL, 60), w(LINGUISTIC, 50)]).is_err());
        }

        #[test]
        fn rejects_out_of_range_weights() {
            assert!(check(&[w(LOGICAL, 0), w(LINGUISTIC, 100)]).is_err());
            assert!(check(&[w(LOGICAL, 101)]).is_err());
            assert!(check(&[w(LOGICAL, -10), w(LINGUISTIC, 110)]).is_err());
        }

        #[test]
        fn rejects_a_repeated_or_unknown_intelligence() {
            assert!(matches!(
                check(&[w(LOGICAL, 50), w(LOGICAL, 50)]),
                Err(AppError::Validation(m)) if m.contains("only be listed once")
            ));
            assert!(matches!(
                check(&[w(99, 100)]),
                Err(AppError::Validation(m)) if m.contains("does not exist")
            ));
        }
    }

    mod catalog {
        use super::*;

        #[test]
        fn lists_the_intelligences_and_what_each_category_starts_with() {
            let mut db = migrated_db();

            let catalog = fetch_catalog(&mut db).unwrap();

            assert_eq!(catalog.intelligences.len(), 8);
            assert_eq!(catalog.category_defaults.len(), 10);
            let fitness = catalog
                .category_defaults
                .iter()
                .find(|c| c.id_category == 9)
                .unwrap();
            assert_eq!(fitness.weights, [w(BODILY, 80), w(INTRAPERSONAL, 20)]);
        }
    }

    mod setting_them {
        use super::*;

        #[test]
        fn replaces_the_intelligences_of_a_project() {
            let mut db = migrated_db();

            set_project_intelligences(&mut db, 1, &[w(LOGICAL, 70), w(MUSICAL, 30)]).unwrap();

            assert_eq!(weights_of(&mut db, 1), [w(LOGICAL, 70), w(MUSICAL, 30)]);
        }

        #[test]
        fn an_invalid_change_leaves_the_project_as_it_was() {
            let mut db = migrated_db();
            let before = weights_of(&mut db, 1);

            for bad in [vec![], vec![w(LOGICAL, 99)], vec![w(99, 100)]] {
                assert!(set_project_intelligences(&mut db, 1, &bad).is_err());
            }

            assert_eq!(weights_of(&mut db, 1), before);
        }

        #[test]
        fn a_project_that_was_deleted_says_so() {
            let mut db = migrated_db();

            let result = set_project_intelligences(&mut db, 999, &[w(LOGICAL, 100)]);

            assert!(
                matches!(result, Err(AppError::Validation(m)) if m.contains("no longer exists"))
            );
        }

        #[test]
        fn deleting_the_project_deletes_its_weights() {
            let mut db = migrated_db();

            project_service::delete_project(&mut db, 1).unwrap();

            let left: i64 = db
                .get_conn()
                .query_row("SELECT COUNT(*) FROM project_intelligences", [], |r| {
                    r.get(0)
                })
                .unwrap();
            assert_eq!(left, 0);
        }
    }

    mod creating_and_editing_projects {
        use super::*;

        fn create(
            db: &mut Database,
            id_category: i32,
            intelligences: Option<Vec<IntelligenceWeight>>,
        ) -> Result<i32, AppError> {
            project_service::insert_project(
                db,
                &ProjectCreate {
                    name: "New".into(),
                    id_category,
                    color: "#123456".into(),
                    intelligences,
                },
            )
            .map(|p| p.id)
        }

        #[test]
        fn a_new_project_starts_with_the_defaults_of_its_category() {
            let mut db = migrated_db();

            let created = project_service::insert_project(
                &mut db,
                &ProjectCreate {
                    name: "Gym".into(),
                    id_category: 9,
                    color: "#000000".into(),
                    intelligences: None,
                },
            )
            .unwrap();

            assert_eq!(created.intelligences, [w(BODILY, 80), w(INTRAPERSONAL, 20)]);
            assert_eq!(weights_of(&mut db, created.id), created.intelligences);
        }

        #[test]
        fn a_new_project_can_choose_its_own() {
            let mut db = migrated_db();

            let id = create(&mut db, 9, Some(vec![w(MUSICAL, 100)])).unwrap();

            assert_eq!(weights_of(&mut db, id), [w(MUSICAL, 100)]);
        }

        #[test]
        fn invalid_weights_do_not_leave_a_half_created_project() {
            let mut db = migrated_db();
            let before = project_service::fetch_all_projects(&mut db).unwrap().len();

            assert!(create(&mut db, 9, Some(vec![w(MUSICAL, 40)])).is_err());
            assert!(create(&mut db, 999, None).is_err()); // unknown category

            assert_eq!(
                project_service::fetch_all_projects(&mut db).unwrap().len(),
                before
            );
            let orphans: i64 = db
                .get_conn()
                .query_row(
                    "SELECT COUNT(*) FROM project_intelligences WHERE id_project NOT IN (SELECT id FROM projects)",
                    [],
                    |r| r.get(0),
                )
                .unwrap();
            assert_eq!(orphans, 0);
        }

        fn edit(
            id: i32,
            id_category: i32,
            intelligences: Option<Vec<IntelligenceWeight>>,
        ) -> ProjectUpdate {
            ProjectUpdate {
                id,
                name: "Edited".into(),
                id_category,
                color: "#654321".into(),
                intelligences,
            }
        }

        #[test]
        fn editing_without_intelligences_keeps_the_ones_it_has_even_when_the_category_changes() {
            let mut db = migrated_db();
            set_project_intelligences(&mut db, 1, &[w(SPATIAL, 100)]).unwrap();

            project_service::update_project(&mut db, &edit(1, 9, None)).unwrap();

            assert_eq!(weights_of(&mut db, 1), [w(SPATIAL, 100)]);
        }

        #[test]
        fn editing_with_intelligences_replaces_them() {
            let mut db = migrated_db();

            project_service::update_project(&mut db, &edit(1, 1, Some(vec![w(LOGICAL, 100)])))
                .unwrap();

            assert_eq!(weights_of(&mut db, 1), [w(LOGICAL, 100)]);
        }

        #[test]
        fn an_edit_with_invalid_weights_changes_nothing_at_all() {
            let mut db = migrated_db();
            let name_before = project_service::fetch_all_projects(&mut db).unwrap()[0]
                .name
                .clone();
            let weights_before = weights_of(&mut db, 1);

            let result =
                project_service::update_project(&mut db, &edit(1, 1, Some(vec![w(LOGICAL, 10)])));

            assert!(result.is_err());
            assert_eq!(
                project_service::fetch_all_projects(&mut db).unwrap()[0].name,
                name_before
            );
            assert_eq!(weights_of(&mut db, 1), weights_before);
        }
    }

    mod summary {
        use super::*;

        #[test]
        fn has_a_row_for_each_intelligence_even_with_no_sessions() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();

            let items = fetch_summary(&mut db, None, None).unwrap();

            assert_eq!(items.len(), 8);
            assert!(items.iter().all(|i| i.minutes == 0.0));
            assert_eq!(
                items.iter().map(|i| i.id).collect::<Vec<_>>(),
                (1..=8).collect::<Vec<_>>()
            );
        }

        #[test]
        fn splits_each_sessions_minutes_by_the_weights_of_its_project() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            project_with_a_session(&mut db); // Fitness: bodily 80, intrapersonal 20; 100 minutes

            let items = fetch_summary(&mut db, None, None).unwrap();

            assert_eq!(minutes(&items, BODILY), 80.0);
            assert_eq!(minutes(&items, INTRAPERSONAL), 20.0);
            assert_eq!(minutes(&items, MUSICAL), 0.0);
        }

        #[test]
        fn the_intelligences_add_up_to_the_minutes_worked() {
            let mut db = migrated_db();
            let gym = project_with_a_session(&mut db);
            set_project_intelligences(
                &mut db,
                gym,
                &[w(BODILY, 50), w(INTRAPERSONAL, 30), w(MUSICAL, 20)],
            )
            .unwrap();

            let items = fetch_summary(&mut db, None, None).unwrap();

            let total: f64 = items.iter().map(|i| i.minutes).sum();
            let worked: f64 = db
                .get_conn()
                .query_row("SELECT SUM(minutes) FROM pomodoros", [], |r| r.get(0))
                .unwrap();
            assert!((total - worked).abs() < 1e-9, "{total} vs {worked}");
        }

        #[test]
        fn changing_the_weights_counts_the_whole_history_again() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            let gym = project_with_a_session(&mut db);
            assert_eq!(
                minutes(&fetch_summary(&mut db, None, None).unwrap(), BODILY),
                80.0
            );

            set_project_intelligences(&mut db, gym, &[w(MUSICAL, 100)]).unwrap();

            let items = fetch_summary(&mut db, None, None).unwrap();
            assert_eq!(minutes(&items, BODILY), 0.0, "the old split is gone");
            assert_eq!(minutes(&items, MUSICAL), 100.0, "the past was recounted");
        }

        #[test]
        fn can_be_limited_to_recent_sessions() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            let gym = project_with_a_session(&mut db); // 100 min on 2025-06-01
            db.get_conn()
                .execute(
                    "INSERT INTO pomodoros (minutes, id_project, id_task, created_at)
                     VALUES (50, ?1, 1, '2025-06-20 09:00:00')",
                    [gym],
                )
                .unwrap();

            let all = fetch_summary(&mut db, None, None).unwrap();
            let recent = fetch_summary(&mut db, Some("2025-06-10"), None).unwrap();
            let from_the_day = fetch_summary(&mut db, Some("2025-06-20"), None).unwrap();

            assert_eq!(minutes(&all, BODILY), 120.0); // 150 * 0.8
            assert_eq!(minutes(&recent, BODILY), 40.0); // only the 50-minute one
            assert_eq!(
                minutes(&from_the_day, BODILY),
                40.0,
                "the day itself counts"
            );
        }

        #[test]
        fn can_be_limited_to_a_period_with_both_ends_included() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            let gym = project_with_a_session(&mut db); // 100 min on 2025-06-01
            db.get_conn()
                .execute(
                    "INSERT INTO pomodoros (minutes, id_project, id_task, created_at)
                     VALUES (50, ?1, 1, '2025-06-20 09:00:00')",
                    [gym],
                )
                .unwrap();

            let first_day = fetch_summary(&mut db, Some("2025-06-01"), Some("2025-06-01")).unwrap();
            let gap = fetch_summary(&mut db, Some("2025-06-02"), Some("2025-06-19")).unwrap();
            let both = fetch_summary(&mut db, Some("2025-06-01"), Some("2025-06-20")).unwrap();

            assert_eq!(minutes(&first_day, BODILY), 80.0);
            assert_eq!(minutes(&gap, BODILY), 0.0);
            assert_eq!(minutes(&both, BODILY), 120.0);
        }

        #[test]
        fn rejects_a_date_that_is_not_one() {
            let mut db = migrated_db();

            assert!(matches!(
                fetch_summary(&mut db, Some("last month"), None),
                Err(AppError::Validation(_))
            ));
        }

        #[test]
        fn by_project_splits_like_the_summary_and_adds_up_to_it() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            let gym = project_with_a_session(&mut db); // bodily 80, intrapersonal 20; 100 min
            let band = project_service::insert_project(
                &mut db,
                &ProjectCreate {
                    name: "Band".into(),
                    id_category: 7,
                    color: "#111111".into(),
                    intelligences: Some(vec![w(MUSICAL, 100)]),
                },
            )
            .unwrap();
            db.get_conn()
                .execute(
                    "INSERT INTO pomodoros (minutes, id_project, id_task, created_at)
                     VALUES (30, ?1, 1, '2025-06-02 10:00:00')",
                    [band.id],
                )
                .unwrap();

            let rows = fetch_summary_by_project(&mut db, None, None).unwrap();
            let of = |project: i32, intelligence: i32| {
                rows.iter()
                    .find(|r| r.id_project == project && r.id_intelligence == intelligence)
                    .map(|r| r.minutes)
            };

            assert_eq!(of(gym, BODILY), Some(80.0));
            assert_eq!(of(gym, INTRAPERSONAL), Some(20.0));
            assert_eq!(of(band.id, MUSICAL), Some(30.0));
            assert_eq!(of(band.id, BODILY), None, "no weight, no row");

            let by_intelligence = fetch_summary(&mut db, None, None).unwrap();
            for item in &by_intelligence {
                let sum: f64 = rows
                    .iter()
                    .filter(|r| r.id_intelligence == item.id)
                    .map(|r| r.minutes)
                    .sum();
                assert!((sum - item.minutes).abs() < 1e-9, "{} differs", item.key);
            }
        }

        #[test]
        fn by_project_skips_projects_without_work_in_the_period() {
            let mut db = migrated_db();
            db.get_conn().execute("DELETE FROM pomodoros", []).unwrap();
            project_with_a_session(&mut db); // 2025-06-01

            assert!(!fetch_summary_by_project(&mut db, None, None)
                .unwrap()
                .is_empty());
            assert!(fetch_summary_by_project(&mut db, Some("2025-07-01"), None)
                .unwrap()
                .is_empty());
        }

        #[test]
        fn by_project_rejects_a_date_that_is_not_one() {
            let mut db = migrated_db();

            assert!(matches!(
                fetch_summary_by_project(&mut db, Some("soon"), None),
                Err(AppError::Validation(_))
            ));
        }

        #[test]
        fn a_deleted_project_no_longer_counts() {
            let mut db = migrated_db();
            let gym = project_with_a_session(&mut db);

            project_service::delete_project(&mut db, gym).unwrap();

            let items = fetch_summary(&mut db, None, None).unwrap();
            assert_eq!(minutes(&items, BODILY), 0.0);
        }
    }
}
