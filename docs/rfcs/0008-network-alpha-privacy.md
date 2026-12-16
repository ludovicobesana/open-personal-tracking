# RFC 0008: Opt-in Network alpha and aggregate privacy

## Status

Draft for #96. No network behavior is authorized until accepted.

## Scope and defaults

Core remains independently useful. Private mode sends no tracking events:
never transmit archives, titles entered by users, notes, tags, collections,
local item IDs, exact timestamps, progress, contact details, history or
backup contents. No automatic account creation, analytics or startup
requests. Public profiles, social interactions and synchronization are out
of scope. Public aggregate lookup is separately opt-in and does not send
personal history.

## Consent and contribution

Use an explicit disabled-by-default setting and per-batch preview. Explain
the server operator, fields, retention, withdrawal limits and potential
correlation risks. Consent version changes require re-consent. A user
can inspect/remove pending events and cancel before submission. No historical
backfill. Offline events are not queued automatically; a user may explicitly
retry a reviewed batch. Revocation clears pending events and credentials
and disables further requests immediately.

## Proposed event protocol

Version 1 accepts only allowlisted public catalog provider identifiers,
external item IDs from those providers, event kind (completed or rated),
UTC month bucket and rating bucket (integer 0–5, required only for rated).
No free text or exact event time. Validate sizes, enum and ID patterns on
both sides. Do not send local IDs, device fingerprints or advertising IDs.
A random per-contribution receipt allows deletion and idempotent retry;
keep receipts local outside portable archives. A rate-limited rotating
contributor credential can enforce contribution bounds but is pseudonymous,
not anonymous. Its design and abuse trade-offs require security review.

Limit to one completion and one rating per provider item per contributor
per month; rating changes replace the earlier bucket. This is aggregate
participation, not a personal watch-count service. Reject unknown fields and
unsupported versions; no partial silent acceptance. Responses contain
receipt and status, not personal data.

## Retention, withdrawal and publication

Proposed limits: raw validated contributions and revocation receipts expire
after 30 days; operational security logs (no payloads or credentials) after
7 days. Minimize unavoidable connection metadata; document IP handling.
Before raw expiry, a user can submit the receipt to delete the contribution
and recompute unpublished aggregates. After irreversible aggregation or
public dataset release, individual withdrawal may no longer be possible;
explain that boundary before consent. Provide local receipt export/delete
controls with the warning that losing receipts may prevent withdrawal.

Publish only coarse monthly aggregate counts and rating histograms, no raw
events or receipt IDs. Suppress groups with fewer than 20 distinct eligible
contributors and complementary cells that would reveal small counts.
Release fixed monthly snapshots, not arbitrary filters or exact real-time
counts; assess differencing, sparse items and repeated-release linkage.
Thresholds alone do not guarantee anonymity. Disable publication until
privacy review approves the aggregation scheme.

## Security, governance and fallback

TLS, bounded request sizes, validation, replay protection, rate limits,
abuse monitoring without tracking payloads, operator access controls and
incident response are release prerequisites. Publish retention and deletion
policy, dataset license, operator contact, versioned schema and shutdown
plan. #97 must define moderation before any community content; no public
comments in alpha. Security and privacy review must resolve identifier
rotation, deletion verification, Sybil resistance and disclosure risk.

Network timeouts, disabled consent, unsupported server versions and shutdown
must not affect Core. Local tracking, insights, backups and manual entry
continue normally. Network preferences live separately from ArchiveSnapshot;
existing archives need no migration. Future protocol changes require
version negotiation, explicit consent renewal and migration review.

## Verification

Synthetic protocol fixtures for invalid payloads, consent withdrawal,
cancellation, duplicates, expiry, deletion, suppression and offline
fallback; independent privacy/security review before any external traffic.
No raw user archive data or real contributor IDs in tests.

Open questions: operator/governance model, credential design, privacy
threshold and public dataset license. These must be resolved before alpha.
