//! A focus report as a Markdown document the user can take elsewhere. Names, notes and
//! thoughts are typed by the user, so everything of theirs is escaped: it must read as
//! text, never as formatting, links or HTML.

use crate::models::focus::{FocusItem, FocusReport, FocusSession};

/// Characters that Markdown (or the HTML it may contain) gives a meaning to.
const SPECIAL: &[char] = &[
    '\\', '`', '*', '_', '[', ']', '<', '>', '#', '|', '~', '!', '&',
];

/// The text as one plain line: runs of whitespace (line breaks included) become one space and
/// every special character is escaped.
pub fn escape(text: &str) -> String {
    let one_line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut escaped = String::with_capacity(one_line.len());
    for c in one_line.chars() {
        match c {
            c if SPECIAL.contains(&c) => {
                escaped.push('\\');
                escaped.push(c);
            }
            c => escaped.push(c),
        }
    }
    escaped
}

/// 45 -> "45m", 120 -> "2h", 150 -> "2h 30m".
fn duration(minutes: i64) -> String {
    match (minutes / 60, minutes % 60) {
        (0, minutes) => format!("{minutes}m"),
        (hours, 0) => format!("{hours}h"),
        (hours, minutes) => format!("{hours}h {minutes}m"),
    }
}

/// "+25%", "-10%", "no change", or `None` when there is nothing to compare with.
fn change(now: i64, before: i64) -> Option<String> {
    if before == 0 {
        return None;
    }
    let percent = ((now - before) as f64 / before as f64 * 100.0).round() as i64;
    Some(match percent {
        0 => "no change".to_string(),
        p if p > 0 => format!("+{p}%"),
        p => format!("{p}%"),
    })
}

fn items(out: &mut String, title: &str, items: &[FocusItem]) {
    if items.is_empty() {
        return;
    }
    out.push_str(&format!("## {title}\n\n"));
    for item in items {
        let previous = if item.previous_minutes > 0 {
            format!(" (previous: {})", duration(item.previous_minutes))
        } else {
            String::new()
        };
        out.push_str(&format!(
            "- {}: {}{previous}\n",
            escape(&item.name),
            duration(item.minutes)
        ));
    }
    out.push('\n');
}

fn session_line(session: &FocusSession) -> String {
    let estimate = session
        .estimated_minutes
        .map(|minutes| format!(" (estimated {})", duration(i64::from(minutes))))
        .unwrap_or_default();
    let note = session
        .note
        .as_deref()
        .map(|note| format!(" — {}", escape(note)))
        .unwrap_or_default();
    format!(
        "- {} · {} · {} · {}{estimate}{note}\n",
        session.time,
        escape(&session.project),
        escape(&session.task),
        duration(i64::from(session.minutes)),
    )
}

pub fn render(report: &FocusReport) -> String {
    let mut out = format!("# Focus report: {} to {}\n\n", report.from, report.to);

    if report.session_count == 0 {
        out.push_str("No sessions in this period.\n");
        return out;
    }

    let previous = match change(report.total_minutes, report.previous_total_minutes) {
        Some(change) => format!("{} ({change})", duration(report.previous_total_minutes)),
        None => "nothing".to_string(),
    };
    out.push_str(&format!(
        "**Total:** {} in {} {}. Previous period ({} to {}): {previous}.\n\n",
        duration(report.total_minutes),
        report.session_count,
        if report.session_count == 1 {
            "session"
        } else {
            "sessions"
        },
        report.previous_from,
        report.previous_to,
    ));

    items(&mut out, "By project", &report.by_project);
    items(&mut out, "By category", &report.by_category);
    items(&mut out, "By task", &report.by_task);

    out.push_str("## Sessions\n\n");
    for day in &report.days {
        out.push_str(&format!("### {} · {}\n\n", day.date, duration(day.minutes)));
        for session in &day.sessions {
            out.push_str(&session_line(session));
            for thought in &session.thoughts {
                out.push_str(&format!("  - Parked thought: {}\n", escape(thought)));
            }
        }
        out.push('\n');
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::focus::FocusDay;

    fn session(project: &str, note: Option<&str>) -> FocusSession {
        FocusSession {
            time: "09:30".into(),
            project: project.into(),
            task: "Study".into(),
            minutes: 90,
            estimated_minutes: None,
            note: note.map(str::to_string),
            thoughts: Vec::new(),
        }
    }

    fn report(sessions: Vec<FocusSession>) -> FocusReport {
        let total: i64 = sessions.iter().map(|s| i64::from(s.minutes)).sum();
        FocusReport {
            from: "2026-12-08".into(),
            to: "2026-12-14".into(),
            previous_from: "2026-12-01".into(),
            previous_to: "2026-12-07".into(),
            total_minutes: total,
            previous_total_minutes: 60,
            session_count: sessions.len() as i64,
            by_project: vec![FocusItem {
                id: 1,
                name: "Java".into(),
                minutes: total,
                previous_minutes: 60,
            }],
            by_category: Vec::new(),
            by_task: Vec::new(),
            days: vec![FocusDay {
                date: "2026-12-08".into(),
                minutes: total,
                sessions,
            }],
        }
    }

    #[test]
    fn an_empty_period_says_so_and_has_no_sections() {
        let mut empty = report(Vec::new());
        empty.days.clear();
        empty.by_project.clear();

        assert_eq!(
            render(&empty),
            "# Focus report: 2026-12-08 to 2026-12-14\n\nNo sessions in this period.\n"
        );
    }

    #[test]
    fn it_has_the_summary_the_comparison_and_the_sessions_by_day() {
        let markdown = render(&report(vec![session("Java", Some("Chapter 3"))]));

        assert!(markdown.starts_with("# Focus report: 2026-12-08 to 2026-12-14\n"));
        assert!(markdown.contains("**Total:** 1h 30m in 1 session. Previous period (2026-12-01 to 2026-12-07): 1h (+50%)."));
        assert!(markdown.contains("## By project\n\n- Java: 1h 30m (previous: 1h)\n"));
        assert!(markdown.contains("### 2026-12-08 · 1h 30m\n"));
        assert!(markdown.contains("- 09:30 · Java · Study · 1h 30m — Chapter 3\n"));
    }

    #[test]
    fn nothing_before_is_not_a_percentage() {
        let mut first = report(vec![session("Java", None)]);
        first.previous_total_minutes = 0;

        assert!(render(&first).contains("Previous period (2026-12-01 to 2026-12-07): nothing."));
    }

    #[test]
    fn the_estimate_and_the_parked_thoughts_are_listed_with_their_session() {
        let mut with_extras = session("Java", None);
        with_extras.estimated_minutes = Some(60);
        with_extras.thoughts = vec!["reply to Ana".into(), "look up X".into()];

        let markdown = render(&report(vec![with_extras]));

        assert!(markdown.contains("- 09:30 · Java · Study · 1h 30m (estimated 1h)\n  - Parked thought: reply to Ana\n  - Parked thought: look up X\n"));
    }

    #[test]
    fn names_notes_and_thoughts_cannot_become_formatting_links_or_html() {
        let mut nasty = session(
            "**Bold** [click](http://evil)",
            Some("# Heading\n- list <script>alert(1)</script> | a_b ![img](x)"),
        );
        nasty.thoughts = vec!["`code` ~~x~~".into()];

        let markdown = render(&report(vec![nasty]));

        assert!(markdown.contains(r"\*\*Bold\*\* \[click\](http://evil)"));
        assert!(markdown
            .contains(r"\# Heading - list \<script\>alert(1)\</script\> \| a\_b \!\[img\](x)"));
        assert!(markdown.contains(r"\`code\` \~\~x\~\~"));
        assert!(!markdown.contains("<script>"));
        assert!(!markdown.contains("**Bold**"));
    }

    #[test]
    fn a_note_cannot_break_out_of_its_line() {
        let markdown = render(&report(vec![session(
            "Java",
            Some("line one\r\n\r\n## Injected\n- item"),
        )]));

        assert!(markdown.contains(r"— line one \#\# Injected - item"));
        assert!(!markdown.contains("\n## Injected"));
    }

    #[test]
    fn escape_leaves_plain_text_and_accents_alone() {
        assert_eq!(
            escape("  Café del día: 3 + 4 = 7.  "),
            "Café del día: 3 + 4 = 7."
        );
    }

    #[test]
    fn durations_read_like_the_rest_of_the_app() {
        assert_eq!(duration(0), "0m");
        assert_eq!(duration(45), "45m");
        assert_eq!(duration(120), "2h");
        assert_eq!(duration(150), "2h 30m");
    }

    #[test]
    fn change_is_a_rounded_percentage() {
        assert_eq!(change(150, 100).as_deref(), Some("+50%"));
        assert_eq!(change(90, 100).as_deref(), Some("-10%"));
        assert_eq!(change(100, 100).as_deref(), Some("no change"));
        assert_eq!(change(10, 0), None);
    }
}
