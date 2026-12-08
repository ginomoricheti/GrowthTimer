-- Foreign keys were never enabled before this version, so deleting a project
-- left its goals and sessions behind. Apply the cascades the schema always
-- declared. Sessions whose task no longer exists are left alone: tasks cannot
-- be deleted, so those rows hold real time that was saved with an invalid
-- task id and must not be silently discarded.
DELETE FROM projects WHERE id_category NOT IN (SELECT id FROM categories);
DELETE FROM goals WHERE id_project NOT IN (SELECT id FROM projects);
DELETE FROM pomodoros WHERE id_project NOT IN (SELECT id FROM projects);
UPDATE pomodoros SET id_goal = NULL
    WHERE id_goal IS NOT NULL AND id_goal NOT IN (SELECT id FROM goals);
