-- An optional deadline for a goal, as a local calendar day (YYYY-MM-DD), the same
-- convention as every other date in the app. The pace needed to meet it is
-- derived from the sessions (analytics/goal_pace.rs), never stored.
ALTER TABLE goals ADD COLUMN due_date TEXT;
