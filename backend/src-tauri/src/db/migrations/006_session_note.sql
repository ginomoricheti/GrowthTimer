-- An optional line about what a session got done. The length limit is enforced
-- by the service (services/validation.rs), like the other free-text columns.
ALTER TABLE pomodoros ADD COLUMN note TEXT;
