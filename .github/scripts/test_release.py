import unittest

import release as r


def c(subject, body=""):
    return r.parse_commit(subject, body)


class ParseCommit(unittest.TestCase):
    def test_conventional(self):
        self.assertEqual(c("feat(dashboard): add a filter"), r.Commit("feat", "dashboard", "add a filter", False))

    def test_without_scope(self):
        self.assertEqual(c("fix: stop the drift"), r.Commit("fix", None, "stop the drift", False))

    def test_bang_and_footer_are_breaking(self):
        self.assertTrue(c("feat!: new format").breaking)
        self.assertTrue(c("feat: new format", "BREAKING CHANGE: old backups no longer load").breaking)

    def test_legacy_format(self):
        self.assertEqual(c("FIX - Accumulated time reset"), r.Commit("fix", None, "Accumulated time reset", False))

    def test_legacy_feature_is_a_feat(self):
        self.assertEqual(c("FEATURE - Keep the PC awake").type, "feat")
        self.assertEqual(c("STYLE - cargo fmt").type, "style")

    def test_other_subjects_are_not_commits(self):
        self.assertIsNone(c("Update README"))


class Level(unittest.TestCase):
    def test_picks_the_biggest(self):
        self.assertEqual(r.release_level([c("fix: a"), c("feat: b")]), "minor")
        self.assertEqual(r.release_level([c("fix: a"), c("perf: b")]), "patch")
        self.assertEqual(r.release_level([c("fix: a"), c("feat!: b")]), "major")

    def test_docs_and_chores_do_not_release(self):
        self.assertIsNone(r.release_level([c("docs: a"), c("chore: b"), c("ci: c"), c("refactor: d")]))
        self.assertIsNone(r.release_level([]))


class NextVersion(unittest.TestCase):
    def test_bumps_the_last_release(self):
        self.assertEqual(r.next_version((0, 3, 2), (0, 3, 2), "minor"), (0, 4, 0))
        self.assertEqual(r.next_version((1, 2, 3), (1, 2, 3), "patch"), (1, 2, 4))
        self.assertEqual(r.next_version((1, 2, 3), (1, 2, 3), "major"), (2, 0, 0))

    def test_breaking_in_0x_is_a_minor(self):
        self.assertEqual(r.next_version((0, 3, 2), (0, 3, 2), "major"), (0, 4, 0))

    def test_a_higher_version_chosen_by_hand_wins(self):
        self.assertEqual(r.next_version((0, 9, 0), (1, 0, 0), "minor"), (1, 0, 0))

    def test_nothing_to_release(self):
        self.assertIsNone(r.next_version((0, 3, 2), (0, 3, 2), None))

    def test_a_hand_set_version_releases_even_without_commits(self):
        self.assertEqual(r.next_version((0, 3, 2), (0, 4, 0), None), (0, 4, 0))

    def test_first_release_is_what_cargo_says(self):
        self.assertEqual(r.next_version(None, (0, 1, 0), "minor"), (0, 1, 0))


class Changelog(unittest.TestCase):
    TEXT = "# Changelog\n\n## [Unreleased]\n\n{}\n## [0.3.2] - 2025-08-19\nOld.\n"

    def test_generates_notes_from_commits(self):
        text, notes = r.release_changelog(
            self.TEXT.format(""), "0.4.0", "2026-12-09", [c("feat(ui): a"), c("fix: b"), c("docs: skipped")]
        )
        self.assertEqual(notes, "### Added\n- **ui:** a\n\n### Fixed\n- b")
        self.assertIn("## [Unreleased]\n\n## [0.4.0] - 2026-12-09\n\n### Added", text)
        self.assertTrue(text.endswith("## [0.3.2] - 2025-08-19\nOld.\n"))

    def test_hand_written_notes_win_and_move_under_the_version(self):
        text, notes = r.release_changelog(self.TEXT.format("### Added\n- by hand\n"), "0.4.0", "2026-12-09", [c("feat: x")])
        self.assertEqual(notes, "### Added\n- by hand")
        self.assertNotIn("- x", text)
        self.assertEqual(text.count("by hand"), 1)

    def test_breaking_changes_come_first(self):
        self.assertTrue(r.generated_notes([c("feat: a"), c("fix!: b")]).startswith("### Breaking changes\n- b"))

    def test_needs_an_unreleased_section(self):
        with self.assertRaises(ValueError):
            r.release_changelog("# Changelog\n", "1.0.0", "2026-01-01", [])


class Cargo(unittest.TestCase):
    def test_sets_both_files_and_only_ours(self):
        toml = '[package]\nname = "growth-timer"\nversion = "0.4.0"\n[dependencies]\nx = { version = "1" }\n'
        lock = 'name = "other"\nversion = "9.9.9"\n\n[[package]]\nname = "growth-timer"\nversion = "0.4.0"\n'
        new_toml, new_lock = r.set_cargo_version(toml, lock, "0.5.0")
        self.assertIn('version = "0.5.0"', new_toml)
        self.assertIn('x = { version = "1" }', new_toml)
        self.assertIn('name = "growth-timer"\nversion = "0.5.0"', new_lock)
        self.assertIn('version = "9.9.9"', new_lock)


class Readme(unittest.TestCase):
    def test_rewrites_only_the_marked_version(self):
        text = "Version <!-- version -->0.3.2<!-- /version --> (not 0.3.2 here)"
        self.assertEqual(r.set_readme_version(text, "0.4.0"), "Version <!-- version -->0.4.0<!-- /version --> (not 0.3.2 here)")

    def test_needs_the_marker(self):
        with self.assertRaises(ValueError):
            r.set_readme_version("no marker", "1.0.0")


if __name__ == "__main__":
    unittest.main()
