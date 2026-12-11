//! How fast a goal has to be worked on to meet its deadline. Pure arithmetic over
//! numbers the queries already derived from the sessions, so it is easy to test.

use serde::Serialize;

/// How many days the "recent effort" window covers (today included).
pub const RECENT_DAYS: i32 = 7;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PaceStatus {
    /// The recent effort covers what the deadline needs.
    OnTrack,
    /// The last week fell short of the pace the deadline needs.
    Behind,
    /// The target is reached.
    Completed,
    /// The deadline passed and the target was not reached.
    Overdue,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalPace {
    pub status: PaceStatus,
    /// Days left to work on it, today included; 0 once the deadline has passed.
    pub days_left: i32,
    pub remaining_minutes: i32,
    /// What each remaining day needs to reach the target on time (rounded up).
    pub required_minutes_per_day: i32,
    /// Minutes put into the goal in the last 7 days, today included.
    pub last_7_days_minutes: i32,
    /// How much short of the pace the last week fell: what the coming week needs
    /// (all that is left, if the deadline is sooner) minus what was done.
    pub behind_minutes: i32,
}

/// `days_until_due` is 0 when the goal is due today and negative once it is past.
pub fn goal_pace(
    target_minutes: i32,
    completed_minutes: i32,
    last_7_days_minutes: i32,
    days_until_due: i32,
) -> GoalPace {
    let remaining_minutes = (target_minutes - completed_minutes).max(0);
    let pace = |status, days_left, required_minutes_per_day, behind_minutes| GoalPace {
        status,
        days_left,
        remaining_minutes,
        required_minutes_per_day,
        last_7_days_minutes,
        behind_minutes,
    };

    if remaining_minutes == 0 {
        return pace(PaceStatus::Completed, (days_until_due + 1).max(0), 0, 0);
    }
    if days_until_due < 0 {
        return pace(PaceStatus::Overdue, 0, 0, 0);
    }

    let days_left = days_until_due + 1;
    let required = (remaining_minutes + days_left - 1) / days_left;
    let needed_this_week = remaining_minutes.min(required * RECENT_DAYS);
    let behind = (needed_this_week - last_7_days_minutes).max(0);
    let status = if behind > 0 {
        PaceStatus::Behind
    } else {
        PaceStatus::OnTrack
    };

    pace(status, days_left, required, behind)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_what_is_left_over_the_days_left_rounding_up() {
        // 600 min left, due in 9 days (10 counting today): 60 a day.
        let pace = goal_pace(1000, 400, 500, 9);
        assert_eq!(pace.days_left, 10);
        assert_eq!(pace.remaining_minutes, 600);
        assert_eq!(pace.required_minutes_per_day, 60);

        // 100 min over 3 days: 33.3 rounds up, so the pace is never underestimated.
        assert_eq!(goal_pace(100, 0, 0, 2).required_minutes_per_day, 34);
    }

    #[test]
    fn a_week_that_covers_the_pace_is_on_track() {
        // 60 a day needs 420 this week; 420 were done.
        let pace = goal_pace(1000, 400, 420, 9);
        assert_eq!(pace.status, PaceStatus::OnTrack);
        assert_eq!(pace.behind_minutes, 0);

        assert_eq!(goal_pace(1000, 400, 900, 9).status, PaceStatus::OnTrack);
    }

    #[test]
    fn a_week_that_fell_short_says_by_how_much() {
        // Needs 420 this week; 330 were done: 90 behind (1h 30m).
        let pace = goal_pace(1000, 400, 330, 9);
        assert_eq!(pace.status, PaceStatus::Behind);
        assert_eq!(pace.behind_minutes, 90);
        assert_eq!(pace.last_7_days_minutes, 330);
    }

    #[test]
    fn with_less_than_a_week_left_only_what_is_left_counts() {
        // 150 min left, due in 2 days (3 counting today): 50 a day, but the
        // week cannot need more than the 150 that remain.
        let pace = goal_pace(150, 0, 0, 2);
        assert_eq!(pace.required_minutes_per_day, 50);
        assert_eq!(pace.behind_minutes, 150);
        assert_eq!(goal_pace(150, 0, 150, 2).status, PaceStatus::OnTrack);
    }

    #[test]
    fn due_today_needs_everything_that_is_left_today() {
        let pace = goal_pace(300, 100, 0, 0);

        assert_eq!(pace.days_left, 1);
        assert_eq!(pace.required_minutes_per_day, 200);
        assert_eq!(pace.status, PaceStatus::Behind);
    }

    #[test]
    fn a_reached_target_is_completed_whatever_the_date() {
        for days in [10, 0, -5] {
            let pace = goal_pace(300, 300, 0, days);
            assert_eq!(pace.status, PaceStatus::Completed, "{days}");
            assert_eq!(
                (pace.remaining_minutes, pace.required_minutes_per_day),
                (0, 0)
            );
        }
        // More than the target is still completed, not negative.
        assert_eq!(goal_pace(300, 450, 0, 3).remaining_minutes, 0);
    }

    #[test]
    fn a_passed_deadline_with_work_left_is_overdue() {
        let pace = goal_pace(300, 100, 50, -1);

        assert_eq!(pace.status, PaceStatus::Overdue);
        assert_eq!(pace.remaining_minutes, 200);
        assert_eq!(pace.days_left, 0);
        assert_eq!(pace.required_minutes_per_day, 0);
    }
}
