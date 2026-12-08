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

#[cfg(test)]
mod tests {
    use super::*;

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
