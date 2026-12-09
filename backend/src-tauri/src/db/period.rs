/// Keeps the sessions (`pomodoros p`) whose day is inside the period: `?1` is the
/// first day and `?2` the last one, both included, either may be NULL (open).
/// `created_at` is local text (`YYYY-MM-DD HH:MM:SS`), so its first ten
/// characters are the day and compare as plain strings.
pub const SESSION_IN_PERIOD: &str = "(?1 IS NULL OR substr(p.created_at, 1, 10) >= ?1) \
     AND (?2 IS NULL OR substr(p.created_at, 1, 10) <= ?2)";
