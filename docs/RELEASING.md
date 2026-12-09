# Releasing

Releases are automatic. Nobody edits the version, the changelog or the tags by
hand: merging into `main` is the release.

## The flow

```
feature branch ──PR──▶ dev ──PR (merge commit)──▶ main ──▶ release workflow
                                                              │
        ┌─────────────────────────────────────────────────────┘
        ▼
  1. read the commits since the last v* tag
  2. pick the version (table below), or stop if nothing is releasable
  3. write it in Cargo.toml + Cargo.lock, the README and CHANGELOG.md
  4. commit "chore(release): vX.Y.Z", tag it, push to main
  5. build the installers (Windows; macOS Apple silicon + Intel; Linux AppImage + deb) and publish the release
```

Everything lives in [`release.yml`](../.github/workflows/release.yml) and
[`release.py`](../.github/scripts/release.py) (standard-library Python, with
tests that CI runs).

## What decides the version

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):
`<type>(<scope>): <summary>`.

| Commit | Bump | Example |
| --- | --- | --- |
| `feat` | minor | `feat(dashboard): add a period filter` |
| `fix`, `perf` | patch | `fix(timer): stop the drift when minimised` |
| `!` after the type, or a `BREAKING CHANGE:` footer | major (minor while 0.x) | `feat(data)!: new backup format` |
| `docs`, `test`, `build`, `ci`, `chore`, `style`, `refactor` | no release | `docs: explain the migrations` |

The biggest one in the range wins. A push with only non-releasable commits
does not release; those changes ride along with the next release.

The old `TYPE - Summary` style in the history is still understood.

## Release notes

- Notes written by hand under `## [Unreleased]` in `CHANGELOG.md` become the
  release notes (use this when the commits alone would not explain the change
  to a user).
- With none, they are generated from the `feat`, `fix` and `perf` commits.

The notes are written to `CHANGELOG.md` and to the GitHub release.

## Choosing a version yourself

The bump is applied to the last tag. If `backend/src-tauri/Cargo.toml` already
holds a **higher** version, that one wins: set it (e.g. `1.0.0`) in a PR to
take the version you want. This is how 0.4.0 ships.

## Rules the check enforces

- A pull request fails the **Commit messages** check if a commit subject does
  not parse, because it would be silently ignored by the version logic. Fix it
  with `git rebase -i` (reword) or squash-merge with a proper title.
- Merge `dev` into `main` with a **merge commit**, not a squash: the release
  reads every commit, and a squash would collapse them into one line.

## When something goes wrong

- **An installer build failed** after the tag was pushed: re-run the failed
  `Build installer` job (each OS is independent); it builds the tagged commit and attaches to the
  same release.
- **A release should not have happened:** delete the release and the tag on
  GitHub (`git push origin :refs/tags/vX.Y.Z`) and revert the
  `chore(release)` commit; the next push recomputes from the previous tag.
- **`main` refuses the bot's push** (a rule that requires pull requests): this
  is the normal path. The workflow pushes the version commit and the tag to a
  new branch `release/vX.Y.Z`, builds from there, and opens a pull request into
  `main` (Settings → Actions → General must allow GitHub Actions to create pull
  requests; otherwise open it by hand). Merge it with a **merge commit** to
  bring the version, changelog and README in. That merge does not release
  again, and with "Automatically delete head branches" on, the branch goes
  away. `GITHUB_TOKEN` cannot be added to a ruleset's bypass list; skipping the
  pull request needs a GitHub App or a token with bypass rights.
- **Rulesets:** keep any "block deletion" rule scoped to `refs/heads/dev`, not
  `~ALL`, or release and dependabot branches cannot be deleted.
