# Netflix regional snapshot readiness (#147)

Status: blocked for publication. No real Netflix availability data is included.
The maintainer must approve the territory, observation date, source and explicit
repository redistribution permission before any real snapshot is committed.

## Source assessment

- https://www.whats-on-netflix.com/terms-conditions/ : no verified permission for
  redistribution; do not scrape or copy.
- https://apis.justwatch.com/docs/content_partner/ : partner data dump exists;
  obtain explicit permission for public repository redistribution and the
  project's intended uses before obtaining or publishing data.
- Wikidata film facts are not evidence of regional Netflix availability.

## Offline preparation

Run `npm run catalog:netflix -- /path/to/approved.json /tmp/review.json`.
The input is a JSON object with provider ("Netflix"), territory (uppercase
two-letter territory code), observedAt and importedAt (ISO UTC timestamps),
source (HTTPS URL), license, permissionReference, approvedBy, attribution,
and films (array of netflixId, title and optional year). Only these fields
are accepted. Permission metadata is an assertion to review, not an automated
legal verification. The output path must not already exist. Duplicate IDs,
malformed inputs and attempts to replace protected records fail before writing.
No network calls or automatic refresh are implemented; source-specific rate
limits and refresh policy require review before any acquisition is automated.

Output retains the seed and appends stable provider/territory IDs with dated
availability attributes. This staging output is not a published catalog.
Before publishing, resolve duplicate works against the general film catalog,
review permission evidence and ensure Discover explicitly renders territory,
observation date and attribution. A historical observation never guarantees
playback today. Subsequent snapshots require an explicit protected-record
migration/review plan rather than silently replacing old records.

The test fixture is synthetic and must never be published as availability.
