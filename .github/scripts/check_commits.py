#!/usr/bin/env python3
"""Fail when a commit subject in a range does not follow Conventional Commits.

The release version is computed from these subjects, so a commit that does not
parse would be silently ignored. Usage: check_commits.py <base>..<head>
"""

import subprocess
import sys

import release

TYPES = "feat, fix, perf, refactor, docs, test, build, ci, chore, style"


def main(rev_range: str) -> int:
    subjects = subprocess.run(
        ["git", "log", "--no-merges", "--format=%s", rev_range],
        check=True, capture_output=True, text=True, cwd=release.ROOT,
    ).stdout.splitlines()
    bad = [subject for subject in subjects if release.parse_commit(subject) is None]
    for subject in bad:
        print(f"::error::Not a Conventional Commit: {subject!r}")
    if bad:
        print(f"Use '<type>(<scope>): <summary>' with type one of: {TYPES}. See CONTRIBUTING.md.")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
