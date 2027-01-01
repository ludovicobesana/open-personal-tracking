# RFC 0010: Portable import identity, provenance, and idempotency

## Status

Draft for discussion. Addresses #111, and is a prerequisite for #88 and #112.
No change to the portable format is accepted until this RFC is reviewed.

## Summary

Separate source identity, local identity, import-run identity, and
source-event identity. Reimporting unchanged data should leave the existing
archive unchanged; incremental imports should reconcile only records for
which the source establishes an identity.

## User problem

TV Time and IMDb currently use source-specific duplicate lookup, title
fallbacks, and new random history IDs on each update. A repeated update may
add duplicate history and overwrite local state. A title match alone is
not proof that two works or two watches are the same.

## Goals

- Preserve item, sub-unit, and history identities across backup and restore.
- Make duplicate resolution deterministic, observable, and source-aware.
- Support both TV Time and IMDb first, before enabling new adapters.
- Preserve personal notes, collections, tags, ratings, and existing history
  unless a reviewed choice specifically authorizes an update.

## Non-goals

Provider enrichment, account linking, remote sync, log uploads, raw export
retention, or automatic cross-source reconciliation based solely on titles.

## Proposed design

A stable source item key is the tuple of adapter namespace, source entity
kind, and opaque external ID (e.g. TV Time film ID, TV Time series ID, IMDb
title ID). Preserve the source ID exactly; do not truncate or normalize it.
Canonical tuple encoding must be unambiguous. Local UUIDs remain authoritative;
source keys do not replace them. Multiple proven external references may
point to one local item, but conflicting keys require explicit resolution.

A title/type fallback identifies a **candidate**, never an automatic merge.
A different known source ID, multiple candidates, missing identity, or a stale
review blocks automatic update. Present each ambiguous record as unresolved.
An explicit user decision may link an unambiguous local candidate; otherwise
skip it or create a separate item only when that does not duplicate a known
source identity. Legacy movie/Movies uses canonical film type for matching.

An event key is the adapter namespace, source item identity, event kind and
documented source event ID. If an adapter has no event ID, a source-provided
stable sub-unit ID and precise timestamp may be used only when the export
guarantees their uniqueness. Different rewatches at the same timestamp are
not distinguishable without a source event ID. Rows without trustworthy event
identity may contribute documented aggregate counts, but cannot create
speculative or repeatable timeline events. Use source timestamps, never the
import timestamp as a fabricated watch time.

Adapter-specific mappings:

| Adapter | Source identity | Event treatment |
| --- | --- | --- |
| TV Time | Film/show type and TV Time ID; episode ID when documented | Stable export row identity where supplied; otherwise explicitly ambiguous aggregate only |
| IMDb | Exact Const value plus supported title kind | Watchlist and ratings are item/list metadata, not evidence of individual watch events |

## Merge and reconciliation

The preview is built against the current archive, contains an explicit
record-level plan, and distinguishes exact duplicates, new records, changed
source records, conflicting candidates and unsupported data. Re-validate the
reviewed plan against the current archive immediately before committing.
A new source key creates one item; an exact unchanged match does nothing.
A changed record with a proven identity updates only supported source-derived
fields under the selected policy. Skip means no item or event change.
Preserve existing local item IDs, tracking history and user edits.
An incremental event with a distinct key is added once even after export and
restore. An existing event key with contradictory data is a conflict, not a
second event. Never infer that absent source rows imply deletion.

Repeated unchanged imports (skip or update) must produce deep-equal archive
contents including item timestamps, history and archive metadata; the
operation may return an in-memory no-change result. An audit report for any
explicitly reviewed no-change attempt is separately considered in #112.

## Data model impact

Propose a new archive version with optional source identity/provenance
records on items and history, schema-validated on import and export.
Each provenance record contains adapter name, adapter contract version,
source type, stable external identity where available and first imported
timestamp/run ID. Keep additional source values as existing attributes;
never copy source file contents or account identifiers. The report contract
in #112 references the same import-run identity. The precise schema and
migration must be approved together.

## Privacy and offline impact

All matching and reconciliation are local. Do not retain source paths,
credentials, raw row data, email addresses, or account names. Source identifiers
are user-owned portable metadata and remain inside the archive; no analytics,
remote lookups or network requests. Prefer stable identifiers without hashing
private personal content.

## Portability and migration

Migrate v2 item external IDs into typed source references when the adapter
and entity type are known. Do not assert event provenance for historical
random IDs or fabricate missing timestamps. Keep old history unchanged and
mark its provenance unknown. Existing local IDs and collection references
must round-trip. Older clients must reject unsupported new schema versions,
not silently remove provenance.

## Verification

- Import unchanged supported synthetic exports twice under skip and update.
- Incrementally import a distinct event, round-trip through backup and repeat.
- Check distinct same-title identities, missing IDs, ambiguous candidates,
  source ID collisions, stale plan, and malformed source rows.
- Preserve local fields and existing history across update and restore.
- Test TV Time and IMDb through their actual adapter paths, not just a
  hypothetical helper. Verify no archive write on failed or cancelled review.

## Alternatives considered

Title/timestamp-only deduplication can collapse unrelated works or legitimate
rewatches. Per-adapter random IDs cannot guarantee repeatable imports. Storing
raw file fingerprints can leak information and does not resolve incremental
records. Keeping all identities only in transient preview loses guarantees
after backup.

## Risks and open questions

- Which TV Time row keys are documented as stable across export versions?
- What explicit UI choices should resolve identity ambiguities?
- Can legacy imports be reconciled without confidently pairing old events?
- How should user-managed source-field overrides be represented?
- Coordinate the exact archive schema, compatibility and migration with #112
  before accepting the RFC.
