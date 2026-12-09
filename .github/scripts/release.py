#!/usr/bin/env python3
"""Decide the next release from the commit history and prepare it.

Used by .github/workflows/release.yml on every push to `main`:

1. Read the commits since the last `v*` tag (Conventional Commits).
2. Pick the bump: `feat` -> minor, `fix`/`perf` -> patch, a breaking change
   -> major (minor while the version is 0.x). Nothing releasable -> no release.
3. Write the version into Cargo.toml and Cargo.lock (the source of truth),
   show it in the README and move the notes into CHANGELOG.md.

It only edits files and reports through $GITHUB_OUTPUT: committing, tagging
and building are the workflow's job. Standard library only.
"""

from __future__ import annotations

import argparse
import datetime
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CARGO_TOML = ROOT / "backend/src-tauri/Cargo.toml"
CARGO_LOCK = ROOT / "backend/src-tauri/Cargo.lock"
CHANGELOG = ROOT / "CHANGELOG.md"
README = ROOT / "README.md"
PACKAGE = "growth-timer"

Version = tuple[int, int, int]

# type -> (bump it causes, CHANGELOG heading). Other types never release.
RELEASABLE = {
    "feat": ("minor", "Added"),
    "fix": ("patch", "Fixed"),
    "perf": ("patch", "Changed"),
}
# Order of the headings in the notes.
HEADINGS = ["Added", "Changed", "Fixed"]

CONVENTIONAL = re.compile(r"^(?P<type>[a-z]+)(?:\((?P<scope>[^)]+)\))?(?P<bang>!)?: (?P<desc>.+)$")
# The history before Conventional Commits used "TYPE - Summary".
LEGACY = re.compile(r"^(?P<type>FEATURE|FEAT|FIX|DOCS|TEST|REFACTOR|CHORE|PERF|STYLE) - (?P<desc>.+)$")


@dataclass(frozen=True)
class Commit:
    type: str
    scope: str | None
    description: str
    breaking: bool


def parse_commit(subject: str, body: str = "") -> Commit | None:
    """None for a subject that does not follow either convention."""
    subject = subject.strip()
    match = CONVENTIONAL.match(subject)
    if match:
        bang = match["bang"] is not None
        kind, scope, desc = match["type"], match["scope"], match["desc"]
    else:
        match = LEGACY.match(subject)
        if not match:
            return None
        kind = "feat" if match["type"] == "FEATURE" else match["type"].lower()
        bang, scope, desc = False, None, match["desc"]
    breaking = bang or bool(re.search(r"^BREAKING[ -]CHANGE:", body, re.MULTILINE))
    return Commit(kind, scope, desc, breaking)


def parse_version(text: str) -> Version:
    match = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", text.strip())
    if not match:
        raise ValueError(f"not a version: {text!r}")
    return int(match[1]), int(match[2]), int(match[3])


def format_version(version: Version) -> str:
    return ".".join(map(str, version))


def release_level(commits: list[Commit]) -> str | None:
    """'major', 'minor', 'patch', or None when nothing is worth a release."""
    if any(c.breaking for c in commits):
        return "major"
    levels = {RELEASABLE[c.type][0] for c in commits if c.type in RELEASABLE}
    if "minor" in levels:
        return "minor"
    return "patch" if "patch" in levels else None


def bump(version: Version, level: str) -> Version:
    major, minor, patch = version
    if major == 0 and level == "major":
        level = "minor"  # 0.x: breaking changes are expected, 1.0 is a choice
    if level == "major":
        return major + 1, 0, 0
    if level == "minor":
        return major, minor + 1, 0
    return major, minor, patch + 1


def next_version(last_tag: Version | None, in_cargo: Version, level: str | None) -> Version | None:
    """The version to release, or None.

    The bump is applied to the last release. A higher version already written
    in Cargo.toml wins, so a person can still pick one by hand (e.g. 1.0.0).
    """
    if last_tag is None:
        return in_cargo
    computed = bump(last_tag, level) if level else None
    candidates = [v for v in (computed, in_cargo if in_cargo > last_tag else None) if v]
    return max(candidates) if candidates else None


def generated_notes(commits: list[Commit]) -> str:
    sections: dict[str, list[str]] = {}
    for commit in commits:
        if commit.type not in RELEASABLE:
            continue
        line = f"- **{commit.scope}:** {commit.description}" if commit.scope else f"- {commit.description}"
        sections.setdefault(RELEASABLE[commit.type][1], []).append(line)
    breaking = [c.description for c in commits if c.breaking]
    parts = [f"### {heading}\n" + "\n".join(sections[heading]) for heading in HEADINGS if heading in sections]
    if breaking:
        parts.insert(0, "### Breaking changes\n" + "\n".join(f"- {text}" for text in breaking))
    return "\n\n".join(parts)


UNRELEASED = re.compile(r"^## \[Unreleased\][ \t]*\n(?P<body>.*?)(?=^## \[|\Z)", re.MULTILINE | re.DOTALL)


def release_changelog(text: str, version: str, date: str, commits: list[Commit]) -> tuple[str, str]:
    """(new CHANGELOG text, the notes of this release).

    Notes written by hand under **Unreleased** win: they are moved under the
    new version. With none, they are generated from the commits.
    """
    match = UNRELEASED.search(text)
    if not match:
        raise ValueError("CHANGELOG.md has no '## [Unreleased]' section")
    notes = match["body"].strip() or generated_notes(commits)
    if not notes:
        notes = "Maintenance release."
    section = f"## [Unreleased]\n\n## [{version}] - {date}\n\n{notes}\n\n"
    return text[: match.start()] + section + text[match.end() :], notes


def set_cargo_version(cargo_toml: str, cargo_lock: str, version: str) -> tuple[str, str]:
    toml, count = re.subn(r'^version = "[^"]+"', f'version = "{version}"', cargo_toml, count=1, flags=re.MULTILINE)
    if count != 1:
        raise ValueError("no version in Cargo.toml")
    lock, count = re.subn(
        rf'(name = "{re.escape(PACKAGE)}"\nversion = ")[^"]+', rf"\g<1>{version}", cargo_lock, count=1
    )
    if count != 1:
        raise ValueError(f"{PACKAGE} not found in Cargo.lock")
    return toml, lock


VERSION_MARKER = re.compile(r"(<!-- version -->).*?(<!-- /version -->)")


def set_readme_version(text: str, version: str) -> str:
    """Rewrites the version between the `<!-- version -->` markers of the README."""
    new, count = VERSION_MARKER.subn(rf"\g<1>{version}\g<2>", text)
    if count == 0:
        raise ValueError("README.md has no <!-- version --> marker")
    return new


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True, text=True).stdout.strip()


def last_tag() -> str | None:
    try:
        return git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*.[0-9]*.[0-9]*")
    except subprocess.CalledProcessError:
        return None


def commits_since(tag: str | None) -> list[Commit]:
    raw = git("log", "--no-merges", "--format=%s%x1f%b%x1e", f"{tag}..HEAD" if tag else "HEAD")
    commits = []
    for entry in raw.split("\x1e"):
        if not entry.strip():
            continue
        subject, _, body = entry.partition("\x1f")
        commit = parse_commit(subject, body)
        if commit and not (commit.type == "chore" and (commit.scope or "") == "release"):
            commits.append(commit)
    return commits


def output(**values: str) -> None:
    lines = "".join(f"{key}={value}\n" for key, value in values.items())
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(lines)
    print(lines, end="")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="print the decision, change nothing")
    parser.add_argument("--notes-file", default="release-notes.md", help="where to write this release's notes")
    args = parser.parse_args()

    tag = last_tag()
    commits = commits_since(tag)
    cargo_toml = CARGO_TOML.read_text(encoding="utf-8")
    in_cargo = parse_version(re.search(r'^version = "([^"]+)"', cargo_toml, re.MULTILINE)[1])
    version = next_version(parse_version(tag) if tag else None, in_cargo, release_level(commits))

    if version is None or (tag and format_version(version) == tag.removeprefix("v")):
        output(released="false")
        return 0

    new = format_version(version)
    if git("tag", "--list", f"v{new}"):
        # E.g. the tag sits on a release branch that was squash-merged, so it
        # is not reachable from main: it still means "already released".
        output(released="false")
        return 0
    changelog, notes = release_changelog(
        CHANGELOG.read_text(encoding="utf-8"), new, datetime.date.today().isoformat(), commits
    )
    if args.dry_run:
        output(released="true", version=new, tag=f"v{new}")
        print(f"\n--- notes ---\n{notes}")
        return 0

    toml, lock = set_cargo_version(cargo_toml, CARGO_LOCK.read_text(encoding="utf-8"), new)
    CARGO_TOML.write_text(toml, encoding="utf-8")
    CARGO_LOCK.write_text(lock, encoding="utf-8")
    CHANGELOG.write_text(changelog, encoding="utf-8")
    README.write_text(set_readme_version(README.read_text(encoding="utf-8"), new), encoding="utf-8")
    Path(args.notes_file).write_text(notes + "\n", encoding="utf-8")
    output(released="true", version=new, tag=f"v{new}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
