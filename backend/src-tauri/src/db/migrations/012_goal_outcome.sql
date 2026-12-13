-- How a goal ended, said by the person and not derived from time: a goal can be
-- achieved before its estimate is used up (27 h of 30 h) or missed after it.
-- `target_minutes` stays the estimate; the time actually spent is still derived
-- from the sessions (goal_totals), so only the verdict and when it was given live here.
-- Both NULL: the goal is open.
ALTER TABLE goals ADD COLUMN outcome TEXT CHECK (outcome IN ('achieved', 'missed'));
ALTER TABLE goals ADD COLUMN closed_at TEXT;
