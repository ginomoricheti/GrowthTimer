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

## Signing the Windows installers

Windows installers are signed with a free certificate from the
[SignPath Foundation](https://signpath.org) (open source projects only). Until
the project is approved nothing changes: the signing steps in `release.yml` are
skipped and the installers are published unsigned, as before.

**To turn it on**

1. Apply at <https://signpath.org/apply>. The project must be open source
   (MIT, yes), maintained, already released in the form that is signed, and every
   person on the signing team must use two-factor authentication on SignPath and
   GitHub. The README has a "Code signing policy" section for this.
2. In SignPath: add the *GitHub.com* trusted build system to the organization and
   link it to the project; create the artifact configuration below and a signing
   policy with **manual approval** (SignPath requires it for every release).
3. In the GitHub repository settings add the secret `SIGNPATH_API_TOKEN` (the
   token of a user allowed to submit to that policy) and these *variables*:
   `SIGNPATH_ORGANIZATION_ID` (this one switches the steps on),
   `SIGNPATH_PROJECT_SLUG` (default `growthtimer`) and
   `SIGNPATH_SIGNING_POLICY_SLUG` (default `release-signing`).
4. In the README, replace the "applied for, not signed yet" wording of the
   *Code signing policy* with the sentence SignPath requires (it is quoted
   there) and drop the SmartScreen note under *Installation*.

**Artifact configuration** (the installers are uploaded as one zip):

```xml
<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">
  <zip-file>
    <pe-file path="*.exe">
      <authenticode-sign/>
    </pe-file>
    <msi-file path="*.msi">
      <authenticode-sign/>
    </msi-file>
  </zip-file>
</artifact-configuration>
```

SignPath also checks that the product name is the project's (`Growth Timer`) and
that the product version is the release's, so the project's metadata restrictions
should say so.

**What happens on a release.** The Windows job builds the installers and the
release is created with them unsigned. The job then uploads them, submits them to
SignPath and waits (up to five hours) for the approver; it checks the signatures
are valid and replaces the two release assets with the signed ones, and only then
the notes job writes the SHA-256 sums. So a Windows download can be unsigned for
the first minutes or hours of a release.

**What signing does not do.** It makes Windows show the publisher (SignPath
Foundation) instead of "Unknown publisher", but SmartScreen also judges
*reputation*, which a new certificate builds up as people download and run the
installers: the warning can stay for a while after the first signed release. The
program inside the installer is not signed separately, and a false positive from
Microsoft Defender is a different matter: if it ever happens, send the file to
<https://www.microsoft.com/en-us/wdsi/filesubmission>.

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
