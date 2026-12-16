# RFC 0009: Public archive-format libraries and compatibility

## Status

Draft for #100. No public package or new stable API is released by this RFC.

## Scope

Separate the portable archive contract from UI, IndexedDB, provider clients,
import adapters and application mutation operations. The public surface
should expose version inspection, validation, supported migrations and
serialization of the complete archive. No storage, network calls, global
state or user prompts. Public callers must not depend on internal module
paths or application-specific view models.

## Proposed interface

Specify language-independent behavior first: inspect a JSON document and
report its declared version; validate a supported version; migrate a
supported older archive to the current version; serialize a validated
archive. Return structured error codes and structural field paths for
malformed, unsupported, or invalid input. No silent repair, destructive
defaults or logging of personal values. Functions are deterministic given
the same input and explicit options; do not generate timestamps implicitly.

Publish the archive schema and migration fixtures as the interoperability
reference. Express relational constraints (unique IDs, valid parent links,
allowed deleted-item history references and derived progress) that cannot
be represented by JSON Schema alone in accompanying normative rules.
Use existing domain validators as the initial implementation reference,
but expose only reviewed public entrypoints.

## Compatibility and unknown fields

Archive schema versions and library release versions are independent.
A new library version may support more archive versions without a breaking
API change. A library rejects unknown future schema versions explicitly;
inspection may report the version without claiming validity. Supported old
versions use documented deterministic migrations. Preserve extension fields
at every level where archive policy permits, including nested values;
do not coerce or silently discard them. Migration never edits an input
file in place. Round-trip fixtures verify semantic preservation, not
byte-identical whitespace or key order.

## Versioning and deprecation

After first stable release, use semantic versioning: patch for compatible
fixes, minor for additive functions and version support, major for
breaking public interfaces. Document supported archive version ranges
per library release. Removing a supported archive version requires a
migration/export path, announced deprecation and maintainer-approved
compatibility plan. Internal application refactors do not change the
public package contract. Before 1.0, document any incompatible changes
and publish migration notes rather than promising stable APIs.

## Language and distribution

No language or registry commitment until a concrete external consumer and
maintainer capacity are established. TypeScript is the existing internal
reference, not an automatic decision to publish npm packages. Evaluate
consumer requirements, supported runtimes, dependency footprint and
licensing first. Keep portable fixtures usable from other languages.

## Release and verification

For each candidate, review API surface, schema differences, migration and
unknown-field fixtures, malformed/future-version rejection, dependency
licences, package contents and offline operation. Run cross-version
round trips and a real consumer integration test before declaring
compatibility. Publish versioned contract, changelog, supported versions
and checksums; tag source and retain previous releases. Do not include
personal fixtures, credentials, catalog dumps or generated build secrets.

## Privacy and portability

The library processes data supplied by its caller locally; no telemetry,
mandatory accounts or provider lookup. Existing plain JSON backups remain
usable without the library. RFC acceptance does not change archive v2.

## Alternatives and open questions

Copying internal schemas gives no supported migration or compatibility
contract. A single bundled SDK would couple portable data to application
internals. Resolve consumer demand, language, distribution channel,
maintenance ownership, schema publication and support windows before
creating a public package. Coordinate with DATA_FORMAT.md and COMPATIBILITY.md.
