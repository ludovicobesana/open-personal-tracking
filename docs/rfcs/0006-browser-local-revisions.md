# RFC 0006: Browser-local revision history and recovery

## Status

Draft for #120. Implementation (#121) requires acceptance.

## Summary and scope

Store immutable, validated full archive snapshots in a separate IndexedDB
revision store. Activity history remains a human-readable log, not an undo
journal: old log entries cannot reconstruct missing prior state. No network,
account, telemetry, provider data cache or server storage.

## Data model and ownership

Revision envelope v1: revisionId (opaque unique local ID), createdAt (UTC),
reason (bounded enum: edit, import, restore, manual), archiveSchemaVersion,
byteLength and snapshot (complete serialized ArchiveSnapshot). Validate the
envelope, declared version and byte length, then use existing archive
migration and validation on read. Reject unsupported future envelopes without
destroying them. Never reconstruct snapshots from timeline summaries. Do not
store credentials, prompts or raw import files.

Use a separate object store in the same database as the current archive,
with an index on createdAt plus revisionId for deterministic ordering.
All archive mutations must go through the application boundary. Capture the
previous committed archive and write the new archive and revision in one
read/write transaction. Use optimistic generation checks to prevent stale
tabs from overwriting newer work. Schema upgrades are additive; existing
archives become the initial state, not invented historical revisions.

## Retention and storage limits

Proposed defaults: 30 days, 20 unpinned revisions and 25 MiB total serialized
revision payload, whichever limit is reached first. Prune oldest unpinned
revisions first, ordered by createdAt then revisionId; never prune the active
archive. Keep one protected pre-restore recovery point until the user
explicitly releases it or replaces it after review. Count it toward the
byte budget. A snapshot too large for the budget is not truncated.

Use actual UTF-8 byte lengths, not character counts. If quota or transaction
failure prevents creating a revision, abort the combined write and offer
explicit retry, removal of old unpinned revisions, export, or a separately
confirmed ordinary edit without a recovery point. Never permit a revision
restore without successfully saving its recovery point. Show coverage gaps
rather than claiming continuous history. Provide local controls to inspect,
delete and export individual revisions; no hidden indefinite retention.

## Restore workflow

Select a revision, validate and migrate a copy, then preview differences:
added/removed/changed items, collections, history and preferences. Include
counts and expandable local details; do not upload them. Confirm full
replacement, not merge. Recheck the archive generation at confirmation,
create a protected snapshot of the current archive, and atomically replace
the current archive with the validated candidate. On any failure leave
current state unchanged. After success refresh all views and show the
recovery point. Cancel performs no write.

## Backup, migration and compatibility

Existing JSON backups continue to contain only the current ArchiveSnapshot.
Export a selected revision as an ordinary compatible archive JSON, using
the same validation/export service. Import/restore of a backup makes a
local pre-restore revision but does not import historical revision stores.
Deleting site data removes revisions as well as local archives; external
backups remain necessary. Revision-store export/import as a bundle is out
of scope and would need its own format RFC. Migrate snapshots on read
without rewriting originals; preserve unknown fields as archive policy
requires. A newer unsupported version is visible but not restorable.

## Alternatives and risks

Deltas save space but introduce dependency chains and difficult recovery;
full snapshots are simpler and bounded. Existing history is insufficient.
Large archives, quota variance and simultaneous tabs require measured tests.
No guarantee of recoverability after browser eviction.

## Acceptance gates

Test migrations, unknown fields, malformed envelopes, deterministic pruning,
quota failures, interrupted transactions, simultaneous tabs, canceled
restores and pre-restore recovery. Benchmark representative large archives
before accepting numeric defaults. Keyboard-accessible preview and restore
must pass E2E; offline operation and ordinary JSON portability stay intact.

Open question: confirm the proposed retention budget and whether manual
revision creation is necessary before implementation.
