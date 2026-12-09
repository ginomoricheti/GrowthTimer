-- A project can be archived: hidden from the pickers and the summary cards, but
-- its history (sessions, goals, charts) is kept.
ALTER TABLE projects ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
