# Local catalogs

Local catalogs are optional, versioned metadata datasets that help users
discover items without requiring a provider request. They are not the user-owned
archive and never contain personal status, progress, ratings, notes, or history.

## Current seed

[`data/catalog/film.json`](../data/catalog/film.json) contains the curated
offline film and series records currently shown in Discover. The app validates
and searches these records in-browser before any optional provider search, so
catalog search works without a network request. Adding a result is explicit:
only the chosen record becomes part of the user-owned archive.

The expanded series catalog is independently stored in `series.json`.
The original series record remains in the film seed for compatibility.
Books and video games now also contain curated records.

The other category namespaces are intentionally separate local files:
`video-games.json`, `podcasts.json`, `youtube-videos.json`, `music.json`,
`anime.json`, and `books.json`. They remain visible in Discover even when empty.

Each catalog has:

- `schemaVersion`: compatibility version for the catalog format;
- `category`: category namespace, currently `film`;
- `generatedAt`: generation timestamp;
- `records`: stable catalog IDs, display metadata, optional attributes, and
  provenance.

Catalog records must retain their source and license metadata. External data
must not be added without verifying its redistribution terms and documenting
the source.

The current film records use Wikidata-compatible factual metadata and original
short descriptions. IMDb, community, and merchandise URLs are outbound
references only: the project does not copy IMDb content or sell merchandise.

## Local cover assets

Optional local cover paths are served from `web/public/images/film-covers/` and
are stored in the catalog record's `localCoverPath` attribute. They are copied
to a user's local archive only as a relative display reference, not as an
external provider URL, so local catalog use remains offline.

`hackers-1995-cover.webp` was supplied directly by the project maintainer on
2026-10-26 and converted from the supplied 389×576 JPEG to WebP without
cropping or editorial changes. It is 39 KB. No independent redistribution
licence evidence was supplied with the image; confirm permission to distribute
it before publishing a release that includes this asset, or replace it with a
properly licensed cover.

## Protected seed rule

The repository seed catalogs are protected fixtures. AI agents and automated
maintenance must not delete, truncate, reorder destructively, or silently
replace catalog records. Intentional changes require an issue or explicit
maintainer request, an explanation of the reason, updated validation fixtures,
and a review of the relevant license and provenance metadata. Intentional
replacements also require a migration or deprecation note explaining the
old and new IDs and how existing archive items remain usable.

Catalog changes must never remove or mutate user-owned archive data.

## November 2026 curated expansion

The new entries are manually curated factual identifiers (title and year or
author). Their original compilation is covered by the repository license;
no third-party descriptions, ratings, artwork or availability data are copied.
Each entry carries source, license and timestamp metadata. The existing seed
records remain unchanged and in their original order.

To refresh, review factual identifiers and licensing, preserve existing IDs,
update the generation timestamp, run the catalog tests and review the web
build before publishing. No external provider or secret is required.
This catalog does not represent Netflix or other streaming availability.

## Offline search

Search matches case- and accent-insensitive text. Exact titles rank before
title prefixes, title substrings and metadata matches; ties retain catalog
and seed order. An empty query retains seed order. Discover renders six
records per page; the core page API rejects page sizes outside 1–50.
Missing or invalid optional datasets are isolated from valid catalogs and
manual archive entry. Old datasets remain searchable; there is no automatic
network refresh. Search never reads or writes personal history.

## Validation and portability

Version 1 retains unknown catalog, record and provenance extension fields when
parsed and serialized. Known outbound link attributes must be HTTP(S) URLs
without embedded credentials; malformed records report the field and reason.
Catalogs are not included in personal backups. An explicit add copies the
selected record's metadata into an independent archive item; future catalog
changes cannot rewrite that item.

## Horror and 2026 expansion

The November 27 expansion appends 151 manually curated horror titles and 136 titles from the public 2026 release calendar at
https://www.firstshowing.net/schedule2026/. Only factual title/year references
are included, not descriptions, ratings or posters. IMDb links lead to title
search results, not verified individual IMDb title IDs. Calendar entries use
2026 as the release-calendar year, which can differ from a festival premiere
or original production year. A passed calendar date is not confirmation of
an actual release; December entries are explicitly marked scheduled. This is
an initial non-exhaustive selection, not a complete global film census.

## 1998–2025 film expansion

An additional 1128 manually curated films cover every year from 1998
through 2025. Title and year are factual references, not individually verified
against a source database. IMDb search URLs are outbound references only;
no IMDb datasets, artwork, ratings or descriptions were imported. The selection
is not a complete worldwide census. Existing catalog records remain intact.

## Reproducible generation and refresh

Run with Node 22.22.1 and the repository dependencies installed:

```sh
npm run catalog:generate -- data/catalog-sources/manifest.json /tmp/opt-catalogs
```

The checked-in manifest reads the shipped seeds. The output directory is
explicit and independent of user data; review the generated files before
committing anything. The command never runs as part of the app build and
never downloads data. Identical inputs produce identical JSON bytes.

To add an approved source, copy the manifest into a working directory (or
edit it on a branch), keep the seed paths relative to that manifest, set an
explicit `generatedAt` timestamp, and append a source entry with
`format: "curated-rows-v1"`, `path`, `source` (name and URL when applicable),
`license` and `importedAt`. The file is a JSON array of rows with stable
explicit slug IDs, title, category, optional year, genres, aliases and string
attributes. Title and list text are trimmed; aliases remain searchable in
attributes. Unsupported formats and malformed rows fail with diagnostics.
Records are appended in source order; duplicate IDs and changes to existing
output seed records are rejected. No automatic deduplication or ID rewriting
is performed. Source attribution is mandatory, not evidence of permission.

Before release, confirm redistribution and commercial-use rights per source
and artwork asset, retain attribution and source URLs where applicable, review
changes against protected seed records, run the generator twice and compare
outputs, run `npm test` and the web build, and confirm manual entry and backup
restore work without a catalog. The legacy Wikidata-derived factual records
refer to https://www.wikidata.org/ and its CC0 data terms at
https://www.wikidata.org/wiki/Wikidata:Licensing. The manually curated additions
are original factual identifiers, not an externally downloaded dataset. IMDb,
community and shop links do not confer content or artwork rights. Empty datasets
have no third-party source. Do not publish unverified artwork or scrape provider
availability catalogs. Review the existing cover permission warning above.

## Netflix availability

See [regional snapshot readiness](NETFLIX_SNAPSHOT.md). No approved real
availability snapshot is shipped.


## December 2026 film and horror expansion

The catalog includes 1,000 additional non-horror titles and the complete
horror selection (2,957 source title/year strings) from
[Genre2Movies](https://github.com/google-research-datasets/genre2movies/tree/73b8f5047393e73ed91a349df8bd010632cad070),
published by Google LLC under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Attribution: Google LLC; genre annotations derived from Wikidata and matched
to MovieLens 20M titles. The adapted data uses title, release year and genre
labels only. MovieLens aliases and trailing articles are normalized;
title/year and aliases are matched conservatively against existing entries.
The source is historical (through 2015), so this is not a census of all
horror films worldwide. Horror includes the source's horror, comedy horror,
psychological horror, body horror, gothic horror, Japanese horror, animal
horror, slasher, splatter and gore labels. 187 source horror entries matched
existing records (including equivalent source aliases); 2,770 were appended.

The previous seed records, IDs, order and existing metadata are retained.
Matching records lacking the Horror label receive it with explicit
genre-specific attribution. The main four John Wick films and Ballerina
were already present; franchise metadata makes them searchable together.
The missing Sinister 2 (2015) and Wick Is Pain (2025, documentary) are added
using factual identifiers from
[Universal Pictures](https://www.universalpicturesathome.com/movies/sinister-2)
and [Lionsgate](https://johnwick.movie/). These links establish scope, not
redistribution rights to artwork or promotional text. No unreleased
sequels, series, copied descriptions, ratings, or images are added.

The adapted Genre2Movies records and their added genre labels retain the
CC BY 4.0 license, separate from the project's code license. IMDb search
links are generated references rather than verified IMDb IDs. The update
does not require network access at runtime.
