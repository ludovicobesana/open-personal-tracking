# Changelog

All notable changes to open-personal-tracking are documented in this file.

The format follows [Keep a Changelog 2.0.0](https://keepachangelog.com/en/2.0.0/). The project is pre-release; the historical entries below are preview milestones, not Git tags. Add semantic-version tags and comparison links when releases begin.

## [Unreleased]

### Added

- Added 3,772 offline film records, including 2,770 horror titles, 1,000 other films, Sinister 2, and Wick Is Pain. Existing John Wick franchise entries are searchable together.

- Expanded the local film catalog with 1128 additional titles covering 1998–2025.
- Expanded the local film catalog with 151 horror films and 136 2026 release-calendar entries.
- Expanded offline catalogs to over 100 films, series, books and video games
  each, preserving the original seed records.
- An offline Discover catalog with searchable cyber and technology film/series
  records, IMDb-style metadata, optional community or merchandise links, and
  category-based progressive browsing; selected records are added directly to
  the local archive only on explicit action.
- Separate local catalog namespaces for video games, podcasts, YouTube videos,
  music, anime, and books, ready to be populated independently.
- Optional provider-backed film and TV discovery in the Discover screen, with local
  review, portable attribution, cancellable bounded searches, and explicit
  consent before a remote cover reference is saved.
- Accessible previous and next controls for overflowing Up next cards, with keyboard focus and reduced-motion support.
- Offline delivery for the production web app after its first successful visit, without caching user archive data.
- Persisted parent/sub-unit tracking with derived parent progress, reopening, and independent watch/rewatch history entries.
- Complete browser-local JSON backup export and restore, with validation and migration before local data is replaced.
- Automated linting and formatting checks for contributions and pull requests, with staged-file checks before each commit.
- Series tracking in the app shell, with season and episode views.
- Episode-level completion: a season is complete only when all of its episodes are marked watched.
- Creation and editing of series seasons and episodes, including optional
  descriptions and image URLs at both levels.
- A browser-local TV Time GDPR export importer with ZIP support, a safe preview,
  conflict choices, and documented source limitations.
- A browser-local IMDb CSV importer with preview, explicit duplicate choices,
  validated mappings for watchlists and ratings, and documented limitations.
- A reusable favicon configuration for the Next.js site and app shell.
- Browser-local archive persistence for the app shell, including persisted items, preferences, progress, and history.
- Browser-local Insights dashboard with completion trends, rating distribution,
  category summaries, accessible text alternatives, and explicit empty-data
  handling.

### Changed

- Secondary app screens now use the same surface, border, and accent system as the Library.
- The in-app changelog uses a release-oriented layout with version, date, and concise summaries.

### Fixed

- Removed an unverified personal IMDb export from shipped web assets; importer tests now use a documented synthetic fixture.
- Global search now opens Library results from every primary screen, with a labelled submit button and query-specific no-results feedback.
- TV Time imports now mark episodes from real `tracking-prod-records-v2.csv` exports as watched instead of unwatched.
- TV Time imports now mark films and legacy-tracked episodes as watched from the export's row types.
- Films imported from TV Time and IMDb now use the `Film` category, so the Film filter finds them; updating an earlier import moves it from `Movies` to `Film`.
- Item creation and editing now identify missing titles, invalid ratings, and
  incomplete series structure with accessible field feedback while preserving
  the draft and archive when validation fails.
- Progress updates for books now update the displayed page count.
- The recent-history timeline and episode presentation have clearer, responsive layouts.
- Placeholder-cover choices now persist in the local archive; placeholders no longer show unrelated media artwork.

## 0.4.0 - 2026-08-30

### Changed

- Improved the app-shell preview with clearer theme controls, richer settings actions, and a more complete desktop workflow for local-first tracking.

## 0.3.0 - 2026-08-24

### Changed

- The shell now uses the archive domain layer instead of demo-state-only data, keeping the UI aligned with future persistence behavior.

## 0.2.0 - 2026-08-20

### Changed

- Reworked the landing and app-shell visuals to match the design reference and aligned asset selection with the visual system.

## 0.1.0 - 2026-08-12

### Added

- Bootstrapped the repository, core archive model validation, and the first test coverage.

