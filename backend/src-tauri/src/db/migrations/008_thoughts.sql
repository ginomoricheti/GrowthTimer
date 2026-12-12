-- Thought parking: something that crossed the user's mind during a work block,
-- written down so it can be dealt with later. `id_pomodoro` is the session it was
-- captured in, set when that session is saved; a thought outlives its session.
-- The text limit is enforced by the service (services/validation.rs).
CREATE TABLE thoughts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'dropped')),
    id_pomodoro INTEGER,
    created_at DATETIME DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_pomodoro) REFERENCES pomodoros(id) ON DELETE SET NULL
);

CREATE INDEX idx_thoughts_status ON thoughts(status);
CREATE INDEX idx_thoughts_pomodoro ON thoughts(id_pomodoro);
