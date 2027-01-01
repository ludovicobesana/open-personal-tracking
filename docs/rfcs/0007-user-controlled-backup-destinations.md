# RFC 0007: Opt-in user-controlled backup destinations

## Status

Draft for #86. Google Drive (#87) and other adapters require acceptance.

## Purpose

A destination stores a user-controlled backup copy, not a synchronized
database. The validated browser archive remains authoritative. File export
and restore remain available without configuring any destination.

## Proposed adapter contract

Version 1 capability descriptor: adapter ID, protocol version, supported
operations (list, upload, download, delete), maximum object bytes, auth
requirements and conditional-write support. Operations receive an explicit
destination handle and abort signal; upload receives validated immutable
JSON bytes, a unique backup ID and optional digest from RFC 0005. Return
structured success, canceled, unauthorized, offline, quota, conflict,
unsupported or unknown failure. No adapter receives the live archive store.

Use unique object names; never silently overwrite an existing backup.
Where supported, verify object size and digest after upload. If verification
is not available, label the result unverified. If a timeout occurs, list or
look up the same backup ID before retrying, not a new unconditional write.
Download into staging, apply existing migration and validation, show a
replacement preview and require confirmation. Corrupt or incomplete files
never replace the current archive. Delete only a specifically selected
remote backup after confirmation; deletion never affects local data.

## Consent, identity and credentials

Disabled by default, with separate setup and upload consent. Show destination,
scope, transmitted file contents, expected size, privacy implications and
retention controls before consent. Do not upload existing archives during
authorization. Use least-privilege delegated OAuth where applicable, with
PKCE and no client secret embedded in the web build. Keep access tokens
in memory by default; long-lived credentials require a separate reviewed
secure-storage design. Never include tokens, remote paths or account IDs in
ArchiveSnapshot, backups, history or telemetry. No project-managed OAuth
proxy or account is required by this proposal.

Disconnect cancels pending operations and clears local adapter credentials;
offer provider token revocation where supported. Explain that revocation
does not delete previously uploaded files. Remote deletion is a separate
explicit action. Handle expired grants by reauthorization, not background
credential refresh without consent.

## Encryption and threat model

HTTPS protects transport, not data from the destination operator or someone
with access to the user's remote account. The existing JSON is plaintext;
show this before uploading. Do not invent encryption guarantees. Optional
client-side encryption requires a separate interoperable format and
key-recovery RFC; loss of a key must not make all local backups unusable.
Treat remote listings, filenames and downloaded bytes as untrusted.

## Offline and failure behavior

No startup requests, automatic synchronization or mandatory background jobs.
An offline or failed destination never blocks local read/write/export.
Show actionable status and permit explicit retry; no automatic retry after
cancellation. Local recovery works even if the destination shuts down.
Scheduled backup behavior is deferred to #85 and browser capability review.

## Metadata and migration

Store only non-secret adapter configuration in a separate local versioned
record, not archive schema v2. A future adapter version must migrate its own
settings or disable itself with a clear message; never rewrite backups or
require a network connection during archive migration. Downloaded files remain
ordinary portable JSON. Existing archives and file backups need no migration.

## Implementation gates

Synthetic adapter tests: denied consent, expired/revoked access, cancellation,
timeout after upload, collision, quota, corrupted download, unsupported
version, delete isolation, and offline local editing. Test provider-specific
permissions and data handling before enabling an adapter. No real accounts
or credentials in fixtures. Document backup discovery and manual recovery.

Open questions: choose first supported destination, review OAuth deployment
requirements and decide whether encrypted files are a prerequisite for release.
