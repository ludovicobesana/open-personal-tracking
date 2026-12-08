# Release Process

## Goals

Releases must be predictable, reversible where possible, and safe for long-lived local data.

## Versioning

Use semantic versioning once the project reaches a stable public contract.

Before 1.0, breaking changes are still expected to be documented.

## Release requirements

Before a release:

- CI passes
- migration tests pass
- backup restore tests pass
- critical E2E tests pass
- release notes are drafted
- known data-safety issues are reviewed
- format compatibility is documented
- platform-specific regressions are checked

## Release notes

Release notes should clearly identify:

- new features
- bug fixes
- migration changes
- backup format changes
- provider changes
- removed or deprecated functionality
- known issues

## Data migrations

A release containing a destructive or irreversible migration requires explicit maintainer review.

## Rollback

Document whether downgrading is supported.

Never imply that downgrade is safe if a newer migration makes it unsafe.

## Pre-releases

Use pre-release channels for risky changes involving:

- persistence
- sync
- backup
- import
- native storage

## Required release verification record

Record the candidate commit, environment, date, tester, and pass/fail/not-run
status for each check. Attach CI run links and manual evidence to the release PR.

### Automated checks

- [ ] Quality CI: format, lint, core build/tests, web production build.
- [ ] Migration fixtures: supported historical archives, unknown-field preservation,
      invalid and unsupported versions, and round-trip compatibility.
- [ ] Chromium recovery E2E: create and edit local data, reload, export JSON,
      clear test storage, restore, and verify recovered progress, notes and tags.
- [ ] Invalid restore leaves the previous archive unchanged.
- [ ] Offline and large-archive regression scenarios pass.

### Manual host checks

- [ ] Open the deployed candidate online once, then reopen offline; create,
      edit and export an item without provider access.
- [ ] Use keyboard-only navigation, visible focus, dialogs and form validation
      in both themes and a narrow viewport.
- [ ] Review storage errors and failed imports: no false success or data loss.
- [ ] Verify backup download and restore on the supported deployment target.
- [ ] Review compatibility, rollback instructions, release notes and provider terms.

A failed data-safety or recovery gate blocks release. Record other proposed
exceptions with scope, risk, mitigation, owner and maintainer approval; do not
mark an unexecuted check passed. Never claim a release was verified when
required evidence is missing.
