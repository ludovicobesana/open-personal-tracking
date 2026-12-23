# RFC 0011: Privacy-safe import reports and reconciliation

## Status

Draft for discussion. Addresses #112; coordinate with #111, #88, #99 and #108.
This proposal does not change the portable archive until reviewed.

## Summary

Create one shared, local report from each reviewed import plan. The preview
and persisted outcome use the same record accounting model, so a person can
reconcile migration completeness without retaining a raw third-party export.

## Goals

- Display detected, new, updated, skipped, duplicate, conflict,
  unsupported and failed counts as applicable to each adapter.
- Explain missing or ambiguous record types with safe structured warnings.
- Make successful reports available offline after reload and backup/restore.
- Clearly distinguish completed, completed-with-warnings, failed and cancelled
  outcomes, without mutating the archive for failed or cancelled attempts.

## Non-goals

Raw files or rows, source file paths, titles, private notes, credential or
account retention, cross-user analytics, and automatically repairing
ambiguous source records.

## Proposed design

Adapters return a typed reviewed plan containing source namespace, adapter
contract version, detected record counts and dispositions for every
supported record type: items, sub-units, watch/rewatch events, lists,
ratings, or source-specific types. Unsupported rows may be counted only when
the adapter actually detects them. A missing count means not measurable,
not zero. Warnings use safe code, record type, count when available, and
actionable explanation; never interpolate raw values or file paths.

The report view uses a cross-source summary and per-record-type table.
Detection is the sum of mutually exclusive planned dispositions:
new, updated, skipped, unresolved conflict, unsupported and failed. A
duplicate is an additional classification (an exact or candidate match),
not an extra outcome; display it separately to avoid totals that double
count. For ambiguous records expose an unresolved count rather than forcing
a choice. The confirmation shows the selected conflict policy and the
effect on projected dispositions. Distinguish item counts from event counts.

At confirmation, re-validate the plan against the current archive including
the identity decisions in #111. Produce the candidate archive and final
outcome counts from actual applied operations, not the optimistic preview.
If there are no mutations, present no changes explicitly. A successful
commit saves its report atomically with the candidate archive, never in
a separate potentially inconsistent transaction.

Proposed report fields:

- reportVersion and opaque local runId shared with import provenance;
- adapter namespace, importer version, completed UTC timestamp;
- user-selected conflict policy, and status (completed or
  completed-with-warnings);
- count groups by record type with detected, new, updated, skipped,
  duplicate, conflict, unsupported and failed (nullable when not measurable);
- safe warning codes, record type, optional count, vetted explanation;
- no titles, paths, raw record values, personal identifiers, or export hashes.

A failed or cancelled attempt shows a transient final status, retains
the existing archive unchanged, and creates no persisted report. Storage
failure is failed, never completed. Do not persist a failure via a second
write that changes the archive after cancellation.

An unchanged repeated import creates no new item/events. If no mutation
occurs, propose showing a transient no-change summary without appending a
report so the exact idempotency guarantee of #111 holds. A reviewer may
instead choose explicit report-only retention; that must be documented as
an exception to whole-archive idempotency.

## Data model and compatibility

Propose an optional versioned import report collection in the next archive
schema, coordinated with #111. Migrate v2 to an empty report collection;
do not synthesize history for imports whose original preview is unknown.
Validate all fields at the archive trust boundary, including nonnegative
safe integer counts, warning codes, UTC timestamp and unique run IDs.
Reports are portable user-owned archive data and remain local.

Provide a report history in Import with a readable per-run detail,
a standalone report JSON download, and explicit deletion of old reports
without deleting tracked data. Archive export includes retained reports;
restore validates them. Discuss retention and storage bounds before
implementation; do not evict records silently.

## Privacy and offline impact

All reporting operates in browser memory and local archive storage.
No account, network, analytics or additional dependency. Reports are private
even when they contain only counts. Do not log them. Users retain control
over exports and explicit deletion.

## Verification

Test the TV Time and IMDb adapters, preview/final count reconciliation, skip
and update policies, duplicate rows, missing or unsupported data, malformed
files, failure and cancellation. Verify stable no-change behavior, successful
reload and full archive export/restore, safe warning text, and failure
atomicity. Include an accessible browser flow for reports and download.

## Open questions

- Agree on the shared versioned field schema and identity contract (#111).
- Which unsupported record types can be counted reliably in each source?
- Should a no-change attempt be persistable only on explicit request?
- What retention and size limits, if any, preserve portability and user control?
