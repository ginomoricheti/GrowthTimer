-- Schema as shipped up to v0.3.x, before schema versioning existed.
-- Every statement is idempotent so it can also run on those existing
-- databases (they report PRAGMA user_version = 0).

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    total_time_minutes INTEGER DEFAULT 0,
    color VARCHAR(7) NOT NULL,
    created_at DATETIME DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    id_category INTEGER NOT NULL,
    color VARCHAR(7),
    total_time_minutes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_category) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title VARCHAR(255) NOT NULL,
    id_project INTEGER NOT NULL,
    target_minutes INTEGER DEFAULT 0,
    completed_minutes INTEGER DEFAULT 0,
    is_completed BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_project) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    color VARCHAR(7),
    total_time_minutes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS pomodoros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minutes INTEGER DEFAULT 25,
    id_project INTEGER NOT NULL,
    id_goal INTEGER,
    id_task INTEGER NOT NULL,
    created_at DATETIME DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_project) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (id_goal) REFERENCES goals(id) ON DELETE SET NULL,
    FOREIGN KEY (id_task) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(id_category);
CREATE INDEX IF NOT EXISTS idx_goals_project ON goals(id_project);
CREATE INDEX IF NOT EXISTS idx_pomodoros_project ON pomodoros(id_project);
CREATE INDEX IF NOT EXISTS idx_pomodoros_task ON pomodoros(id_task);
CREATE INDEX IF NOT EXISTS idx_pomodoros_goal ON pomodoros(id_goal);
CREATE INDEX IF NOT EXISTS idx_pomodoros_date ON pomodoros(created_at);

INSERT OR IGNORE INTO categories (id, name, color) VALUES
    (1, 'Personal', '#10B981'),
    (2, 'Work', '#3B82F6'),
    (3, 'Health', '#EF4444'),
    (4, 'Studies', '#8B5CF6'),
    (5, 'Finances', '#F59E0B'),
    (6, 'Home', '#06B6D4'),
    (7, 'Creativity', '#EC4899'),
    (8, 'Relationships', '#84CC16'),
    (9, 'Fitness', '#F97316'),
    (10, 'Hobbies', '#6366F1');

INSERT OR IGNORE INTO tasks (id, name, color) VALUES
    (1, 'Read', '#10B981'),
    (2, 'Study', '#8B5CF6'),
    (3, 'Practice', '#F59E0B'),
    (4, 'Debug', '#EF4444'),
    (5, 'Plan', '#3B82F6'),
    (6, 'Research', '#06B6D4'),
    (7, 'Document', '#84CC16'),
    (8, 'Review', '#F97316'),
    (9, 'Refactor', '#EC4899'),
    (10, 'Design', '#6366F1'),
    (11, 'Meditate', '#10B981'),
    (12, 'Exercise', '#EF4444'),
    (13, 'Cook', '#F59E0B'),
    (14, 'Organize', '#06B6D4');

-- Triggers that kept the denormalised totals in sync (replaced by derived
-- totals in a later migration).
CREATE TRIGGER IF NOT EXISTS update_project_time_on_pomodoro_insert
AFTER INSERT ON pomodoros
BEGIN
    UPDATE projects
    SET total_time_minutes = total_time_minutes + NEW.minutes,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.id_project;

    UPDATE categories
    SET total_time_minutes = total_time_minutes + NEW.minutes
    WHERE id = (SELECT id_category FROM projects WHERE id = NEW.id_project);

    UPDATE tasks
    SET total_time_minutes = total_time_minutes + NEW.minutes
    WHERE id = NEW.id_task;

    UPDATE goals
    SET completed_minutes = completed_minutes + NEW.minutes,
        updated_at = CURRENT_TIMESTAMP,
        is_completed = CASE
            WHEN completed_minutes + NEW.minutes >= target_minutes THEN TRUE
            ELSE FALSE
        END
    WHERE id = NEW.id_goal;
END;

CREATE TRIGGER IF NOT EXISTS update_project_time_on_pomodoro_delete
AFTER DELETE ON pomodoros
BEGIN
    UPDATE projects
    SET total_time_minutes = total_time_minutes - OLD.minutes,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = OLD.id_project;

    UPDATE categories
    SET total_time_minutes = total_time_minutes - OLD.minutes
    WHERE id = (SELECT id_category FROM projects WHERE id = OLD.id_project);

    UPDATE tasks
    SET total_time_minutes = total_time_minutes - OLD.minutes
    WHERE id = OLD.id_task;

    UPDATE goals
    SET completed_minutes = completed_minutes - OLD.minutes,
        updated_at = CURRENT_TIMESTAMP,
        is_completed = CASE
            WHEN completed_minutes - OLD.minutes >= target_minutes THEN TRUE
            ELSE FALSE
        END
    WHERE id = OLD.id_goal;
END;
