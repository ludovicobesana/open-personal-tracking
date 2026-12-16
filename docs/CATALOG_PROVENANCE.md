# Shipped catalog provenance register

Inventory of the checked-in catalog at commit `f69c7046d27077b3054200b2e0bb3c56896e9c38`.
These are optional, dated discovery fixtures, not a personal archive or a
complete list of available media. Each nonempty record carries provenance;
empty catalogs contain no third-party records.

| Namespace | Records | generatedAt (UTC) | Source and licence classification |
| --- | ---: | --- | --- |
| film | 1559 | 2026-11-27T01:00:00.000Z | See film breakdown below |
| books | 116 | 2026-11-26T00:00:00.000Z | Manual factual curation; original compilation AGPL-3.0-or-later |
| series | 116 | 2026-11-26T00:00:00.000Z | Manual factual curation; original compilation AGPL-3.0-or-later |
| video-games | 126 | 2026-11-26T00:00:00.000Z | Manual factual curation; original compilation AGPL-3.0-or-later |
| anime | 0 | 2026-10-24T00:00:00.000Z | Empty, no external data |
| music | 0 | 2026-10-24T00:00:00.000Z | Empty, no external data |
| podcasts | 0 | 2026-10-24T00:00:00.000Z | Empty, no external data |
| youtube-videos | 0 | 2026-10-24T00:00:00.000Z | Empty, no external data |

## Film breakdown

- 21 legacy records (2026-10-24): Wikidata facts and original editorial
  metadata. [Wikidata's licence](https://www.wikidata.org/wiki/Wikidata:Licensing)
  grants CC0 for structured facts, not arbitrary linked images or external
  pages. Individual legacy entity sources are not recorded in every row.
- 123 records (2026-11-26): manually curated title/creator/year facts;
  original compilation AGPL-3.0-or-later.
- 151 horror records (2026-11-27): manual factual title/year selection.
- 136 records (2026-11-27): [FirstShowing release calendar](https://www.firstshowing.net/schedule2026/)
  referenced for title/year, including 15 announced December entries.
  No independent licence to redistribute its calendar as a dataset has
  been established. Review compilation rights and independent factual
  verification before releasing or expanding this subset.
- 1128 records (2026-11-27): manually curated title/year facts, not
  independently verified per title.

The latter three groups describe original compilation and factual identifiers
in their provenance, not a verified third-party database licence. The
repository licence covers project-owned contributions only. Do not infer
commercial-use rights for source databases, editorial text or artwork.
IMDb search and title URLs are outbound references, not a data licence.

## Artwork

The local catalog documentation identifies the supplied Hackers cover whose
redistribution permission is unverified. Review that asset before release;
do not infer image rights from Wikidata CC0 metadata or an IMDb link.
Third-party streaming availability, images and descriptions must not be added
without documented rights for intended distribution and use.

## Refresh and release checklist

- Record exact source URL or original-curation method, scope, timestamp,
  fields, licence evidence and attribution per source.
- Explicitly review commercial reuse, database rights and artwork separately.
  If permission is unresolved, block publication of affected new data and
  record an explicit maintainer decision for existing protected records.
- Use the offline generator documented in [local catalogs](LOCAL_CATALOGS.md).
  No secrets or network are needed for generation from approved snapshots.
- Preserve all existing IDs and record order; validate schema and duplicates.
  Review the diff, repeat generation and compare output bytes.
- Update this inventory from the actual checked-in seeds and review licence
  changes; do not relabel an unverified source as licensed.
- Run catalog tests and the web build, and check manual creation, backup and
  restore with absent or outdated catalogs.
- Do not advertise catalog completeness, current streaming availability,
  or commercial reuse as verified when evidence is missing.

This register records known provenance and open licensing questions; it is
not a blanket clearance of all existing catalog content.
