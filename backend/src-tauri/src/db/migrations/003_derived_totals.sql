-- Totals used to be denormalised counters kept in sync by triggers that only
-- covered inserting/deleting a session, so they drifted (deleting a project,
-- editing a goal's target, ...). Derive them from the sessions instead: they
-- are always correct and need no repair routine.
DROP TRIGGER IF EXISTS update_project_time_on_pomodoro_insert;
DROP TRIGGER IF EXISTS update_project_time_on_pomodoro_delete;

ALTER TABLE categories DROP COLUMN total_time_minutes;
ALTER TABLE projects DROP COLUMN total_time_minutes;
ALTER TABLE tasks DROP COLUMN total_time_minutes;
ALTER TABLE goals DROP COLUMN completed_minutes;
ALTER TABLE goals DROP COLUMN is_completed;

-- Minutes per entity; join with LEFT JOIN + COALESCE(total_minutes, 0).
CREATE VIEW project_totals AS
    SELECT id_project AS id, SUM(minutes) AS total_minutes
    FROM pomodoros GROUP BY id_project;

CREATE VIEW goal_totals AS
    SELECT id_goal AS id, SUM(minutes) AS total_minutes
    FROM pomodoros WHERE id_goal IS NOT NULL GROUP BY id_goal;

CREATE VIEW task_totals AS
    SELECT id_task AS id, SUM(minutes) AS total_minutes
    FROM pomodoros GROUP BY id_task;

CREATE VIEW category_totals AS
    SELECT pr.id_category AS id, SUM(p.minutes) AS total_minutes
    FROM pomodoros p JOIN projects pr ON pr.id = p.id_project
    GROUP BY pr.id_category;
