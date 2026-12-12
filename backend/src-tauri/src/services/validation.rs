use crate::error::AppError;

const MAX_NAME_LEN: usize = 255;
/// A single session can't be longer than a day.
pub const MAX_SESSION_MINUTES: i32 = 24 * 60;

/// Trimmed, non-empty text that fits the `VARCHAR(255)` columns.
pub fn name(field: &str, value: &str) -> Result<String, AppError> {
    let trimmed = value.trim();

    if trimmed.is_empty() {
        return Err(AppError::Validation(format!("{field} cannot be empty.")));
    }
    if trimmed.chars().count() > MAX_NAME_LEN {
        return Err(AppError::Validation(format!(
            "{field} cannot be longer than {MAX_NAME_LEN} characters."
        )));
    }

    Ok(trimmed.to_string())
}

/// A session note can't be longer than this: it is one line about what got done.
pub const MAX_NOTE_LEN: usize = 280;

/// An optional note: trimmed, and a blank one is no note at all.
pub fn note(value: Option<&str>) -> Result<Option<String>, AppError> {
    let Some(text) = value.map(str::trim).filter(|text| !text.is_empty()) else {
        return Ok(None);
    };
    if text.chars().count() > MAX_NOTE_LEN {
        return Err(AppError::Validation(format!(
            "A note cannot be longer than {MAX_NOTE_LEN} characters."
        )));
    }
    Ok(Some(text.to_string()))
}

/// An optional estimate for a session, in minutes: positive and no longer than a session can be.
pub fn estimate(value: Option<i32>) -> Result<Option<i32>, AppError> {
    let Some(minutes) = value else {
        return Ok(None);
    };
    let minutes = positive("Estimate", minutes)?;
    if minutes > MAX_SESSION_MINUTES {
        return Err(AppError::Validation(format!(
            "An estimate cannot be longer than {MAX_SESSION_MINUTES} minutes."
        )));
    }
    Ok(Some(minutes))
}

/// A local timestamp as the database writes it, `YYYY-MM-DD HH:MM:SS`.
pub fn local_datetime(value: &str) -> Result<String, AppError> {
    let invalid = || {
        AppError::Validation(
            "Time must look like YYYY-MM-DD HH:MM:SS (for example 2026-01-31 09:30:00).".into(),
        )
    };
    if !value.is_ascii() || value.len() != 19 || value.as_bytes()[10] != b' ' {
        return Err(invalid());
    }
    date(&value[..10]).map_err(|_| invalid())?;

    let time = &value[11..];
    let digits = |range: std::ops::Range<usize>| time[range].parse::<u32>().ok();
    let shaped = time.as_bytes()[2] == b':'
        && time.as_bytes()[5] == b':'
        && time
            .bytes()
            .enumerate()
            .all(|(i, b)| i == 2 || i == 5 || b.is_ascii_digit());
    let in_range = shaped
        && matches!(digits(0..2), Some(0..=23))
        && matches!(digits(3..5), Some(0..=59))
        && matches!(digits(6..8), Some(0..=59));
    if !in_range {
        return Err(invalid());
    }
    Ok(value.to_string())
}

/// A local timestamp that exists (`2026-02-31 10:00:00` does not), by asking SQLite.
pub fn real_local_datetime(conn: &rusqlite::Connection, value: &str) -> Result<String, AppError> {
    let value = local_datetime(value)?;
    let canonical: Option<String> =
        conn.query_row("SELECT datetime(?1)", [&value], |row| row.get(0))?;
    if canonical.as_deref() != Some(value.as_str()) {
        return Err(AppError::Validation(format!("{value} is not a real time.")));
    }
    Ok(value)
}

/// A parked thought is a quick line, like a session note.
pub const MAX_THOUGHT_LEN: usize = 280;

/// A quick line of the user's: trimmed, and it cannot be blank or too long.
fn quick_line(what: &str, value: &str) -> Result<String, AppError> {
    let text = value.trim();
    if text.is_empty() {
        return Err(AppError::Validation(format!("{what} cannot be empty.")));
    }
    if text.chars().count() > MAX_THOUGHT_LEN {
        return Err(AppError::Validation(format!(
            "{what} cannot be longer than {MAX_THOUGHT_LEN} characters."
        )));
    }
    Ok(text.to_string())
}

/// A thought to park.
pub fn thought(value: &str) -> Result<String, AppError> {
    quick_line("A thought", value)
}

/// An intention for the day: the same kind of line as a thought.
pub fn intention(value: &str) -> Result<String, AppError> {
    quick_line("An intention", value)
}

/// An id or amount that must be greater than zero.
pub fn positive(field: &str, value: i32) -> Result<i32, AppError> {
    if value <= 0 {
        return Err(AppError::Validation(format!(
            "{field} must be greater than zero."
        )));
    }
    Ok(value)
}

/// `#RRGGBB`, the format the colour columns (`VARCHAR(7)`) and the UI use.
pub fn hex_color(value: &str) -> Result<String, AppError> {
    let valid = value.len() == 7
        && value.starts_with('#')
        && value[1..].chars().all(|c| c.is_ascii_hexdigit());

    if !valid {
        return Err(AppError::Validation(
            "Color must look like #RRGGBB (for example #10B981).".into(),
        ));
    }
    Ok(value.to_string())
}

/// A calendar date as `YYYY-MM-DD`, the format the timestamp columns sort by.
pub fn date(value: &str) -> Result<String, AppError> {
    let bytes = value.as_bytes();
    let shaped = bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit());
    let in_range = shaped
        && matches!(value[5..7].parse::<u32>(), Ok(1..=12))
        && matches!(value[8..10].parse::<u32>(), Ok(1..=31));

    if !in_range {
        return Err(AppError::Validation(
            "Date must look like YYYY-MM-DD (for example 2026-01-31).".into(),
        ));
    }
    Ok(value.to_string())
}

/// A calendar date that exists (`2026-02-31` does not), by asking SQLite, which
/// also is the one that later does date arithmetic on it.
pub fn real_date(conn: &rusqlite::Connection, value: &str) -> Result<String, AppError> {
    let value = date(value)?;
    let canonical: Option<String> =
        conn.query_row("SELECT date(?1)", [&value], |row| row.get(0))?;
    if canonical.as_deref() != Some(value.as_str()) {
        return Err(AppError::Validation(format!("{value} is not a real date.")));
    }
    Ok(value)
}

/// A period as its first and last day, both included. Either end can be left
/// open (`None`); a closed one must be a real date, and the start cannot come
/// after the end.
pub fn period(
    from: Option<&str>,
    to: Option<&str>,
) -> Result<(Option<String>, Option<String>), AppError> {
    let from = from.map(date).transpose()?;
    let to = to.map(date).transpose()?;
    if let (Some(start), Some(end)) = (&from, &to) {
        // `YYYY-MM-DD` sorts like the calendar.
        if start > end {
            return Err(AppError::Validation(
                "The period cannot start after it ends.".into(),
            ));
        }
    }
    Ok((from, to))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_period_may_be_open_but_not_backwards() {
        assert_eq!(period(None, None).unwrap(), (None, None));
        assert_eq!(
            period(Some("2026-01-01"), None).unwrap(),
            (Some("2026-01-01".into()), None)
        );
        assert!(period(Some("2026-01-01"), Some("2026-01-01")).is_ok());
        assert!(period(Some("2026-02-01"), Some("2026-01-31")).is_err());
        assert!(period(Some("soon"), None).is_err());
        assert!(period(None, Some("2026-13-01")).is_err());
    }

    #[test]
    fn dates_must_be_yyyy_mm_dd() {
        assert_eq!(date("2026-01-31").unwrap(), "2026-01-31");
        for bad in [
            "",
            "2026-1-3",
            "2026/01/31",
            "2026-13-01",
            "2026-00-10",
            "2026-01-32",
            "20260131",
            "abcd-ef-gh",
            "2026-01-31 10:00",
        ] {
            assert!(date(bad).is_err(), "{bad} should be rejected");
        }
    }

    #[test]
    fn names_are_trimmed_and_must_not_be_empty() {
        assert_eq!(name("Name", "  Java  ").unwrap(), "Java");
        assert!(name("Name", "").is_err());
        assert!(name("Name", "   \t").is_err());
    }

    #[test]
    fn names_have_a_maximum_length() {
        assert!(name("Name", &"a".repeat(255)).is_ok());
        assert!(name("Name", &"a".repeat(256)).is_err());
    }

    #[test]
    fn a_note_is_optional_trimmed_and_short() {
        assert_eq!(note(None).unwrap(), None);
        assert_eq!(note(Some("")).unwrap(), None);
        assert_eq!(note(Some("  \n\t ")).unwrap(), None);
        assert_eq!(
            note(Some("  Fixed the bug  ")).unwrap().as_deref(),
            Some("Fixed the bug")
        );
        assert!(note(Some(&"a".repeat(MAX_NOTE_LEN))).is_ok());
        assert!(note(Some(&"a".repeat(MAX_NOTE_LEN + 1))).is_err());
        // Characters, not bytes: accents and emoji must not count double.
        assert!(note(Some(&"é".repeat(MAX_NOTE_LEN))).is_ok());
    }

    #[test]
    fn amounts_must_be_positive() {
        assert_eq!(positive("Minutes", 1).unwrap(), 1);
        assert!(positive("Minutes", 0).is_err());
        assert!(positive("Minutes", -5).is_err());
    }

    #[test]
    fn colors_must_be_hex_rrggbb() {
        assert!(hex_color("#10B981").is_ok());
        assert!(hex_color("#10b981").is_ok());
        for invalid in [
            "10B981", "#10B98", "#10B9811", "#GGGGGG", "red", "", "#1é2345",
        ] {
            assert!(hex_color(invalid).is_err(), "{invalid} should be rejected");
        }
    }
}
