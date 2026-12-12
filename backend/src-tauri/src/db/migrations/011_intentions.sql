-- What the user means to do on a day (not a task and not a goal: a short line that is
-- decided about, never silently deleted). `day` is the local day (YYYY-MM-DD) the intention
-- is for; carrying it over moves it to today. An intention that is neither done nor let go
-- stays open, and the app asks about it again once its day is past.
-- The text limit is enforced by the service (services/validation.rs).
CREATE TABLE intentions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'dropped')),
    day TEXT NOT NULL DEFAULT (date('now', 'localtime')),
    created_at DATETIME DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX idx_intentions_status ON intentions(status, day);
