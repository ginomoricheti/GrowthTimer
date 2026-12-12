-- When a session started, as local time (YYYY-MM-DD HH:MM:SS) like every other
-- timestamp. Sessions are saved at their end, so `created_at` is the end time.
-- The app sends the real start of new sessions; for those without one, and for the
-- ones that were saved before this column existed, it is approximated as the end
-- minus the minutes worked, which ignores the breaks in between.
ALTER TABLE pomodoros ADD COLUMN started_at DATETIME;
UPDATE pomodoros SET started_at = datetime(created_at, '-' || minutes || ' minutes');
