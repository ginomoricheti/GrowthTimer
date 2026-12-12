-- How long the user expected a session to take, in minutes, set when the block is
-- started. Optional: most sessions have none. The limits are enforced by the
-- service (services/validation.rs); how far off the estimates are is derived from
-- the sessions (analytics/estimate_accuracy.rs), never stored.
ALTER TABLE pomodoros ADD COLUMN estimated_minutes INTEGER;
