'use client';

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  CircleAlert,
  CircleCheck,
  Compass,
  FolderKanban,
  History,
  LibraryBig,
  Plus,
  Search,
  Settings,
  UserRound,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';

import {
  createLocalArchiveApplication,
  loadLocalArchive,
} from '../../../src/application/local-archive-application';
import {
  canCompleteItem,
  type ArchiveApplication,
} from '../../../src/application/archive-application';
import {
  type ArchiveSnapshot,
  type HistoryEntry,
  type Item,
  type ItemStatus,
  type TrackingUnit,
  UserPreferencesSchema,
  type UserPreferences,
} from '../../../src/domain/archive';
import { filterItems, getHistoryTimeline } from '../../../src/domain/search';
import {
  calculateArchiveInsights,
  type ArchiveInsights,
} from '../../../src/domain/insights';
import {
  clampPage,
  getPageCount,
  getPageRangeLabel,
  LIBRARY_PAGE_SIZE,
  paginate,
} from '../../../src/domain/pagination';
import {
  applyTvTimeImport,
  extractTvTimeCsvFilesFromZip,
  previewTvTimeImport,
  type TvTimeDuplicateResolution,
  type TvTimeImportPreview,
} from '../../../src/import/tv-time';
import {
  applyImdbImport,
  previewImdbImport,
  type ImdbDuplicateResolution,
  type ImdbImportPreview,
} from '../../../src/import/imdb';
import { ConnectionStatus } from '../connection-status';
import { validateItemForm } from '../../../src/application/item-form-validation';
import {
  ProviderError,
  type ProviderSearchResult,
} from '../../../src/providers/metadata-provider';
import type { ProviderDiscoveryReview } from '../../../src/application/provider-discovery';
import { createConfiguredProviderDiscovery } from './provider-discovery';
import { HorizontalCardRow } from '../horizontal-card-row';
import filmCatalog from '../../../data/catalog/film.json';
import seriesCatalog from '../../../data/catalog/series.json';
import videoGamesCatalog from '../../../data/catalog/video-games.json';
import podcastsCatalog from '../../../data/catalog/podcasts.json';
import youtubeVideosCatalog from '../../../data/catalog/youtube-videos.json';
import musicCatalog from '../../../data/catalog/music.json';
import animeCatalog from '../../../data/catalog/anime.json';
import booksCatalog from '../../../data/catalog/books.json';
import {
  type Catalog,
  type CatalogRecord,
} from '../../../src/catalog/catalog-schema';
import {
  loadLocalCatalogs,
  searchLocalCatalogPage,
} from '../../../src/catalog/local-catalog';
import { catalogRecordToItemInput } from '../../../src/catalog/catalog-item-input';

type Episode = {
  id: string;
  number: number;
  title: string;
  description?: string;
  imageUrl?: string;
  completed: boolean;
};
type SeriesSeason = {
  id: string;
  number: number;
  title: string;
  description?: string;
  imageUrl?: string;
  episodes: Episode[];
};
type EpisodeSelection = { seasonNumber: number; episodeNumber: number };
type ImportFeedback = {
  kind: 'error' | 'success' | 'warning';
  message: string;
  title: string;
};
type SeriesDraftEpisode = {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  completed: boolean;
};
type SeriesDraftSeason = {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  episodes: SeriesDraftEpisode[];
};
type ItemForm = {
  title: string;
  category: string;
  status: string;
  description: string;
  rating: string;
  notes: string;
  tags: string;
  collections: string;
  pageTarget: string;
  currentPage: string;
  seasons: SeriesDraftSeason[];
};
type ProviderSearchState =
  | 'idle'
  | 'loading'
  | 'results'
  | 'empty'
  | 'error'
  | 'cancelled';
type ProviderSearchPanelProps = {
  query: string;
  searchState: ProviderSearchState;
  error: ProviderError | null;
  results: Array<ProviderSearchResult>;
  nextCursor?: string;
  review: ProviderDiscoveryReview | null;
  showRemoteImages: boolean;
  useProviderImage: boolean;
  onQueryChange: (query: string) => void;
  onSearch: () => void;
  onCancel: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onReview: (result: ProviderSearchResult) => void;
  onShowRemoteImagesChange: (showImages: boolean) => void;
  onUseProviderImageChange: (useImage: boolean) => void;
  onAddToLibrary: (review: ProviderDiscoveryReview) => void;
};
type LocalCatalogPanelProps = {
  catalogs: Catalog[];
  activeCategory: string;
  addedRecordIds: Set<string>;
  query: string;
  onCategoryChange: (category: string) => void;
  onQueryChange: (query: string) => void;
  onAddToLibrary: (record: CatalogRecord) => void;
};
type TrackedItem = {
  id: string;
  title: string;
  category: string;
  jacket: string;
  image: string;
  usePlaceholderCover: boolean;
  creator: string;
  status: 'planned' | 'progress' | 'completed' | 'paused' | 'dropped';
  meta: string;
  next: string;
  value: number;
  progressKind: 'percent' | 'count';
  progressText: string;
  description: string;
  genres: string[];
  imdbUrl?: string;
  fanCommunityUrl?: string;
  merchandiseUrl?: string;
  tags: string[];
  rating?: number;
  seasons?: SeriesSeason[];
};
function ItemTrackingSummary({ item }: { item: TrackedItem }) {
  return (
    <div className="item-meta" role="group" aria-label="Tracking summary">
      <span>{item.progressText}</span>
      {item.rating !== undefined && <span>Rating: {item.rating} / 5</span>}
    </div>
  );
}

type LibraryPaginationProps = {
  ariaLabel?: string;
  className?: string;
  currentPage: number;
  itemLabel?: string;
  pageSize?: number;
  pageCount: number;
  showBoundaryControls?: boolean;
  totalItems: number;
  onPageChange: (page: number) => void;
};

type HistoryTimelineProps = {
  entries: HistoryEntry[];
  emptyMessage: string;
  label: string;
};

const GROUPS = [
  { key: 'progress', label: 'Continuing' },
  { key: 'planned', label: 'Planned' },
  { key: 'completed', label: 'Finished' },
  { key: 'archived', label: 'Archived' },
];

const HISTORY_ACTION_LABEL: Record<HistoryEntry['action'], string> = {
  created: 'Added',
  updated: 'Updated',
  completed: 'Completed',
  deleted: 'Deleted',
  imported: 'Imported',
  watched: 'Watched',
  rewatched: 'Rewatched',
  reopened: 'Reopened',
};

const HISTORY_PREVIEW_SIZE = 6;
const HISTORY_PAGE_SIZE = 25;

const formatHistoryTimestamp = (timestamp: string): string =>
  new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));

const HistoryTimeline = ({
  entries,
  emptyMessage,
  label,
}: HistoryTimelineProps) => (
  <ol
    className={`timeline${entries.length === 0 ? ' timeline--empty' : ''}`}
    aria-label={label}
  >
    {entries.map((entry) => (
      <li key={entry.id}>
        <div className="timeline-entry">
          <span className="timeline-action">
            {HISTORY_ACTION_LABEL[entry.action]}
          </span>
          <time className="timeline-timestamp" dateTime={entry.timestamp}>
            {formatHistoryTimestamp(entry.timestamp)}
          </time>
          <p className="timeline-summary">{entry.summary}</p>
        </div>
      </li>
    ))}
    {entries.length === 0 && <li>{emptyMessage}</li>}
  </ol>
);

const InsightsDashboard = ({ insights }: { insights: ArchiveInsights }) => {
  const maxCompletions = Math.max(
    1,
    ...insights.trend.map((point) => point.completions),
  );
  const maxCategoryTotal = Math.max(
    1,
    ...insights.categories.map((category) => category.total),
  );
  const ratedItemCount = insights.ratings.reduce(
    (total, bucket) => total + bucket.count,
    0,
  );
  const hasCompletionEvents = insights.trend.some(
    (point) => point.completions > 0,
  );

  return (
    <div className="insights-dashboard">
      <div className="screen-hero">
        <div>
          <span className="eyebrow">Local insights</span>
          <h2>See your personal patterns</h2>
          <p>
            Calculated on this device from {insights.includedItemCount} items
            {insights.historyWasLimited
              ? ' and the latest 10,000 history events.'
              : ' and your local history.'}
          </p>
        </div>
        <span className="insights-local-note">
          No analytics or network calls
        </span>
      </div>

      {insights.ignoredHistoryCount > 0 && (
        <p className="insights-notice" role="status">
          {insights.ignoredHistoryCount} history event
          {insights.ignoredHistoryCount === 1 ? '' : 's'} could not be placed on
          the timeline because the timestamp was invalid.
        </p>
      )}

      <div className="insights-grid">
        <section
          className="content-card insight-card"
          aria-labelledby="trend-title"
        >
          <div className="insight-card-heading">
            <div>
              <span className="eyebrow">Completion trend</span>
              <h3 id="trend-title">Completed activity by month</h3>
            </div>
            <span className="insight-card-meta">
              {insights.includedHistoryCount} events included
            </span>
          </div>
          {!hasCompletionEvents ? (
            <p className="insights-empty">
              No valid completion events yet. Mark an item or episode complete
              to start a local trend.
            </p>
          ) : (
            <div
              className="insight-bars"
              role="img"
              aria-label="Completion trend shown as a six month bar chart"
            >
              {insights.trend.map((point) => (
                <div className="insight-bar-column" key={point.month}>
                  <span className="insight-bar-value">{point.completions}</span>
                  <div className="insight-bar-track">
                    <span
                      className="insight-bar-fill"
                      style={{
                        height: `${(point.completions / maxCompletions) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="insight-bar-label">{point.label}</span>
                </div>
              ))}
            </div>
          )}
          <p className="insight-text-alternative">
            Text alternative:{' '}
            {insights.trend
              .map((point) => `${point.label}: ${point.completions}`)
              .join('; ')}
            .
          </p>
        </section>

        <section
          className="content-card insight-card"
          aria-labelledby="rating-title"
        >
          <div className="insight-card-heading">
            <div>
              <span className="eyebrow">Ratings</span>
              <h3 id="rating-title">Your rating distribution</h3>
            </div>
            <span className="insight-card-meta">{ratedItemCount} rated</span>
          </div>
          {ratedItemCount === 0 ? (
            <p className="insights-empty">
              No ratings yet. Add a rating to an item to see your distribution.
            </p>
          ) : (
            <ul
              className="insight-rating-list"
              aria-label="Rating distribution"
            >
              {insights.ratings.map((bucket) => (
                <li key={bucket.rating}>
                  <span>{bucket.rating} stars</span>
                  <span className="insight-rating-track" aria-hidden="true">
                    <span
                      className="insight-rating-fill"
                      style={{
                        width: `${(bucket.count / ratedItemCount) * 100}%`,
                      }}
                    />
                  </span>
                  <strong>{bucket.count}</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="insight-text-alternative">
            Ratings are rounded to the nearest whole star for this summary.
          </p>
        </section>

        <section
          className="content-card insight-card insight-card--categories"
          aria-labelledby="category-title"
        >
          <div className="insight-card-heading">
            <div>
              <span className="eyebrow">Categories</span>
              <h3 id="category-title">Where your archive is growing</h3>
            </div>
          </div>
          {insights.categories.length === 0 ? (
            <p className="insights-empty">
              Your archive has no categories yet. Add or import an item to see
              category activity.
            </p>
          ) : (
            <ul className="insight-category-list" aria-label="Category summary">
              {insights.categories.map((category) => (
                <li key={category.category}>
                  <div className="insight-category-copy">
                    <strong>{category.category}</strong>
                    <span>
                      {category.total} item{category.total === 1 ? '' : 's'} ·{' '}
                      {category.completed} completed
                    </span>
                  </div>
                  <span className="insight-category-track" aria-hidden="true">
                    <span
                      className="insight-category-fill"
                      style={{
                        width: `${(category.total / maxCategoryTotal) * 100}%`,
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="insight-text-alternative">
            Categories are ordered by item count. Completion counts use the
            current local item status.
          </p>
        </section>
      </div>
    </div>
  );
};

const LibraryPagination = ({
  ariaLabel = 'Library pagination',
  className,
  currentPage,
  itemLabel = 'items',
  pageSize = LIBRARY_PAGE_SIZE,
  pageCount,
  showBoundaryControls = false,
  totalItems,
  onPageChange,
}: LibraryPaginationProps) => (
  <nav className={`pagination ${className ?? ''}`} aria-label={ariaLabel}>
    {showBoundaryControls && (
      <button
        type="button"
        className="mini-btn"
        onClick={() => onPageChange(1)}
        disabled={currentPage === 1}
      >
        First
      </button>
    )}
    <button
      type="button"
      className="mini-btn"
      onClick={() => onPageChange(currentPage - 1)}
      disabled={currentPage === 1}
    >
      Previous
    </button>
    <span className="pagination-status" aria-live="polite">
      Page {currentPage} of {pageCount}
      <span className="pagination-range">
        {getPageRangeLabel(totalItems, currentPage, pageSize)} {itemLabel}
      </span>
    </span>
    <button
      type="button"
      className="mini-btn"
      onClick={() => onPageChange(currentPage + 1)}
      disabled={currentPage === pageCount}
    >
      Next
    </button>
    {showBoundaryControls && (
      <button
        type="button"
        className="mini-btn"
        onClick={() => onPageChange(pageCount)}
        disabled={currentPage === pageCount}
      >
        Last
      </button>
    )}
  </nav>
);

const getCoverImage = (image?: string): string => image?.trim() ?? '';

const providerErrorMessage = (error: ProviderError): string => {
  if (error.kind === 'rate_limited' && error.retryAfterSeconds) {
    return `TMDB search is temporarily rate limited. Try again in ${error.retryAfterSeconds} seconds, or add an item manually.`;
  }
  if (error.kind === 'unauthorized') {
    return 'TMDB is not configured. You can still add an item manually.';
  }
  if (error.kind === 'timeout') {
    return 'TMDB search took too long. You can retry or add an item manually.';
  }
  if (error.kind === 'unavailable') {
    return 'TMDB is temporarily unavailable. You can retry or add an item manually.';
  }
  return `${error.message}. You can retry or add an item manually.`;
};

const providerPosterUrl = (result: ProviderSearchResult): string | undefined =>
  result.images.find(
    (image) => image.kind === 'poster' || image.kind === 'cover',
  )?.url;

const ProviderSearchPanel = ({
  query,
  searchState,
  error,
  results,
  nextCursor,
  review,
  showRemoteImages,
  useProviderImage,
  onQueryChange,
  onSearch,
  onCancel,
  onRetry,
  onLoadMore,
  onReview,
  onShowRemoteImagesChange,
  onUseProviderImageChange,
  onAddToLibrary,
}: ProviderSearchPanelProps) => (
  <section
    className="provider-search-panel"
    aria-labelledby="providerSearchTitle"
  >
    <div className="provider-search-intro">
      <div>
        <span className="eyebrow">Powered by TMDB</span>
        <h2 id="providerSearchTitle">Find your next film or series</h2>
        <p>
          Search TMDB, review the details, then add only what you choose to your
          local tracker.
        </p>
      </div>
      <span className="provider-local-note">Your tracker stays local</span>
    </div>

    <div className="provider-search-controls" role="search">
      <label className="field-label" htmlFor="provider-query">
        Search TMDB films and series
      </label>
      <div className="provider-search-row">
        <input
          className="field-control"
          id="provider-query"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            onSearch();
          }}
          placeholder="Try Dune, The Bear, Spirited Away…"
          autoComplete="off"
          disabled={searchState === 'loading'}
        />
        <button
          className="primary-btn"
          type="button"
          onClick={onSearch}
          disabled={searchState === 'loading'}
        >
          Search TMDB
        </button>
      </div>
    </div>

    <label className="provider-image-choice provider-image-choice--preview">
      <input
        type="checkbox"
        checked={showRemoteImages}
        onChange={(event) => onShowRemoteImagesChange(event.target.checked)}
      />
      <span>Show TMDB poster previews</span>
      <small>
        Optional. Poster previews load directly from TMDB only after you enable
        them.
      </small>
    </label>

    {searchState === 'loading' && (
      <div className="provider-status" role="status">
        <span>Searching TMDB…</span>
        <button className="ghost-btn" type="button" onClick={onCancel}>
          Cancel search
        </button>
      </div>
    )}
    {searchState === 'cancelled' && (
      <p className="provider-status" role="status">
        Search cancelled. You can try another title or add an item manually.
      </p>
    )}
    {searchState === 'empty' && (
      <p className="provider-status" role="status">
        No films or series matched. Try a different title, or add an item
        manually.
      </p>
    )}
    {searchState === 'error' && error && (
      <div className="provider-error" role="alert">
        <p>{providerErrorMessage(error)}</p>
        {error.retryable && (
          <button className="ghost-btn" type="button" onClick={onRetry}>
            Retry search
          </button>
        )}
      </div>
    )}

    {results.length > 0 && (
      <section aria-labelledby="providerResultsTitle">
        <div className="provider-results-head">
          <h3 id="providerResultsTitle">Choose a title to review</h3>
          <span>{results.length} results</span>
        </div>
        <ul className="provider-results" aria-label="TMDB search results">
          {results.map((result) => {
            const posterUrl = providerPosterUrl(result);
            return (
              <li
                key={`${result.reference.providerId}-${result.reference.externalId}`}
              >
                <button
                  className="provider-result"
                  type="button"
                  onClick={() => onReview(result)}
                  aria-label={`Review ${result.title}, ${result.category}`}
                >
                  <span className="provider-result-poster" aria-hidden="true">
                    {showRemoteImages && posterUrl ? (
                      // This intentionally bypasses Next Image optimization:
                      // the browser fetches the remote poster only after an
                      // explicit person-controlled consent action.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={posterUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span>{result.title.charAt(0)}</span>
                    )}
                  </span>
                  <span className="provider-result-copy">
                    <strong>{result.title}</strong>
                    <span>
                      {result.category}
                      {result.releaseDate ? ` · ${result.releaseDate}` : ''}
                    </span>
                    {result.description && <small>{result.description}</small>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    )}
    {nextCursor && searchState !== 'loading' && (
      <button className="ghost-btn" type="button" onClick={onLoadMore}>
        Show more results
      </button>
    )}
    {review && (
      <section
        className="provider-review"
        aria-labelledby="providerReviewTitle"
      >
        <span className="eyebrow">Ready to add</span>
        <h3 id="providerReviewTitle">{review.input.title}</h3>
        <p>
          {review.input.category}
          {review.input.description ? ` · ${review.input.description}` : ''}
        </p>
        <p className="provider-attribution">
          External source: {review.reference.providerId}:{' '}
          {review.reference.externalId}
        </p>
        <ul className="provider-attributions" aria-label="Source attribution">
          {review.attributions.map((attribution) => (
            <li
              key={[
                attribution.name,
                attribution.notice,
                attribution.url,
                attribution.licenseUrl,
              ].join('|')}
            >
              <strong>{attribution.name}</strong>
              {attribution.notice ? ` — ${attribution.notice}` : ''}
              {attribution.url && (
                <>
                  {' '}
                  <a
                    href={attribution.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Source details
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
        {review.imageReference && (
          <label className="provider-image-choice">
            <input
              type="checkbox"
              checked={useProviderImage}
              onChange={(event) =>
                onUseProviderImageChange(event.target.checked)
              }
            />
            <span>Use the provider image as this item’s remote cover</span>
            <small>
              Optional. This saves a remote reference; it is never downloaded or
              cached by the tracker.
            </small>
          </label>
        )}
        <button
          className="primary-btn"
          type="button"
          onClick={() => onAddToLibrary(review)}
        >
          Add {review.input.title} to library
        </button>
      </section>
    )}
  </section>
);

const CATALOG_LABELS: Record<string, string> = {
  film: 'Film e serie',
  series: 'Serie TV',
  'video-games': 'Videogiochi',
  podcasts: 'Podcast',
  'youtube-videos': 'Video su YouTube',
  music: 'Musica',
  anime: 'Anime',
  books: 'Libri',
};
const { catalogs: LOCAL_CATALOGS, errors: LOCAL_CATALOG_ERRORS } =
  loadLocalCatalogs({
    film: filmCatalog,
    series: seriesCatalog,
    'video-games': videoGamesCatalog,
    podcasts: podcastsCatalog,
    'youtube-videos': youtubeVideosCatalog,
    music: musicCatalog,
    anime: animeCatalog,
    books: booksCatalog,
  });

const LocalCatalogPanel = ({
  catalogs,
  activeCategory,
  addedRecordIds,
  query,
  onCategoryChange,
  onQueryChange,
  onAddToLibrary,
}: LocalCatalogPanelProps) => {
  const [page, setPage] = useState(1);
  const availableCategories = catalogs.map((catalog) => ({
    id: catalog.category,
    label: CATALOG_LABELS[catalog.category] ?? catalog.category,
    count: catalog.records.length,
  }));
  const results = searchLocalCatalogPage(
    activeCategory === 'all'
      ? catalogs
      : catalogs.filter((catalog) => catalog.category === activeCategory),
    query,
    page,
  );

  const updateQuery = (value: string) => {
    setPage(1);
    onQueryChange(value);
  };

  const updateCategory = (category: string) => {
    setPage(1);
    onCategoryChange(category);
  };

  return (
    <section
      className="provider-search-panel local-catalog-panel"
      aria-labelledby="localCatalogTitle"
    >
      <div className="provider-search-intro">
        <div>
          <span className="eyebrow">Catalogo locale</span>
          <h2 id="localCatalogTitle">Cerca senza connessione</h2>
          <p>
            I risultati sono inclusi nell’app. Aggiungi al tuo archivio solo ciò
            che scegli.
          </p>
        </div>
        <span className="provider-local-note">Nessuna richiesta esterna</span>
      </div>
      <label className="field-label" htmlFor="local-catalog-query">
        Cerca per titolo, persona, genere, anno o dettaglio
      </label>
      <input
        className="field-control"
        id="local-catalog-query"
        type="search"
        value={query}
        onChange={(event) => updateQuery(event.target.value)}
        placeholder="Hackers, Wachowski, documentario…"
        autoComplete="off"
      />
      <div
        className="local-catalog-categories"
        aria-label="Categorie del catalogo"
      >
        <button
          className={`filter-chip ${activeCategory === 'all' ? 'is-selected' : ''}`}
          type="button"
          onClick={() => updateCategory('all')}
        >
          Tutte{' '}
          <span>
            {catalogs.reduce(
              (total, catalog) => total + catalog.records.length,
              0,
            )}
          </span>
        </button>
        {availableCategories.map((category) => (
          <button
            key={category.id}
            className={`filter-chip ${activeCategory === category.id ? 'is-selected' : ''}`}
            type="button"
            onClick={() => updateCategory(category.id)}
          >
            {category.label} <span>{category.count}</span>
          </button>
        ))}
      </div>
      {LOCAL_CATALOG_ERRORS.length > 0 ? (
        <p role="status">
          Alcuni cataloghi non sono disponibili. Puoi aggiungere titoli a mano.
        </p>
      ) : null}
      {results.total > 0 ? (
        <ul
          className="provider-results"
          aria-label="Risultati del catalogo locale"
        >
          {results.records.map((record) => (
            <li key={record.id}>
              <article className="provider-result local-catalog-result">
                <div className="provider-result-poster" aria-hidden="true">
                  {record.attributes.localCoverPath ? (
                    <Image
                      src={record.attributes.localCoverPath}
                      alt=""
                      width={389}
                      height={576}
                      sizes="(max-width: 680px) 50vw, 200px"
                    />
                  ) : (
                    <span>{record.title.charAt(0)}</span>
                  )}
                </div>
                <div className="provider-result-copy">
                  <strong title={record.title}>{record.title}</strong>
                  <span>
                    {record.category}
                    {record.year ? ` · ${record.year}` : ''}
                  </span>
                  <small>
                    {record.attributes.originalTitle ??
                      record.attributes.author ??
                      record.attributes.synopsis}
                  </small>
                  <span>{record.genres.join(', ')}</span>
                  <details className="local-catalog-details">
                    <summary>Dettagli e link</summary>
                    <p>
                      {record.attributes.director && (
                        <>Regia: {record.attributes.director}. </>
                      )}
                      {record.attributes.runtime && (
                        <>Durata: {record.attributes.runtime}.</>
                      )}
                    </p>
                    {record.attributes.synopsis && (
                      <p>{record.attributes.synopsis}</p>
                    )}
                    {[
                      { url: record.attributes.imdbUrl, label: 'Scheda IMDb' },
                      {
                        url: record.attributes.fanCommunityUrl,
                        label: 'Community fan',
                      },
                      {
                        url: record.attributes.merchandiseUrl,
                        label: 'Merchandising',
                      },
                    ]
                      .filter((link) => Boolean(link.url))
                      .map((link) => (
                        <p key={link.label}>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {link.label}
                          </a>
                        </p>
                      ))}
                  </details>
                  <button
                    className="mini-btn"
                    type="button"
                    onClick={() => onAddToLibrary(record)}
                    disabled={addedRecordIds.has(record.id)}
                  >
                    {addedRecordIds.has(record.id)
                      ? 'Già in libreria'
                      : 'Aggiungi alla libreria'}
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <p className="provider-status" role="status">
          Nessun risultato nel catalogo locale.
        </p>
      )}
      {results.pageCount > 1 ? (
        <nav className="pagination" aria-label="Pagine del catalogo locale">
          <button
            className="mini-btn"
            type="button"
            disabled={results.page === 1}
            onClick={() => setPage(results.page - 1)}
          >
            Precedente
          </button>
          <span className="pagination-status" aria-live="polite">
            Pagina {results.page} di {results.pageCount}
          </span>
          <button
            className="mini-btn"
            type="button"
            disabled={results.page === results.pageCount}
            onClick={() => setPage(results.page + 1)}
          >
            Successiva
          </button>
        </nav>
      ) : null}
    </section>
  );
};

const STATUS_LABEL: Record<string, string> = {
  planned: 'Planned',
  progress: 'In progress',
  completed: 'Completed',
  paused: 'Paused',
  dropped: 'Dropped',
};

const NAV_LABEL: Record<string, string> = {
  library: 'Library',
  discover: 'Discover',
  insights: 'Insights',
  profile: 'Profile',
  collections: 'Collections',
  history: 'History',
  import: 'Import',
  export: 'Export',
  settings: 'Settings',
};

const MOBILE_NAV_ITEMS = [
  { key: 'library', label: 'Library', Icon: LibraryBig },
  { key: 'discover', label: 'Discover', Icon: Compass },
  { key: 'insights', label: 'Insights', Icon: BarChart3 },
  { key: 'profile', label: 'Profile', Icon: UserRound },
  { key: 'settings', label: 'Settings', Icon: Settings },
] as const;

const ACTIVITY_OPTIONS = [
  { key: 'movies', label: 'Movies' },
  { key: 'series', label: 'Series' },
  { key: 'books', label: 'Books' },
  { key: 'manga', label: 'Manga' },
  { key: 'anime', label: 'Anime' },
  { key: 'games', label: 'Games' },
  { key: 'music', label: 'Music' },
  { key: 'podcasts', label: 'Podcasts' },
] as const;
const GENRE_OPTIONS = [
  'Action',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-fi',
];

const ROADMAP_URL =
  'https://github.com/ludovicobesana/open-personal-tracking/blob/main/ROADMAP.md';
const CHANGELOG_URL =
  'https://github.com/ludovicobesana/open-personal-tracking/blob/main/CHANGELOG.md';
const BUG_REPORT_URL =
  'https://github.com/ludovicobesana/open-personal-tracking/issues/new?template=bug_report.md';
const IMPORT_FEEDBACK_DURATION_MS: Record<ImportFeedback['kind'], number> = {
  success: 4_000,
  warning: 8_000,
  error: 12_000,
};
const IMPORT_FEEDBACK_EXIT_DURATION_MS = 180;

const bucketOf = (status: string) =>
  status === 'paused' || status === 'dropped' ? 'archived' : status;

const getPageTarget = (item: TrackedItem) => {
  return item.category === 'Book' && item.meta.endsWith('pages')
    ? Number(item.meta.split(' ')[0]) || null
    : null;
};

const displayStatus = (status: ItemStatus): TrackedItem['status'] =>
  status === 'in_progress' ? 'progress' : status;

const stringAttribute = (item: Item, key: string): string | undefined => {
  const value = item.attributes[key];
  return typeof value === 'string' ? value : undefined;
};

const listAttribute = (item: Item, key: string): string[] =>
  stringAttribute(item, key)
    ?.split(',')
    .map((value) => value.trim())
    .filter(Boolean) ?? [];

const imdbUrlFor = (item: Item): string | undefined => {
  const storedUrl = stringAttribute(item, 'imdbUrl');
  if (storedUrl) return storedUrl;

  const imdbId = item.externalIds.imdb;
  return imdbId && /^tt\d+$/i.test(imdbId)
    ? `https://www.imdb.com/title/${imdbId}/`
    : undefined;
};

const renderDescription = (description: string) =>
  description.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
    /^https?:\/\//.test(part) ? (
      <a key={`${part}-${index}`} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      part
    ),
  );

const orderedByPosition = <T extends { position?: number }>(items: T[]): T[] =>
  [...items].sort(
    (left, right) =>
      (left.position ?? Number.MAX_SAFE_INTEGER) -
      (right.position ?? Number.MAX_SAFE_INTEGER),
  );

const toSeriesSeasons = (item: Item): SeriesSeason[] =>
  orderedByPosition(item.subunits.filter((unit) => unit.kind === 'season')).map(
    (season, index) => ({
      id: season.id,
      number: season.position ?? index + 1,
      title: season.title,
      description: season.description,
      imageUrl: season.imageUrl,
      episodes: orderedByPosition(
        item.subunits.filter(
          (unit) => unit.parentId === season.id && unit.kind === 'episode',
        ),
      ).map((episode, episodeIndex) => ({
        id: episode.id,
        number: episode.position ?? episodeIndex + 1,
        title: episode.title,
        description: episode.description,
        imageUrl: episode.imageUrl,
        completed: episode.completed,
      })),
    }),
  );

const progressUnitLabel = (item: Item, amount?: number): string => {
  if (item.progress.unit !== 'subunits') return item.progress.unit;

  const count = amount ?? item.progress.target ?? item.progress.current;
  if (item.category === 'Series') {
    return count === 1 ? 'episode' : 'episodes';
  }
  return count === 1 ? 'tracked entry' : 'tracked entries';
};

const toTrackedItem = (
  item: Item,
  defaultPlaceholderCover: boolean,
): TrackedItem => {
  const target = item.progress.target;
  const hasAggregateEpisodeCount =
    item.category === 'Series' &&
    item.progress.unit === 'episodes' &&
    target === undefined &&
    item.subunits.length === 0;
  const value =
    target && target > 0
      ? Math.min(100, (item.progress.current / target) * 100)
      : item.progress.current;
  const status = displayStatus(item.status);

  return {
    id: item.id,
    title: item.title,
    category: item.category,
    jacket: stringAttribute(item, 'jacket') ?? '#8F6F2E',
    image: item.imageUrl ?? stringAttribute(item, 'localCoverPath') ?? '',
    usePlaceholderCover:
      typeof item.attributes.usePlaceholderCover === 'boolean'
        ? item.attributes.usePlaceholderCover
        : defaultPlaceholderCover,
    creator: stringAttribute(item, 'creator') ?? '—',
    status,
    meta:
      stringAttribute(item, 'meta') ??
      (target
        ? `${target} ${progressUnitLabel(item, target)}`
        : progressUnitLabel(item)),
    next:
      stringAttribute(item, 'next') ??
      (hasAggregateEpisodeCount
        ? `${item.progress.current} episodes watched`
        : status === 'completed'
          ? 'Finished'
          : `${Math.round(value)}% complete`),
    value,
    progressKind: hasAggregateEpisodeCount ? 'count' : 'percent',
    progressText: hasAggregateEpisodeCount
      ? `${item.progress.current} episodes watched`
      : `${Math.round(value)}% complete`,
    description: item.description ?? '',
    genres: listAttribute(item, 'imdbGenres'),
    imdbUrl: imdbUrlFor(item),
    fanCommunityUrl: stringAttribute(item, 'fanCommunityUrl'),
    merchandiseUrl: stringAttribute(item, 'merchandiseUrl'),
    tags: item.tags,
    rating: item.rating,
    seasons: item.category === 'Series' ? toSeriesSeasons(item) : undefined,
  };
};

const noSelection: TrackedItem = {
  id: '',
  title: 'Select an item',
  category: 'Library',
  jacket: '#8F6F2E',
  image: '',
  usePlaceholderCover: false,
  creator: '—',
  status: 'planned',
  meta: '—',
  next: 'Choose an item from your library',
  value: 0,
  progressKind: 'percent',
  progressText: '0% complete',
  description: 'Select an item to see its details.',
  genres: [],
  imdbUrl: undefined,
  fanCommunityUrl: undefined,
  merchandiseUrl: undefined,
  tags: [],
};

const toArchiveStatus = (status: string): ItemStatus =>
  status === 'progress' ? 'in_progress' : (status as ItemStatus);
const emptyItemForm = (): ItemForm => ({
  title: '',
  category: 'Book',
  status: 'planned',
  description: '',
  rating: '',
  notes: '',
  tags: '',
  collections: '',
  pageTarget: '',
  currentPage: '',
  seasons: [],
});
const draftId = (): string => crypto.randomUUID();
const emptyEpisodeDraft = (): SeriesDraftEpisode => ({
  id: draftId(),
  title: '',
  description: '',
  imageUrl: '',
  completed: false,
});
const emptySeasonDraft = (): SeriesDraftSeason => ({
  id: draftId(),
  title: '',
  description: '',
  imageUrl: '',
  episodes: [emptyEpisodeDraft()],
});
const optionalUrl = (value: string): string | undefined =>
  value.trim() || undefined;
const seriesSubunits = (seasons: SeriesDraftSeason[]): TrackingUnit[] =>
  seasons.flatMap((season, seasonIndex) => [
    {
      id: season.id,
      kind: 'season' as const,
      title: season.title.trim(),
      description: season.description.trim() || undefined,
      imageUrl: optionalUrl(season.imageUrl),
      position: seasonIndex + 1,
      completed: false,
      watchCount: 0,
    },
    ...season.episodes.map((episode, episodeIndex) => ({
      id: episode.id,
      kind: 'episode' as const,
      title: episode.title.trim(),
      description: episode.description.trim() || undefined,
      imageUrl: optionalUrl(episode.imageUrl),
      parentId: season.id,
      position: episodeIndex + 1,
      completed: episode.completed,
      watchCount: episode.completed ? 1 : 0,
    })),
  ]);
const listFromInput = (value: string): string[] =>
  Array.from(
    new Set(
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  );

export default function AppShellPage() {
  const [activeNav, setActiveNav] = useState('library');
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [libraryPage, setLibraryPage] = useState(1);
  const [librarySort, setLibrarySort] = useState('default');
  const [historyPage, setHistoryPage] = useState(1);
  const [isViewingFullHistory, setIsViewingFullHistory] = useState(false);
  const [searchSubmission, setSearchSubmission] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newItem, setNewItem] = useState<ItemForm>(emptyItemForm);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [ratingBadInput, setRatingBadInput] = useState(false);
  const [drawerSaveError, setDrawerSaveError] = useState<string | null>(null);
  const [providerQuery, setProviderQuery] = useState('');
  const [localCatalogQuery, setLocalCatalogQuery] = useState('');
  const [localCatalogCategory, setLocalCatalogCategory] = useState('film');
  const [localCatalogFeedback, setLocalCatalogFeedback] = useState<
    string | null
  >(null);
  const [providerResults, setProviderResults] = useState<
    Array<ProviderSearchResult>
  >([]);
  const [providerNextCursor, setProviderNextCursor] = useState<string>();
  const [providerSearchState, setProviderSearchState] =
    useState<ProviderSearchState>('idle');
  const [providerError, setProviderError] = useState<ProviderError | null>(
    null,
  );
  const [providerReview, setProviderReview] =
    useState<ProviderDiscoveryReview | null>(null);
  const [useProviderImage, setUseProviderImage] = useState(false);
  const [showProviderImages, setShowProviderImages] = useState(false);
  const ratingInput = useRef<HTMLInputElement>(null);
  const drawerForm = useRef<HTMLFormElement>(null);
  const providerRequest = useRef<AbortController | null>(null);
  const providerRequestRevision = useRef(0);
  const configuredProvider = useMemo(createConfiguredProviderDiscovery, []);
  const drawerErrors = validationAttempted
    ? validateItemForm(newItem, ratingBadInput)
    : {};
  const resetDrawerFeedback = () => {
    setValidationAttempted(false);
    setRatingBadInput(false);
    setDrawerSaveError(null);
  };
  const resetProviderDiscovery = () => {
    providerRequest.current?.abort();
    providerRequest.current = null;
    providerRequestRevision.current += 1;
    setProviderQuery('');
    setProviderResults([]);
    setProviderNextCursor(undefined);
    setProviderSearchState('idle');
    setProviderError(null);
    setProviderReview(null);
    setUseProviderImage(false);
    setShowProviderImages(false);
  };

  useEffect(
    () => () => {
      providerRequest.current?.abort();
    },
    [],
  );
  const fieldErrorProps = (id: string) => ({
    'aria-invalid': drawerErrors[id] ? true : undefined,
    'aria-describedby': drawerErrors[id] ? `${id}-error` : undefined,
  });
  const fieldError = (id: string) =>
    drawerErrors[id] ? (
      <p className="field-error" id={`${id}-error`}>
        {drawerErrors[id]}
      </p>
    ) : null;
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<'dark' | 'light' | 'auto'>('dark');
  const [newItemUsesPlaceholderCover, setNewItemUsesPlaceholderCover] =
    useState(true);
  const [detailView, setDetailView] = useState<'summary' | 'expanded'>(
    'summary',
  );
  const [selectedEpisode, setSelectedEpisode] =
    useState<EpisodeSelection | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [archive, setArchive] = useState<ArchiveSnapshot | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [tvTimePreview, setTvTimePreview] =
    useState<TvTimeImportPreview | null>(null);
  const [tvTimeDuplicateResolution, setTvTimeDuplicateResolution] =
    useState<TvTimeDuplicateResolution>('skip');
  const [tvTimeImportFeedback, setTvTimeImportFeedback] =
    useState<ImportFeedback | null>(null);
  const [isTvTimeImportFeedbackExiting, setIsTvTimeImportFeedbackExiting] =
    useState(false);
  const [isTvTimeImporting, setIsTvTimeImporting] = useState(false);
  const [imdbPreview, setImdbPreview] = useState<ImdbImportPreview | null>(
    null,
  );
  const [imdbDuplicateResolution, setImdbDuplicateResolution] =
    useState<ImdbDuplicateResolution>('skip');
  const [isImdbImporting, setIsImdbImporting] = useState(false);
  const application = useRef<ArchiveApplication | null>(null);
  const mainPanel = useRef<HTMLElement | null>(null);
  const restoreInput = useRef<HTMLInputElement | null>(null);
  const tvTimeInput = useRef<HTMLInputElement | null>(null);
  const imdbInput = useRef<HTMLInputElement | null>(null);
  const globalSearchInput = useRef<HTMLInputElement | null>(null);
  const libraryHeading = useRef<HTMLHeadingElement | null>(null);
  const preferenceSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const preferenceSaveRevision = useRef(0);

  useEffect(() => {
    if (searchSubmission > 0) libraryHeading.current?.focus();
  }, [searchSubmission]);

  useEffect(() => {
    let isCurrent = true;
    const loadArchive = async () => {
      try {
        application.current = createLocalArchiveApplication();
        const loaded = await loadLocalArchive(application.current);
        if (!isCurrent) return;
        setArchive(loaded);
        setOnboardingOpen(!loaded.preferences.onboardingCompleted);
      } catch (error) {
        if (isCurrent) {
          setStorageError(
            error instanceof Error
              ? error.message
              : 'Could not load your local archive',
          );
        }
      }
    };

    void loadArchive();
    return () => {
      isCurrent = false;
    };
  }, []);

  const showTvTimeImportFeedback = (feedback: ImportFeedback) => {
    setIsTvTimeImportFeedbackExiting(false);
    setTvTimeImportFeedback(feedback);
  };

  const dismissTvTimeImportFeedback = () => {
    setIsTvTimeImportFeedbackExiting(true);
  };

  useEffect(() => {
    if (!tvTimeImportFeedback || isTvTimeImporting) return;

    const timeout = window.setTimeout(
      dismissTvTimeImportFeedback,
      IMPORT_FEEDBACK_DURATION_MS[tvTimeImportFeedback.kind],
    );
    return () => window.clearTimeout(timeout);
  }, [isTvTimeImporting, tvTimeImportFeedback]);

  useEffect(() => {
    if (!tvTimeImportFeedback || !isTvTimeImportFeedbackExiting) return;

    const timeout = window.setTimeout(() => {
      setTvTimeImportFeedback(null);
      setIsTvTimeImportFeedbackExiting(false);
    }, IMPORT_FEEDBACK_EXIT_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [isTvTimeImportFeedbackExiting, tvTimeImportFeedback]);

  const preferences = archive?.preferences ?? UserPreferencesSchema.parse({});
  const coverBackground = (
    image: string | undefined,
    usePlaceholder: boolean,
    overlay: string,
  ) => {
    const cover = getCoverImage(image);
    if (cover) return `${overlay}, url('${cover}')`;
    return usePlaceholder ? overlay : undefined;
  };

  const savePreferences = (next: UserPreferences): Promise<void> => {
    if (!archive || !application.current) return Promise.resolve();
    const archiveApplication = application.current;
    const previous = archive;
    const revision = ++preferenceSaveRevision.current;
    setArchive({ ...archive, preferences: next });

    const persist = async () => {
      try {
        const persisted = await archiveApplication.updatePreferences(
          archive,
          next,
        );
        if (revision === preferenceSaveRevision.current) {
          setArchive(persisted);
        }
      } catch (error) {
        if (revision === preferenceSaveRevision.current) {
          setArchive(previous);
          setOperationError(
            error instanceof Error
              ? error.message
              : 'Could not save your preferences',
          );
        }
      }
    };

    preferenceSaveQueue.current = preferenceSaveQueue.current.then(
      persist,
      persist,
    );
    return preferenceSaveQueue.current;
  };

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (mode: 'dark' | 'light' | 'auto') => {
      const normalizedMode = mode || 'dark';
      const actualTheme =
        normalizedMode === 'auto'
          ? window.matchMedia('(prefers-color-scheme: light)').matches
            ? 'light'
            : 'dark'
          : normalizedMode;

      root.setAttribute('data-theme', actualTheme);
      document.querySelectorAll('[data-theme-option]').forEach((button) => {
        button.classList.toggle(
          'is-active',
          button.getAttribute('data-theme-option') === normalizedMode,
        );
      });
    };

    applyTheme(themeMode);
    const colorSchemeMatcher = window.matchMedia(
      '(prefers-color-scheme: light)',
    );
    const handleChange = () => {
      if (themeMode === 'auto') {
        applyTheme('auto');
      }
    };

    if (colorSchemeMatcher.addEventListener) {
      colorSchemeMatcher.addEventListener('change', handleChange);
    } else if (colorSchemeMatcher.addListener) {
      colorSchemeMatcher.addListener(handleChange);
    }

    return () => {
      if (colorSchemeMatcher.removeEventListener) {
        colorSchemeMatcher.removeEventListener('change', handleChange);
      } else if (colorSchemeMatcher.removeListener) {
        colorSchemeMatcher.removeListener(handleChange);
      }
    };
  }, [themeMode]);

  const getItemProgress = (item: TrackedItem) => item.value;

  const items = useMemo(
    () =>
      archive?.items.map((item) =>
        toTrackedItem(item, preferences.placeholderCovers),
      ) ?? [],
    [archive, preferences.placeholderCovers],
  );
  const localCatalogRecordIds = useMemo(
    () =>
      new Set(
        archive?.items
          .map((item) => item.attributes.localCatalogId)
          .filter((id): id is string => typeof id === 'string') ?? [],
      ),
    [archive],
  );
  const selectedItem =
    items.find((item) => item.id === selectedId) ?? noSelection;
  const selectedDomainItem =
    archive?.items.find((item) => item.id === selectedId) ?? null;
  const hasSelectedItem = selectedDomainItem !== null;
  const canCompleteSelected =
    selectedDomainItem !== null && canCompleteItem(selectedDomainItem);
  const selectedSeasons =
    selectedItem.category === 'Series' ? (selectedItem.seasons ?? []) : [];
  const selectedEpisodes = selectedSeasons.flatMap((season) =>
    season.episodes.map((episode) => ({
      ...episode,
      seasonNumber: season.number,
    })),
  );
  const selectedEpisodeDetail = selectedEpisode
    ? (() => {
        const season = selectedSeasons.find(
          (entry) => entry.number === selectedEpisode.seasonNumber,
        );
        const episode = season?.episodes.find(
          (entry) => entry.number === selectedEpisode.episodeNumber,
        );
        return season && episode ? { season, episode } : null;
      })()
    : null;
  const selectedCompletedEpisodes = selectedEpisodes.filter(
    (episode) => episode.completed,
  ).length;
  const selectedProgress = getItemProgress(selectedItem);
  const selectedProgressPercent = Math.round(selectedProgress);
  const selectedPageTarget = getPageTarget(selectedItem);
  const selectedPageCurrent = selectedPageTarget
    ? Math.round((selectedProgress / 100) * selectedPageTarget)
    : null;
  const selectedProgressLabel = selectedPageTarget
    ? `Page ${selectedPageCurrent} of ${selectedPageTarget}`
    : selectedEpisodes.length > 0
      ? `${selectedCompletedEpisodes} of ${selectedEpisodes.length} episodes completed`
      : selectedItem.progressKind === 'count'
        ? selectedItem.progressText
        : selectedItem.next;

  useEffect(() => {
    setSelectedId((current) =>
      items.some((item) => item.id === current) ? current : null,
    );
  }, [items]);

  useEffect(() => {
    if (detailView !== 'expanded' && !selectedEpisode) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (selectedEpisode) {
        setSelectedEpisode(null);
      } else {
        setDetailView('summary');
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [detailView, selectedEpisode]);

  const handleEditSelected = () => {
    if (!hasSelectedItem) return;
    const seasons = selectedDomainItem
      ? toSeriesSeasons(selectedDomainItem).map((season) => ({
          id: season.id,
          title: season.title,
          description: season.description ?? '',
          imageUrl: season.imageUrl ?? '',
          episodes: season.episodes.map((episode) => ({
            id: episode.id,
            title: episode.title,
            description: episode.description ?? '',
            imageUrl: episode.imageUrl ?? '',
            completed: episode.completed,
          })),
        }))
      : [];
    setNewItem({
      title: selectedItem.title,
      category: selectedItem.category,
      status: selectedItem.status,
      description: selectedItem.description,
      rating: selectedItem.rating?.toString() ?? '',
      notes: selectedDomainItem?.notes.join('\n') ?? '',
      tags: selectedItem.tags.join(', '),
      collections: selectedDomainItem?.collections.join(', ') ?? '',
      pageTarget:
        selectedDomainItem?.progress.unit === 'pages'
          ? (selectedDomainItem.progress.target?.toString() ?? '')
          : '',
      currentPage:
        selectedDomainItem?.progress.unit === 'pages' &&
        selectedDomainItem.progress.target
          ? selectedDomainItem.progress.current.toString()
          : '',
      seasons,
    });
    resetDrawerFeedback();
    resetProviderDiscovery();
    setEditingItemId(selectedItem.id);
    setNewItemUsesPlaceholderCover(selectedItem.usePlaceholderCover);
    setDetailView('summary');
    setDrawerOpen(true);
  };

  const openNewItemDrawer = () => {
    resetDrawerFeedback();
    resetProviderDiscovery();
    setEditingItemId(null);
    setNewItem(emptyItemForm());
    setNewItemUsesPlaceholderCover(preferences.placeholderCovers);
    setDrawerOpen(true);
  };

  const openProviderItemDrawer = (review: ProviderDiscoveryReview) => {
    resetDrawerFeedback();
    setEditingItemId(null);
    setNewItem({
      ...emptyItemForm(),
      title: review.input.title,
      category: review.input.category,
      description: review.input.description ?? '',
    });
    setNewItemUsesPlaceholderCover(preferences.placeholderCovers);
    setDrawerOpen(true);
  };

  const closeItemDrawer = () => {
    resetDrawerFeedback();
    resetProviderDiscovery();
    setDrawerOpen(false);
    setEditingItemId(null);
  };

  const addLocalCatalogRecord = async (record: CatalogRecord) => {
    if (!archive || !application.current) return;
    const existing = archive.items.find(
      (item) => item.attributes.localCatalogId === record.id,
    );
    if (existing) {
      setLocalCatalogFeedback(`${record.title} è già nella tua libreria.`);
      return;
    }

    try {
      const next = await application.current.createItem(
        archive,
        catalogRecordToItemInput(record, preferences.placeholderCovers),
      );
      const added = next.items.at(-1);
      setArchive(next);
      setSelectedId(added?.id ?? null);
      setLocalCatalogFeedback(
        `${record.title} è stato aggiunto alla libreria.`,
      );
    } catch (error) {
      setOperationError(
        error instanceof Error
          ? error.message
          : 'Non è stato possibile aggiungere questo titolo.',
      );
    }
  };

  const updateDraftSeason = (
    seasonId: string,
    update: Partial<SeriesDraftSeason>,
  ) => {
    setNewItem((state) => ({
      ...state,
      seasons: state.seasons.map((season) =>
        season.id === seasonId ? { ...season, ...update } : season,
      ),
    }));
  };

  const updateDraftEpisode = (
    seasonId: string,
    episodeId: string,
    update: Partial<SeriesDraftEpisode>,
  ) => {
    setNewItem((state) => ({
      ...state,
      seasons: state.seasons.map((season) =>
        season.id === seasonId
          ? {
              ...season,
              episodes: season.episodes.map((episode) =>
                episode.id === episodeId ? { ...episode, ...update } : episode,
              ),
            }
          : season,
      ),
    }));
  };

  const addDraftSeason = () => {
    setNewItem((state) => ({
      ...state,
      seasons: [...state.seasons, emptySeasonDraft()],
    }));
  };

  const removeDraftSeason = (seasonId: string) => {
    setNewItem((state) => ({
      ...state,
      seasons: state.seasons.filter((season) => season.id !== seasonId),
    }));
  };

  const addDraftEpisode = (seasonId: string) => {
    setNewItem((state) => ({
      ...state,
      seasons: state.seasons.map((season) =>
        season.id === seasonId
          ? { ...season, episodes: [...season.episodes, emptyEpisodeDraft()] }
          : season,
      ),
    }));
  };

  const removeDraftEpisode = (seasonId: string, episodeId: string) => {
    setNewItem((state) => ({
      ...state,
      seasons: state.seasons.map((season) =>
        season.id === seasonId
          ? {
              ...season,
              episodes: season.episodes.filter(
                (episode) => episode.id !== episodeId,
              ),
            }
          : season,
      ),
    }));
  };

  const handleReportBug = () => {
    if (typeof window !== 'undefined') {
      window.open(BUG_REPORT_URL, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDeleteSelected = async () => {
    if (!archive || !application.current || !selectedDomainItem) return;
    if (
      !window.confirm(
        `Delete “${selectedDomainItem.title}” from your local archive? This cannot be undone without a backup.`,
      )
    ) {
      return;
    }

    try {
      setArchive(
        await application.current.deleteItem(archive, selectedDomainItem.id),
      );
      setDetailView('summary');
      setSelectedId(null);
    } catch (error) {
      setOperationError(
        error instanceof Error ? error.message : 'Could not delete your item',
      );
    }
  };

  const handleCompleteSelected = async () => {
    if (!archive || !application.current || !selectedDomainItem) return;
    if (!canCompleteItem(selectedDomainItem)) return;
    if (!window.confirm('Mark as complete and finish progress?')) return;
    try {
      setArchive(
        await application.current.completeItem(archive, selectedDomainItem.id),
      );
      setOperationError(null);
    } catch (error) {
      setOperationError(
        error instanceof Error ? error.message : 'Could not complete your item',
      );
    }
  };

  const handleProgressChange = async (value: number) => {
    if (!archive || !application.current || !selectedDomainItem) return;
    const target = selectedDomainItem.progress.target ?? 100;
    try {
      setArchive(
        await application.current.updateProgress(
          archive,
          selectedDomainItem.id,
          {
            ...selectedDomainItem.progress,
            current: (value / 100) * target,
            target,
          },
        ),
      );
    } catch (error) {
      setOperationError(
        error instanceof Error ? error.message : 'Could not update progress',
      );
    }
  };

  const handleExportBackup = () => {
    if (!archive || !application.current) return;

    try {
      const backup = application.current.exportBackup(archive);
      const file = new Blob([backup], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const download = document.createElement('a');
      download.href = url;
      download.download = `open-personal-tracking-backup-${archive.exportedAt.slice(0, 10)}.json`;
      document.body.append(download);
      download.click();
      download.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setOperationError(null);
      setBackupStatus(
        'Backup downloaded. Keep this file somewhere you control.',
      );
    } catch (error) {
      setOperationError(
        error instanceof Error
          ? `Could not export your backup: ${error.message}`
          : 'Could not export your backup',
      );
    }
  };

  const handleRestoreBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !application.current) return;

    try {
      const prepared = application.current.prepareRestore(await file.text());
      const itemLabel = prepared.items.length === 1 ? 'item' : 'items';
      if (
        !window.confirm(
          `Restore ${prepared.items.length} ${itemLabel} from “${file.name}”? This replaces the current local archive. Export a backup first if you need to keep the current data.`,
        )
      ) {
        return;
      }

      const restored = await application.current.restoreBackup(prepared);
      setArchive(restored);
      setSelectedId(null);
      setDetailView('summary');
      setSelectedEpisode(null);
      setOperationError(null);
      setBackupStatus(
        `Restored ${restored.items.length} ${restored.items.length === 1 ? 'item' : 'items'} from ${file.name}.`,
      );
    } catch (error) {
      setOperationError(
        error instanceof Error
          ? `Could not restore this backup. Your current local archive was not changed: ${error.message}`
          : 'Could not restore this backup. Your current local archive was not changed.',
      );
    }
  };

  const handleTvTimeFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0 || !archive) return;

    try {
      const preview = previewTvTimeImport(
        (
          await Promise.all(
            files.map(async (file) =>
              file.name.toLowerCase().endsWith('.zip')
                ? extractTvTimeCsvFilesFromZip(
                    new Uint8Array(await file.arrayBuffer()),
                  )
                : [{ name: file.name, text: await file.text() }],
            ),
          )
        ).flat(),
        archive,
      );
      setTvTimePreview(preview);
      setTvTimeDuplicateResolution('skip');
      setOperationError(null);
      setBackupStatus(null);
      setTvTimeImportFeedback(null);
      setIsTvTimeImportFeedbackExiting(false);
    } catch (error) {
      setTvTimePreview(null);
      showTvTimeImportFeedback({
        kind: 'error',
        title: 'TV Time import could not start',
        message:
          error instanceof Error
            ? `Your local archive was not changed: ${error.message}`
            : 'Your local archive was not changed.',
      });
    }
  };

  const handleTvTimeImport = async () => {
    if (!archive || !application.current || !tvTimePreview || isTvTimeImporting)
      return;

    setIsTvTimeImporting(true);
    showTvTimeImportFeedback({
      kind: 'warning',
      title: 'Importing TV Time data',
      message: 'Your archive is being validated before local data is updated.',
    });
    try {
      const prepared = applyTvTimeImport(
        archive,
        tvTimePreview,
        tvTimeDuplicateResolution,
      );
      const restored = await application.current.restoreBackup(prepared);
      const importedCount =
        tvTimePreview.items.length -
        (tvTimeDuplicateResolution === 'skip'
          ? tvTimePreview.conflicts.length
          : 0);
      setArchive(restored);
      setTvTimePreview(null);
      setOperationError(null);
      setBackupStatus(null);
      showTvTimeImportFeedback({
        kind: importedCount > 0 ? 'success' : 'warning',
        title:
          importedCount > 0
            ? 'TV Time import complete'
            : 'No TV Time items were imported',
        message:
          importedCount > 0
            ? `${importedCount} ${importedCount === 1 ? 'item was' : 'items were'} saved to this device.`
            : 'Matching items were skipped, so your local archive was not changed.',
      });
    } catch (error) {
      showTvTimeImportFeedback({
        kind: 'error',
        title: 'TV Time import failed',
        message:
          error instanceof Error
            ? `Your local archive was not changed: ${error.message}`
            : 'Your local archive was not changed.',
      });
    } finally {
      setIsTvTimeImporting(false);
    }
  };

  const handleImdbFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !archive) return;
    try {
      const preview = previewImdbImport(
        { name: file.name, text: await file.text() },
        archive,
      );
      setImdbPreview(preview);
      setImdbDuplicateResolution('skip');
      setOperationError(null);
      setBackupStatus(null);
      setTvTimeImportFeedback(null);
      setIsTvTimeImportFeedbackExiting(false);
    } catch (error) {
      setImdbPreview(null);
      showTvTimeImportFeedback({
        kind: 'error',
        title: 'IMDb import could not start',
        message:
          error instanceof Error
            ? `Your local archive was not changed: ${error.message}`
            : 'Your local archive was not changed.',
      });
    }
  };

  const handleImdbImport = async () => {
    if (!archive || !application.current || !imdbPreview || isImdbImporting)
      return;
    setIsImdbImporting(true);
    showTvTimeImportFeedback({
      kind: 'warning',
      title: 'Importing IMDb data',
      message: 'Your archive is being validated before local data is updated.',
    });
    try {
      const prepared = applyImdbImport(
        archive,
        imdbPreview,
        imdbDuplicateResolution,
      );
      const restored = await application.current.restoreBackup(prepared);
      const importedCount =
        imdbPreview.items.length -
        (imdbDuplicateResolution === 'skip' ? imdbPreview.conflicts.length : 0);
      setArchive(restored);
      setImdbPreview(null);
      showTvTimeImportFeedback({
        kind: importedCount > 0 ? 'success' : 'warning',
        title:
          importedCount > 0
            ? 'IMDb import complete'
            : 'No IMDb items were imported',
        message:
          importedCount > 0
            ? `${importedCount} ${importedCount === 1 ? 'item was' : 'items were'} saved to this device.`
            : 'Matching items were skipped, so your local archive was not changed.',
      });
    } catch (error) {
      showTvTimeImportFeedback({
        kind: 'error',
        title: 'IMDb import failed',
        message:
          error instanceof Error
            ? `Your local archive was not changed: ${error.message}`
            : 'Your local archive was not changed.',
      });
    } finally {
      setIsImdbImporting(false);
    }
  };

  const recordEpisodeWatch = async (episodeId: string) => {
    if (!archive || !application.current || !selectedDomainItem) return;

    try {
      setArchive(
        await application.current.watchSubunit(
          archive,
          selectedDomainItem.id,
          episodeId,
        ),
      );
    } catch (error) {
      setOperationError(
        error instanceof Error
          ? error.message
          : 'Could not record this episode watch',
      );
    }
  };

  const visibleItems = useMemo(() => {
    if (!archive) return [];
    const matches = filterItems(archive.items, {
      category: activeCategory === 'all' ? undefined : [activeCategory],
      query,
    });
    const ordered = [...matches];
    if (librarySort === 'title') {
      ordered.sort(
        (left, right) =>
          left.title.localeCompare(right.title) ||
          left.id.localeCompare(right.id),
      );
    } else if (librarySort === 'updated') {
      ordered.sort(
        (left, right) =>
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt) ||
          left.id.localeCompare(right.id),
      );
    }
    return ordered.map((item) =>
      toTrackedItem(item, preferences.placeholderCovers),
    );
  }, [
    activeCategory,
    archive,
    preferences.placeholderCovers,
    query,
    librarySort,
  ]);

  const continuingItems = visibleItems.filter(
    (item) => item.status === 'progress',
  );
  const libraryPageCount = getPageCount(visibleItems.length, LIBRARY_PAGE_SIZE);
  const currentLibraryPage = clampPage(
    libraryPage,
    visibleItems.length,
    LIBRARY_PAGE_SIZE,
  );
  const paginatedVisibleItems = useMemo(
    () => paginate(visibleItems, currentLibraryPage, LIBRARY_PAGE_SIZE),
    [visibleItems, currentLibraryPage],
  );

  const upNextItems = continuingItems.slice(0, LIBRARY_PAGE_SIZE);
  const recentItems = useMemo(
    () =>
      [...(archive?.items ?? [])]
        .sort(
          (left, right) =>
            Date.parse(right.updatedAt) - Date.parse(left.updatedAt) ||
            left.id.localeCompare(right.id),
        )
        .slice(0, 5),
    [archive],
  );
  const timeline = useMemo(
    () => getHistoryTimeline(archive?.history ?? []),
    [archive],
  );
  const historyPageCount = getPageCount(timeline.length, HISTORY_PAGE_SIZE);
  const currentHistoryPage = clampPage(
    historyPage,
    timeline.length,
    HISTORY_PAGE_SIZE,
  );
  const paginatedHistory = paginate(
    timeline,
    currentHistoryPage,
    HISTORY_PAGE_SIZE,
  );
  const insights = useMemo(
    () =>
      calculateArchiveInsights(archive?.items ?? [], archive?.history ?? []),
    [archive],
  );
  const isLibrary = activeNav === 'library';

  useEffect(() => {
    if (libraryPage !== currentLibraryPage) {
      setLibraryPage(currentLibraryPage);
    }
  }, [currentLibraryPage, libraryPage]);

  useEffect(() => {
    if (historyPage !== currentHistoryPage) {
      setHistoryPage(currentHistoryPage);
    }
  }, [currentHistoryPage, historyPage]);

  const updateLibraryQuery = (nextQuery: string) => {
    setQuery(nextQuery);
    setLibraryPage(1);
  };

  const updateLibraryCategory = (category: string) => {
    setActiveCategory(category);
    setLibraryPage(1);
  };

  const openItemDetails = (itemId: string) => {
    setSelectedId(itemId);

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    mainPanel.current?.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const cancelProviderSearch = () => {
    if (!providerRequest.current) return;
    providerRequest.current.abort();
    providerRequest.current = null;
    providerRequestRevision.current += 1;
    setProviderSearchState('cancelled');
  };

  const searchProvider = async (cursor?: string) => {
    const text = providerQuery.trim();
    if (!text) {
      setProviderError(
        new ProviderError(
          configuredProvider?.id ?? 'provider',
          'search',
          'invalid_request',
          false,
        ),
      );
      setProviderSearchState('error');
      return;
    }
    if (!configuredProvider) {
      setProviderError(
        new ProviderError('provider', 'search', 'unauthorized', false),
      );
      setProviderSearchState('error');
      return;
    }

    providerRequest.current?.abort();
    const controller = new AbortController();
    providerRequest.current = controller;
    const revision = ++providerRequestRevision.current;
    setProviderSearchState('loading');
    setProviderError(null);
    if (!cursor) {
      setProviderResults([]);
      setProviderNextCursor(undefined);
      setProviderReview(null);
      setUseProviderImage(false);
    }

    const outcome = await configuredProvider.discovery.search({
      text,
      categories: ['Film', 'Series'],
      limit: 20,
      cursor,
      signal: controller.signal,
    });
    if (revision !== providerRequestRevision.current) return;
    if (!outcome.ok) {
      if (controller.signal.aborted) return;
      setProviderError(outcome.error);
      setProviderSearchState('error');
      return;
    }

    setProviderResults((current) =>
      cursor ? [...current, ...outcome.value.results] : outcome.value.results,
    );
    setProviderNextCursor(outcome.value.nextCursor);
    setProviderSearchState(
      cursor || outcome.value.results.length > 0 ? 'results' : 'empty',
    );
  };

  const reviewProviderResult = async (result: ProviderSearchResult) => {
    if (!configuredProvider) return;
    providerRequest.current?.abort();
    const controller = new AbortController();
    providerRequest.current = controller;
    const revision = ++providerRequestRevision.current;
    setProviderSearchState('loading');
    setProviderError(null);

    const outcome = await configuredProvider.discovery.getDetails(
      result.reference,
      { signal: controller.signal },
    );
    if (revision !== providerRequestRevision.current) return;
    if (!outcome.ok) {
      if (controller.signal.aborted) return;
      setProviderError(outcome.error);
      setProviderSearchState('error');
      return;
    }
    setProviderReview(configuredProvider.discovery.review(outcome.value));
    setUseProviderImage(false);
    setProviderSearchState('results');
  };

  const handleSaveDrawer = async () => {
    if (!archive || !application.current) return;
    const wasAddedFromProvider = !editingItemId && providerReview !== null;
    // Number inputs expose incomplete text (for example "e") as an empty
    // value. Read badInput before treating a blank rating as omitted.
    const badInput = ratingInput.current?.validity.badInput ?? false;
    const errors = validateItemForm(newItem, badInput);
    setRatingBadInput(badInput);
    setValidationAttempted(true);
    setDrawerSaveError(null);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      // Wait for the associated error text to render before moving focus.
      requestAnimationFrame(() => {
        const control = document.getElementById(firstInvalid);
        if (control && drawerForm.current?.contains(control)) control.focus();
      });
      return;
    }
    const rating = newItem.rating.trim() ? Number(newItem.rating) : undefined;
    const pageProgress =
      newItem.category === 'Book' && newItem.pageTarget.trim()
        ? {
            current: newItem.currentPage.trim()
              ? Number(newItem.currentPage)
              : newItem.status === 'completed'
                ? Number(newItem.pageTarget)
                : 0,
            target: Number(newItem.pageTarget),
            unit: 'pages',
          }
        : undefined;
    const subunits =
      newItem.category === 'Series' ? seriesSubunits(newItem.seasons) : [];

    try {
      const next = editingItemId
        ? await application.current.updateItem(archive, editingItemId, {
            title: newItem.title.trim(),
            category: newItem.category,
            type: newItem.category.toLowerCase(),
            status: toArchiveStatus(newItem.status),
            ...(pageProgress ? { progress: pageProgress } : {}),
            description: newItem.description.trim() || undefined,
            rating,
            notes: newItem.notes
              .split('\n')
              .map((note) => note.trim())
              .filter(Boolean),
            tags: listFromInput(newItem.tags),
            collections: listFromInput(newItem.collections),
            subunits,
            attributes: {
              ...selectedDomainItem?.attributes,
              usePlaceholderCover: newItemUsesPlaceholderCover,
            },
          })
        : await application.current.createItem(archive, {
            title: newItem.title.trim(),
            category: newItem.category,
            type: providerReview?.input.type ?? newItem.category.toLowerCase(),
            status: toArchiveStatus(newItem.status),
            progress: pageProgress ?? {
              current: newItem.status === 'completed' ? 100 : 0,
              target: 100,
              unit: 'percent',
            },
            description: newItem.description.trim() || undefined,
            rating,
            notes: newItem.notes
              .split('\n')
              .map((note) => note.trim())
              .filter(Boolean),
            tags: listFromInput(newItem.tags),
            collections: listFromInput(newItem.collections),
            subunits,
            attributes: {
              ...providerReview?.input.attributes,
              usePlaceholderCover: newItemUsesPlaceholderCover,
            },
            externalIds: providerReview?.input.externalIds,
            imageUrl:
              useProviderImage && providerReview?.imageReference
                ? providerReview.imageReference.url
                : undefined,
          });
      const savedItem = editingItemId ?? next.items.at(-1)?.id ?? null;
      setArchive(next);
      setSelectedId(savedItem);
      if (wasAddedFromProvider) {
        setActiveNav('library');
        updateLibraryQuery('');
      }
      setNewItem(emptyItemForm());
      resetProviderDiscovery();
      setEditingItemId(null);
      setDrawerOpen(false);
      resetDrawerFeedback();
    } catch (error) {
      setDrawerSaveError(
        error instanceof Error ? error.message : 'Could not save your item',
      );
    }
  };

  if (storageError) {
    return (
      <main className="screen-panel">
        <p className="empty-state" role="alert">
          Your local archive could not be opened: {storageError}
        </p>
      </main>
    );
  }

  if (!archive) {
    return (
      <main className="screen-panel">
        <p className="empty-state" aria-live="polite">
          Loading your local archive…
        </p>
      </main>
    );
  }

  return (
    <div
      className="app-shell"
      aria-label="Open personal tracking application shell"
    >
      <ConnectionStatus placement="mobile" />
      {tvTimeImportFeedback && (
        <aside
          className={`connection-status connection-status--expanded ${
            tvTimeImportFeedback.kind === 'success'
              ? 'is-online'
              : tvTimeImportFeedback.kind === 'error'
                ? 'is-offline'
                : 'is-warning'
          } ${isTvTimeImportFeedbackExiting ? 'is-dismissing' : ''}`}
          role={tvTimeImportFeedback.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {tvTimeImportFeedback.kind === 'success' ? (
            <CircleCheck aria-hidden="true" />
          ) : (
            <CircleAlert aria-hidden="true" />
          )}
          <div>
            <strong>{tvTimeImportFeedback.title}</strong>
            <span>{tvTimeImportFeedback.message}</span>
          </div>
          <button
            className="connection-status-dismiss"
            type="button"
            onClick={dismissTvTimeImportFeedback}
            aria-label="Dismiss import notification"
          >
            <X aria-hidden="true" />
          </button>
        </aside>
      )}
      <aside className="sidebar" aria-label="Navigation sidebar">
        <a
          href="#"
          className="brand wordmark"
          aria-label="Open personal tracking home"
        >
          <span>open</span>
          <span className="dot">·</span>
          <span>personal</span>
          <span className="dot">·</span>
          <span>tracking</span>
        </a>

        <nav className="nav-group" aria-label="Primary navigation">
          <div className="nav-group-label">Main</div>

          <button
            type="button"
            className={`nav-item ${activeNav === 'library' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('library')}
          >
            <span>
              <span className="nav-icon">
                <LibraryBig size={15} aria-hidden="true" />
              </span>
              Library
            </span>
            <span className="pill">{items.length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'discover' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('discover')}
          >
            <span>
              <span className="nav-icon">
                <Compass size={15} aria-hidden="true" />
              </span>
              Discover
            </span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'insights' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('insights')}
          >
            <span>
              <span className="nav-icon">
                <BarChart3 size={15} aria-hidden="true" />
              </span>
              Insights
            </span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'profile' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('profile')}
          >
            <span>
              <span className="nav-icon">
                <UserRound size={15} aria-hidden="true" />
              </span>
              Profile
            </span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'collections' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('collections')}
          >
            <span>
              <span className="nav-icon">
                <FolderKanban size={15} aria-hidden="true" />
              </span>
              Collections
            </span>
            <span className="pill">{archive.collections.length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'history' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('history')}
          >
            <span>
              <span className="nav-icon">
                <History size={15} aria-hidden="true" />
              </span>
              History
            </span>
          </button>
        </nav>

        <nav className="nav-group" aria-label="Secondary navigation">
          <div className="nav-group-label">Manage</div>

          <button
            type="button"
            className="nav-item"
            onClick={() => setActiveNav('import')}
          >
            <span>
              <span className="nav-icon">
                <ArrowUpFromLine size={15} aria-hidden="true" />
              </span>
              Import
            </span>
          </button>

          <button
            type="button"
            className="nav-item"
            onClick={() => setActiveNav('export')}
          >
            <span>
              <span className="nav-icon">
                <ArrowDownToLine size={15} aria-hidden="true" />
              </span>
              Export
            </span>
          </button>

          <button
            type="button"
            className="nav-item"
            onClick={() => setActiveNav('settings')}
          >
            <span>
              <span className="nav-icon">
                <Settings size={15} aria-hidden="true" />
              </span>
              Settings
            </span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <ConnectionStatus placement="desktop" />
          <div className="sidebar-meta" aria-live="polite">
            <div className="status-block">
              <span>Local sync</span>
              <span className="status-dot" aria-label="Connected locally" />
            </div>
            <strong>Local archive</strong>
            <div>{items.length} items stored on this device</div>
          </div>
        </div>
      </aside>

      <main ref={mainPanel} className="main-panel">
        <header className="topbar">
          <h1 className="page-title">
            {activeNav === 'library'
              ? preferences.displayName
                ? `Hi, ${preferences.displayName}`
                : 'Library'
              : NAV_LABEL[activeNav]}
          </h1>

          <div className="topbar-actions">
            <form
              className="topbar-search"
              role="search"
              aria-label="Library search"
              onSubmit={(event) => {
                event.preventDefault();
                if (!query.trim()) return;
                setActiveCategory('all');
                setActiveNav('library');
                setSearchSubmission((submission) => submission + 1);
              }}
            >
              <input
                ref={globalSearchInput}
                aria-label="Search your library"
                type="search"
                value={query}
                onChange={(event) => updateLibraryQuery(event.target.value)}
                placeholder="Search items, authors, or tags…"
                autoComplete="off"
              />
              <button
                type="submit"
                className="search-submit-top"
                aria-label="Search library"
              >
                <Search size={18} aria-hidden="true" />
              </button>
              {query && (
                <button
                  type="button"
                  className="search-clear-top"
                  onClick={() => {
                    updateLibraryQuery('');
                    globalSearchInput.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  &times;
                </button>
              )}
            </form>
            <button
              className="primary-btn"
              type="button"
              onClick={openNewItemDrawer}
            >
              <Plus size={14} aria-hidden="true" />
              New item
            </button>
          </div>
        </header>

        <div className="main-scroll-area">
          {operationError && (
            <p className="empty-state" role="alert">
              {operationError}
            </p>
          )}

          {isLibrary ? (
            <div
              className={`content ${hasSelectedItem ? '' : 'content--without-details'}`}
              id="panelLibrary"
            >
              <section
                className="library-panel"
                aria-labelledby="library-panel-title"
              >
                <div className="panel-header">
                  <div className="panel-header-top">
                    <h2
                      id="library-panel-title"
                      className="panel-title"
                      ref={libraryHeading}
                      tabIndex={-1}
                    >
                      Your tracked items
                    </h2>
                    <span className="result-count" aria-live="polite">
                      {visibleItems.length} of {items.length} shown
                    </span>
                  </div>

                  <div className="panel-toolbar">
                    <label
                      className="search search-inline"
                      aria-label="Search your library"
                    >
                      <input
                        type="search"
                        value={query}
                        onChange={(event) =>
                          updateLibraryQuery(event.target.value)
                        }
                        placeholder="Search items, authors, tags…"
                        autoComplete="off"
                      />
                      {query && (
                        <button
                          type="button"
                          className="search-clear"
                          onClick={() => updateLibraryQuery('')}
                          aria-label="Clear search"
                        >
                          &times;
                        </button>
                      )}
                      <kbd className="search-kbd">/</kbd>
                    </label>

                    <div
                      className="panel-tools"
                      aria-label="Filter by category"
                    >
                      {['all', 'Book', 'Film', 'Series', 'Game'].map(
                        (category) => (
                          <button
                            key={category}
                            type="button"
                            className={`filter-chip ${activeCategory === category ? 'is-selected' : ''}`}
                            aria-pressed={activeCategory === category}
                            onClick={() => updateLibraryCategory(category)}
                          >
                            {category === 'all' ? 'All' : category}
                          </button>
                        ),
                      )}
                    </div>

                    <label className="field-label">
                      Sort
                      <select
                        className="setting-select"
                        value={librarySort}
                        onChange={(event) => {
                          setLibrarySort(event.target.value);
                          setLibraryPage(1);
                        }}
                      >
                        <option value="default">Default order</option>
                        <option value="title">Title A–Z</option>
                        <option value="updated">Recently updated</option>
                      </select>
                    </label>

                    {visibleItems.length > 0 && libraryPageCount > 1 && (
                      <LibraryPagination
                        className="pagination--toolbar"
                        currentPage={currentLibraryPage}
                        itemLabel="items"
                        pageCount={libraryPageCount}
                        totalItems={visibleItems.length}
                        onPageChange={setLibraryPage}
                      />
                    )}
                  </div>
                </div>

                <div
                  className="stats-grid"
                  aria-label="Library summary measurements"
                >
                  <div className="stat-card">
                    <span className="stat-label">Total</span>
                    <div className="stat-value">{items.length}</div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-label">In progress</span>
                    <div className="stat-value">
                      {
                        items.filter((item) => item.status === 'progress')
                          .length
                      }
                    </div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-label">Completed</span>
                    <div className="stat-value">
                      {
                        items.filter((item) => item.status === 'completed')
                          .length
                      }
                    </div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-label">Collections</span>
                    <div className="stat-value">
                      {archive.collections.length}
                    </div>
                  </div>
                </div>

                <div className="up-next" hidden={upNextItems.length === 0}>
                  <HorizontalCardRow label="Up next">
                    {upNextItems.map((item) => (
                      <div key={item.id} className="up-next-card">
                        <span
                          className="up-next-cover"
                          style={{
                            backgroundImage: coverBackground(
                              item.image,
                              item.usePlaceholderCover,
                              'linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.28))',
                            ),
                            backgroundColor: item.jacket,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          }}
                          aria-hidden="true"
                        />
                        <span className="up-next-info">
                          <span className="up-next-title">{item.title}</span>
                          <span className="up-next-next">{item.next}</span>
                        </span>
                      </div>
                    ))}
                  </HorizontalCardRow>
                </div>

                <section className="setting-card" aria-label="Recently updated">
                  <h3>Recently updated</h3>
                  {recentItems.length === 0 ? (
                    <p>Your local updates will appear here.</p>
                  ) : (
                    <div className="panel-tools">
                      {recentItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="ghost-btn"
                          onClick={() => openItemDetails(item.id)}
                        >
                          {item.title}
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {items.length === 0 && !query.trim() ? (
                  <section
                    className="empty-state"
                    aria-labelledby="empty-library-title"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      aria-hidden="true"
                    >
                      <rect x="4" y="3" width="16" height="18" rx="1.5" />
                      <path d="M8 8h8M8 12h8M8 16h4" />
                    </svg>
                    <h3 id="empty-library-title">Nothing tracked yet</h3>
                    <p>
                      Your library is empty. Add a book, film, series, or game.
                      Your tracking data stays in this browser.
                    </p>
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={openNewItemDrawer}
                    >
                      Add your first item
                    </button>
                  </section>
                ) : visibleItems.length === 0 ? (
                  <div className="empty-state">
                    <p role="status">
                      {query.trim()
                        ? `No items match “${query.trim()}”.`
                        : 'No items match your selected category.'}
                    </p>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => {
                        updateLibraryQuery('');
                        updateLibraryCategory('all');
                      }}
                    >
                      Clear search and filters
                    </button>
                  </div>
                ) : (
                  <div className="list" aria-label="Item list">
                    {GROUPS.map((group) => {
                      const totalGroupItems = visibleItems.filter(
                        (item) => bucketOf(item.status) === group.key,
                      );
                      const groupItems = paginatedVisibleItems.filter(
                        (item) => bucketOf(item.status) === group.key,
                      );
                      if (!groupItems.length) return null;

                      return (
                        <div key={group.key} className="item-group">
                          <div className="group-head">
                            <h3>{group.label}</h3>
                            <span className="n">
                              {totalGroupItems.length} total
                            </span>
                          </div>

                          {groupItems.map((item) => (
                            <article
                              key={item.id}
                              className={`item-row ${selectedId === item.id ? 'is-selected' : ''}`}
                              tabIndex={0}
                              onClick={() => openItemDetails(item.id)}
                              onKeyDown={(event) => {
                                if (
                                  event.key === 'Enter' ||
                                  event.key === ' '
                                ) {
                                  event.preventDefault();
                                  openItemDetails(item.id);
                                }
                              }}
                            >
                              <div
                                className="item-cover"
                                aria-hidden="true"
                                style={{
                                  backgroundImage: coverBackground(
                                    item.image,
                                    item.usePlaceholderCover,
                                    'linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.35))',
                                  ),
                                  backgroundColor: item.jacket,
                                  backgroundSize: 'cover',
                                  backgroundPosition: 'center',
                                }}
                              >
                                <span>{item.title.charAt(0)}</span>
                              </div>

                              <div className="item-main">
                                <div className="item-head">
                                  <h3 className="item-title">{item.title}</h3>
                                  <span className="tag">{item.category}</span>
                                  <span
                                    className={`status-chip status-${item.status}`}
                                  >
                                    {STATUS_LABEL[item.status]}
                                  </span>
                                </div>
                                <div className="item-meta">
                                  {item.creator !== '—' && (
                                    <span>{item.creator}</span>
                                  )}
                                  <span>{item.meta}</span>
                                </div>
                                <ItemTrackingSummary item={item} />
                                {item.imdbUrl && (
                                  <a
                                    className="imdb-source-link imdb-source-link--compact"
                                    href={item.imdbUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    Open on IMDb
                                  </a>
                                )}
                              </div>

                              <div className="item-right">
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openItemDetails(item.id);
                                  }}
                                >
                                  Open
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <aside
                className="detail-panel"
                aria-label="Selected item details"
                hidden={!hasSelectedItem}
              >
                <div className="detail-header">
                  <strong>Details</strong>
                  <div className="detail-actions">
                    {canCompleteSelected && (
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => void handleCompleteSelected()}
                      >
                        Mark as complete
                      </button>
                    )}
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => setDetailView('expanded')}
                      disabled={!hasSelectedItem}
                    >
                      Open page
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={handleEditSelected}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => void handleDeleteSelected()}
                      disabled={!hasSelectedItem}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="detail-body">
                  <div className="detail-hero">
                    <div
                      className="detail-cover"
                      aria-hidden="true"
                      style={{
                        backgroundImage: coverBackground(
                          selectedItem.image,
                          selectedItem.usePlaceholderCover,
                          'linear-gradient(180deg, rgba(24,27,22,0.08), rgba(24,27,22,0.4))',
                        ),
                        backgroundColor: selectedItem.jacket,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    />
                    <div className="detail-copy">
                      <h2 className="detail-title">{selectedItem.title}</h2>
                      <div className="detail-meta">
                        <span className="tag">{selectedItem.category}</span>
                        {selectedItem.tags.slice(0, 2).map((tag) => (
                          <span key={tag} className="tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className="detail-credits">
                        <span>Author: {selectedItem.creator}</span>
                        {selectedItem.genres.length > 0 && (
                          <span>Genres: {selectedItem.genres.join(', ')}</span>
                        )}
                        <span>
                          Category: {selectedItem.category.toLowerCase()}
                        </span>
                        <span>Updated: 2 days ago</span>
                      </div>
                    </div>
                  </div>

                  <>
                    <section
                      className="detail-section"
                      aria-labelledby="description-label"
                    >
                      <h3 id="description-label" className="section-label">
                        Synopsis
                      </h3>
                      <p className="description">
                        {renderDescription(selectedItem.description)}
                      </p>
                      {selectedItem.imdbUrl && (
                        <a
                          className="imdb-source-link"
                          href={selectedItem.imdbUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open on IMDb
                        </a>
                      )}
                      {(selectedItem.fanCommunityUrl ||
                        selectedItem.merchandiseUrl) && (
                        <p className="detail-external-links">
                          {selectedItem.fanCommunityUrl && (
                            <a
                              href={selectedItem.fanCommunityUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                            >
                              Community fan
                            </a>
                          )}
                          {selectedItem.merchandiseUrl && (
                            <a
                              href={selectedItem.merchandiseUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                            >
                              Merchandising
                            </a>
                          )}
                        </p>
                      )}
                    </section>

                    <section
                      className="detail-section"
                      aria-labelledby="progress-label"
                    >
                      <h3 id="progress-label" className="section-label">
                        Progress
                      </h3>
                      {selectedItem.progressKind === 'count' ? (
                        <p className="detail-aggregate-progress">
                          {selectedProgressLabel}. TV Time did not provide
                          season or episode rows for this series in the selected
                          export.
                        </p>
                      ) : (
                        <div className="progress-stack">
                          <div className="progress-line" aria-hidden="true">
                            <span
                              className="progress-bar"
                              style={{ width: `${selectedProgress}%` }}
                            />
                          </div>
                          <div className="progress-values">
                            <span>{selectedProgressLabel}</span>
                            <span>{selectedProgressPercent}%</span>
                          </div>
                        </div>
                      )}
                    </section>

                    {selectedItem.category === 'Series' && (
                      <section
                        className="detail-section detail-series-overview"
                        aria-labelledby="series-overview-label"
                      >
                        <div className="detail-series-overview-head">
                          <div>
                            <h3
                              id="series-overview-label"
                              className="section-label"
                            >
                              Seasons and episodes
                            </h3>
                            <p>
                              {selectedEpisodes.length > 0
                                ? `${selectedCompletedEpisodes} of ${selectedEpisodes.length} episodes watched`
                                : 'No episode structure has been added yet.'}
                            </p>
                          </div>
                          <button
                            className="mini-btn"
                            type="button"
                            onClick={handleEditSelected}
                          >
                            Edit episodes
                          </button>
                        </div>

                        {selectedSeasons.length > 0 ? (
                          <div className="detail-season-list">
                            {selectedSeasons.map((season) => {
                              const watchedEpisodes = season.episodes.filter(
                                (episode) => episode.completed,
                              ).length;
                              return (
                                <section
                                  className="detail-season-summary"
                                  key={season.id}
                                >
                                  <div className="detail-season-summary-head">
                                    <strong>{season.title}</strong>
                                    <span>
                                      {watchedEpisodes}/{season.episodes.length}{' '}
                                      watched
                                    </span>
                                  </div>
                                  {season.description && (
                                    <p>{season.description}</p>
                                  )}
                                  <ul className="detail-episode-list">
                                    {season.episodes.map((episode) => (
                                      <li key={episode.id}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setDetailView('expanded');
                                            setSelectedEpisode({
                                              seasonNumber: season.number,
                                              episodeNumber: episode.number,
                                            });
                                          }}
                                        >
                                          <span aria-hidden="true">
                                            {episode.completed ? '✓' : '○'}
                                          </span>
                                          <span>
                                            E{episode.number} · {episode.title}
                                          </span>
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                </section>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="detail-series-empty">
                            {selectedItem.progressKind === 'count'
                              ? `${selectedItem.progressText} were imported, but TV Time did not include individual season or episode rows for this series.`
                              : 'Add seasons and episodes in edit mode to track them individually.'}
                          </p>
                        )}
                      </section>
                    )}

                    <section
                      className="detail-section"
                      aria-labelledby="attributes-label"
                    >
                      <h3 id="attributes-label" className="section-label">
                        Attributes
                      </h3>
                      <div
                        className="attribute-list"
                        aria-label="Item attributes"
                      >
                        <span className="attribute">
                          Rating: {selectedItem.rating ?? 'Not rated'}
                          {selectedItem.rating !== undefined ? '★' : ''}
                        </span>
                        <span className="attribute">
                          Status: {STATUS_LABEL[selectedItem.status]}
                        </span>
                        <span className="attribute">
                          Format: {selectedItem.meta}
                        </span>
                      </div>
                    </section>

                    <section
                      className="detail-section"
                      aria-labelledby="history-label"
                    >
                      <h3 id="history-label" className="section-label">
                        Recent history
                      </h3>
                      <HistoryTimeline
                        entries={timeline
                          .filter((entry) => entry.itemId === selectedItem.id)
                          .slice(0, 3)}
                        emptyMessage="No history has been recorded for this item locally."
                        label="Recent changes for this item, newest first"
                      />
                    </section>
                  </>
                </div>
              </aside>
            </div>
          ) : (
            <div className="screen-panel">
              {activeNav === 'insights' && (
                <>
                  <h2 id="insights-page-title" className="sr-only">
                    Local insights dashboard
                  </h2>
                  <InsightsDashboard insights={insights} />
                </>
              )}
              {activeNav === 'collections' && (
                <>
                  <div className="screen-hero">
                    <div>
                      <span className="eyebrow">Collections</span>
                      <h2>Curated shelves</h2>
                      <p>
                        Organize your tracked items by mood, format, and
                        purpose.
                      </p>
                    </div>
                    <button className="primary-btn" type="button">
                      New collection
                    </button>
                  </div>
                  <div className="screen-grid">
                    <div className="summary-card">
                      <span className="eyebrow">Total</span>
                      <strong>{archive.collections.length}</strong>
                      <span>Saved in your local archive</span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Featured</span>
                      <strong>
                        {
                          archive.collections.filter(
                            (collection) => collection.itemIds.length > 0,
                          ).length
                        }
                      </strong>
                      <span>Containing tracked items</span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Ready</span>
                      <strong>
                        {archive.collections.reduce(
                          (total, collection) =>
                            total + collection.itemIds.length,
                          0,
                        )}
                      </strong>
                      <span>Item references in total</span>
                    </div>
                  </div>
                </>
              )}

              {activeNav === 'discover' && (
                <>
                  <div className="screen-hero discover-hero">
                    <div>
                      <span className="eyebrow">Discover</span>
                      <h2>Cerca titoli da aggiungere</h2>
                      <p>
                        Il catalogo locale funziona anche offline. TMDB resta
                        opzionale e non aggiunge nulla senza conferma.
                      </p>
                    </div>
                    <button
                      className="primary-btn"
                      type="button"
                      onClick={openNewItemDrawer}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Add manually
                    </button>
                  </div>
                  <LocalCatalogPanel
                    catalogs={LOCAL_CATALOGS}
                    activeCategory={localCatalogCategory}
                    addedRecordIds={localCatalogRecordIds}
                    query={localCatalogQuery}
                    onCategoryChange={setLocalCatalogCategory}
                    onQueryChange={setLocalCatalogQuery}
                    onAddToLibrary={(record) =>
                      void addLocalCatalogRecord(record)
                    }
                  />
                  {localCatalogFeedback && (
                    <p className="local-catalog-feedback" role="status">
                      {localCatalogFeedback}
                    </p>
                  )}
                  <ProviderSearchPanel
                    query={providerQuery}
                    searchState={providerSearchState}
                    error={providerError}
                    results={providerResults}
                    nextCursor={providerNextCursor}
                    review={providerReview}
                    showRemoteImages={showProviderImages}
                    useProviderImage={useProviderImage}
                    onQueryChange={setProviderQuery}
                    onSearch={() => void searchProvider()}
                    onCancel={cancelProviderSearch}
                    onRetry={() => void searchProvider()}
                    onLoadMore={() => void searchProvider(providerNextCursor)}
                    onReview={(result) => void reviewProviderResult(result)}
                    onShowRemoteImagesChange={setShowProviderImages}
                    onUseProviderImageChange={setUseProviderImage}
                    onAddToLibrary={openProviderItemDrawer}
                  />
                </>
              )}

              {activeNav === 'profile' && (
                <>
                  <div className="screen-hero profile-hero">
                    <div>
                      <span className="eyebrow">Profile</span>
                      <h2>
                        {preferences.displayName || 'Your personal archive'}
                      </h2>
                      <p>
                        {preferences.activities.length
                          ? `Tracking ${preferences.activities.join(', ')} locally.`
                          : 'Set your tracking preferences to personalise this space.'}
                      </p>
                    </div>
                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={() => setActiveNav('settings')}
                    >
                      Edit preferences
                    </button>
                  </div>
                  <div className="screen-grid">
                    <div className="summary-card">
                      <span className="eyebrow">Tracked</span>
                      <strong>{items.length}</strong>
                      <span>Across your active categories</span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Finished</span>
                      <strong>
                        {
                          items.filter((item) => item.status === 'completed')
                            .length
                        }
                      </strong>
                      <span>Saved in your history</span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Language</span>
                      <strong>
                        {preferences.locale === 'it' ? 'IT' : 'EN'}
                      </strong>
                      <span>Saved with your preferences</span>
                    </div>
                  </div>
                </>
              )}

              {activeNav === 'history' && (
                <>
                  <div className="screen-hero">
                    <div>
                      <span className="eyebrow">History</span>
                      <h2>
                        {isViewingFullHistory
                          ? 'Full history'
                          : 'Recent changes'}
                      </h2>
                      <p>
                        {isViewingFullHistory
                          ? 'Browse every local change, 25 events at a time.'
                          : 'Your six most recent local changes.'}
                      </p>
                    </div>
                    {isViewingFullHistory ? (
                      <button
                        className="ghost-btn"
                        type="button"
                        onClick={() => setIsViewingFullHistory(false)}
                      >
                        Back to recent changes
                      </button>
                    ) : (
                      timeline.length > HISTORY_PREVIEW_SIZE && (
                        <button
                          className="ghost-btn"
                          type="button"
                          onClick={() => {
                            setHistoryPage(1);
                            setIsViewingFullHistory(true);
                          }}
                        >
                          View full history
                        </button>
                      )
                    )}
                  </div>
                  {isViewingFullHistory ? (
                    <div className="content-card history-full-card">
                      <span className="eyebrow">All activity</span>
                      <p className="timeline-description">
                        Newest changes appear first. This history is stored only
                        in your local archive.
                      </p>
                      <HistoryTimeline
                        entries={paginatedHistory}
                        emptyMessage="No local history has been recorded yet. Changes you make here will appear in this timeline."
                        label="Full history timeline, newest first"
                      />
                      {timeline.length > HISTORY_PAGE_SIZE && (
                        <LibraryPagination
                          ariaLabel="Full history pagination"
                          className="history-pagination"
                          currentPage={currentHistoryPage}
                          itemLabel="history events"
                          pageSize={HISTORY_PAGE_SIZE}
                          pageCount={historyPageCount}
                          showBoundaryControls
                          totalItems={timeline.length}
                          onPageChange={setHistoryPage}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="layout-warmup">
                      <div className="content-card">
                        <span className="eyebrow">Timeline</span>
                        <p className="timeline-description">
                          Newest changes appear first. This history is stored
                          only in your local archive.
                        </p>
                        <HistoryTimeline
                          entries={timeline.slice(0, HISTORY_PREVIEW_SIZE)}
                          emptyMessage="No local history has been recorded yet. Changes you make here will appear in this timeline."
                          label="Recent history timeline, newest first"
                        />
                        {timeline.length > HISTORY_PREVIEW_SIZE && (
                          <button
                            className="mini-btn history-view-all"
                            type="button"
                            onClick={() => {
                              setHistoryPage(1);
                              setIsViewingFullHistory(true);
                            }}
                          >
                            View all {timeline.length} events
                          </button>
                        )}
                      </div>
                      <div className="content-card history-summary-card">
                        <span className="eyebrow">Summary</span>
                        <div className="list-stack">
                          <div className="mini-row">
                            <div>
                              <strong>{timeline.length} updates</strong>
                              <br />
                              <small>In your local archive</small>
                            </div>
                          </div>
                          <div className="mini-row">
                            <div>
                              <strong>
                                {
                                  timeline.filter(
                                    (entry) => entry.action === 'imported',
                                  ).length
                                }{' '}
                                imports
                              </strong>
                              <br />
                              <small>Across recorded activity</small>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeNav === 'export' && (
                <>
                  <div className="screen-hero">
                    <div>
                      <span className="eyebrow">Export</span>
                      <h2>Share your archive</h2>
                      <p>
                        Download your complete archive as a local JSON file.
                      </p>
                      <p>Keep this private backup somewhere you control.</p>
                      <p>No upload is required.</p>
                    </div>
                    <button
                      className="primary-btn"
                      type="button"
                      onClick={handleExportBackup}
                    >
                      Export now
                    </button>
                  </div>
                  {backupStatus && activeNav === 'export' && (
                    <p className="empty-state" role="status">
                      {backupStatus}
                    </p>
                  )}
                  <div className="screen-grid">
                    <div className="summary-card">
                      <span className="eyebrow">Last export</span>
                      <strong>On demand</strong>
                      <span>
                        Download a complete archive whenever you need one
                      </span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Format</span>
                      <strong>JSON</strong>
                      <span>Portable, inspectable, re-importable</span>
                    </div>
                    <div className="summary-card">
                      <span className="eyebrow">Backup</span>
                      <strong>Local</strong>
                      <span>Export creates a copy you control</span>
                    </div>
                  </div>
                </>
              )}

              {activeNav === 'settings' && (
                <>
                  <div className="screen-hero">
                    <div>
                      <span className="eyebrow">Settings</span>
                      <h2>Preferences</h2>
                      <p>Keep the app local-first and comfy to use.</p>
                    </div>
                    <button className="ghost-btn" type="button">
                      Reset defaults
                    </button>
                  </div>
                  <div className="setting-card">
                    <h3>Appearance</h3>
                    <div className="theme-switch" aria-label="Theme switcher">
                      {(['auto', 'light', 'dark'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`theme-btn ${themeMode === mode ? 'is-active' : ''}`}
                          data-theme-option={mode}
                          onClick={() => setThemeMode(mode)}
                        >
                          {mode === 'auto'
                            ? 'Auto'
                            : mode === 'light'
                              ? 'Light'
                              : 'Dark'}
                        </button>
                      ))}
                    </div>
                    <div className="setting-row">
                      <div>
                        <strong>Language</strong>
                        <br />
                        <small>
                          Used for your app preferences and future catalog
                          results
                        </small>
                      </div>
                      <select
                        className="setting-select"
                        value={preferences.locale}
                        onChange={(event) =>
                          savePreferences({
                            ...preferences,
                            locale: event.target
                              .value as UserPreferences['locale'],
                          })
                        }
                      >
                        <option value="en">English</option>
                        <option value="it">Italiano</option>
                      </select>
                    </div>
                    <div className="setting-row">
                      <div>
                        <strong>Follow system theme</strong>
                        <br />
                        <small>Sync with your computer settings</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={themeMode === 'auto'}
                          onChange={(event) =>
                            setThemeMode(event.target.checked ? 'auto' : 'dark')
                          }
                        />
                        <i />
                      </label>
                    </div>
                    <div className="setting-row">
                      <div>
                        <strong>Placeholder covers</strong>
                        <br />
                        <small>
                          Use a neutral cover when an item has no artwork
                        </small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={preferences.placeholderCovers}
                          onChange={(event) =>
                            void savePreferences({
                              ...preferences,
                              placeholderCovers: event.target.checked,
                            })
                          }
                        />
                        <i />
                      </label>
                    </div>
                    <div className="setting-row">
                      <div>
                        <strong>Compact cards</strong>
                        <br />
                        <small>Denser list layout</small>
                      </div>
                      <label className="switch">
                        <input type="checkbox" />
                        <i />
                      </label>
                    </div>
                    <div className="setting-row setting-row--stacked">
                      <div>
                        <strong>Roadmap</strong>
                        <br />
                        <small>See what is coming next</small>
                      </div>
                      <a
                        className="inline-link"
                        href={ROADMAP_URL}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Open roadmap
                      </a>
                    </div>
                    <div className="setting-row setting-row--stacked">
                      <div>
                        <strong>Report a bug</strong>
                        <br />
                        <small>Share a quick issue with the team</small>
                      </div>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={handleReportBug}
                      >
                        Report
                      </button>
                    </div>
                    <div className="setting-card app-about-card">
                      <span className="eyebrow">About this app</span>
                      <h3>Preview build</h3>
                      <p>
                        This local-first preview is not a published release yet.
                        Published release notes will appear here once the
                        project ships tagged versions.
                      </p>
                      <p>
                        Built with contributions from{' '}
                        <a
                          className="inline-link"
                          href="https://github.com/davidebilardello"
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Davide Bilardello
                        </a>
                        .
                      </p>
                      <div className="app-about-actions">
                        <a
                          className="inline-link"
                          href={CHANGELOG_URL}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Repository changelog
                        </a>
                        <a
                          className="inline-link"
                          href={ROADMAP_URL}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Roadmap
                        </a>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeNav === 'import' && (
                <>
                  <div className="screen-hero">
                    <div>
                      <span className="eyebrow">Restore</span>
                      <h2>Restore a local backup</h2>
                      <p>
                        Choose a JSON backup exported by this app. It is
                        validated before it can replace your current local
                        archive.
                      </p>
                    </div>
                    <button
                      className="primary-btn"
                      type="button"
                      aria-describedby="restore-format-help"
                      onClick={() => restoreInput.current?.click()}
                    >
                      Select backup
                    </button>
                    <input
                      ref={restoreInput}
                      type="file"
                      accept="application/json,.json"
                      aria-label="Select an Open Personal Tracking JSON backup"
                      aria-describedby="restore-format-help"
                      onChange={(event) => void handleRestoreBackup(event)}
                      hidden
                    />
                  </div>
                  <p className="empty-state" id="restore-format-help">
                    Choose an archive JSON file. It is processed locally.
                    Invalid files leave your archive unchanged. Use the separate
                    import controls for TV Time and IMDb exports.
                  </p>
                  {backupStatus && (
                    <p className="empty-state" role="status">
                      {backupStatus}
                    </p>
                  )}
                  <section
                    className="content-card tvtime-import-card"
                    aria-labelledby="tvTimeImportTitle"
                  >
                    <div className="tvtime-import-head">
                      <Image
                        className="tvtime-import-logo"
                        src="/images/tvtime-logo.png"
                        alt="TV Time"
                        width={48}
                        height={48}
                      />
                      <div>
                        <span className="eyebrow">TV Time import</span>
                        <h3 id="tvTimeImportTitle">Bring your history home</h3>
                        <p>
                          Import a TV Time GDPR export without sharing it with
                          another service.
                        </p>
                      </div>
                      <span className="tvtime-import-status">
                        {tvTimePreview ? 'Ready to review' : 'Local only'}
                      </span>
                    </div>
                    <ol className="tvtime-import-steps">
                      <li>
                        <strong>1. Choose your export</strong>
                        <span>
                          Use the GDPR ZIP file, or its extracted CSV files.
                        </span>
                      </li>
                      <li>
                        <strong>2. Review safely</strong>
                        <span>
                          See supported data, limitations, and duplicates first.
                        </span>
                      </li>
                      <li>
                        <strong>3. Confirm the import</strong>
                        <span>
                          Your current archive stays unchanged until
                          confirmation.
                        </span>
                      </li>
                    </ol>
                    <div className="tvtime-import-actions">
                      <button
                        className="primary-btn"
                        type="button"
                        onClick={() => tvTimeInput.current?.click()}
                      >
                        Choose TV Time export
                      </button>
                      <span>ZIP recommended · CSV also supported</span>
                    </div>
                    <input
                      ref={tvTimeInput}
                      type="file"
                      accept="application/zip,.zip,text/csv,.csv"
                      aria-label="Select TV Time ZIP or CSV files"
                      multiple
                      onChange={(event) => void handleTvTimeFiles(event)}
                      hidden
                    />
                    <p className="field-help tvtime-import-help">
                      Processed only in this browser. Supported source tables
                      are checked before your archive can change.
                    </p>
                  </section>

                  <section
                    className="content-card tvtime-import-card imdb-import-card"
                    aria-labelledby="imdbImportTitle"
                  >
                    <div className="tvtime-import-head">
                      <Image
                        className="tvtime-import-logo imdb-import-logo"
                        src="/images/imdb-logo.svg"
                        alt="IMDb"
                        width={72}
                        height={36}
                      />
                      <div>
                        <span className="eyebrow">IMDb import</span>
                        <h3 id="imdbImportTitle">Bring your IMDb list home</h3>
                        <p>
                          Import an IMDb CSV export locally, without credentials
                          or an IMDb connection.
                        </p>
                      </div>
                      <span className="tvtime-import-status">
                        {imdbPreview ? 'Ready to review' : 'Local only'}
                      </span>
                    </div>
                    <ol className="tvtime-import-steps">
                      <li>
                        <strong>1. Choose your CSV</strong>
                        <span>
                          Select an IMDb list, ratings, or watchlist export.
                        </span>
                      </li>
                      <li>
                        <strong>2. Review safely</strong>
                        <span>
                          Inspect mapped fields, limits, and duplicate matches.
                        </span>
                      </li>
                      <li>
                        <strong>3. Confirm the import</strong>
                        <span>
                          Your archive stays unchanged until confirmation.
                        </span>
                      </li>
                    </ol>
                    <div className="tvtime-import-actions">
                      <button
                        className="primary-btn"
                        type="button"
                        onClick={() => imdbInput.current?.click()}
                      >
                        Choose IMDb CSV export
                      </button>
                      <span>CSV only · processed in this browser</span>
                    </div>
                    <input
                      ref={imdbInput}
                      type="file"
                      accept="text/csv,.csv"
                      aria-label="Select an IMDb CSV export"
                      onChange={(event) => void handleImdbFile(event)}
                      hidden
                    />
                    <p className="field-help tvtime-import-help">
                      Supported IMDb columns are validated before anything can
                      be saved.
                    </p>
                  </section>

                  {imdbPreview && (
                    <section
                      className="content-card tvtime-preview-card"
                      aria-labelledby="imdbPreviewTitle"
                    >
                      <div className="tvtime-preview-head">
                        <div>
                          <span className="eyebrow">Step 2 of 3 · Preview</span>
                          <h3 id="imdbPreviewTitle">Review IMDb import</h3>
                          <p>
                            Nothing has changed in your archive yet. Confirm
                            only after reviewing this summary.
                          </p>
                        </div>
                        <span className="tvtime-preview-safe">
                          No changes yet
                        </span>
                      </div>
                      <dl className="tvtime-preview-summary">
                        <div>
                          <dt>Ready to import</dt>
                          <dd>
                            {imdbPreview.items.length}{' '}
                            {imdbPreview.items.length === 1 ? 'item' : 'items'}
                          </dd>
                        </div>
                        <div>
                          <dt>Source file</dt>
                          <dd>{imdbPreview.fileName}</dd>
                        </div>
                        <div>
                          <dt>Duplicates</dt>
                          <dd>
                            {imdbPreview.conflicts.length || 'None found'}
                          </dd>
                        </div>
                        <div>
                          <dt>Known limits</dt>
                          <dd>{imdbPreview.warnings.length} notes</dd>
                        </div>
                      </dl>
                      {imdbPreview.conflicts.length > 0 && (
                        <fieldset className="setting-row">
                          <legend>Matching local items</legend>
                          <p>
                            {imdbPreview.conflicts.length}{' '}
                            {imdbPreview.conflicts.length === 1
                              ? 'duplicate was'
                              : 'duplicates were'}{' '}
                            found. Choose how to handle them before importing.
                          </p>
                          <label>
                            <input
                              type="radio"
                              name="imdb-duplicate-resolution"
                              checked={imdbDuplicateResolution === 'skip'}
                              onChange={() =>
                                setImdbDuplicateResolution('skip')
                              }
                            />{' '}
                            Skip matching items
                          </label>
                          <label>
                            <input
                              type="radio"
                              name="imdb-duplicate-resolution"
                              checked={imdbDuplicateResolution === 'update'}
                              onChange={() =>
                                setImdbDuplicateResolution('update')
                              }
                            />{' '}
                            Update IMDb-derived status, rating, and metadata
                            while keeping local notes and collections
                          </label>
                        </fieldset>
                      )}
                      <section
                        className="tvtime-preview-notes"
                        aria-labelledby="imdbImportNotes"
                      >
                        <h4 id="imdbImportNotes">What will not be imported</h4>
                        <ul>
                          {imdbPreview.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                          ))}
                        </ul>
                      </section>
                      <div className="inline-actions">
                        <button
                          className="primary-btn"
                          type="button"
                          onClick={() => void handleImdbImport()}
                          disabled={isImdbImporting}
                        >
                          {isImdbImporting
                            ? 'Importing…'
                            : imdbDuplicateResolution === 'update'
                              ? 'Confirm import and update matches'
                              : 'Confirm import and skip matches'}
                        </button>
                        <button
                          className="ghost-btn"
                          type="button"
                          onClick={() => setImdbPreview(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </section>
                  )}

                  {tvTimePreview && (
                    <section
                      className="content-card tvtime-preview-card"
                      aria-labelledby="tvTimePreviewTitle"
                    >
                      <div className="tvtime-preview-head">
                        <div>
                          <span className="eyebrow">Step 2 of 3 · Preview</span>
                          <h3 id="tvTimePreviewTitle">Review TV Time import</h3>
                          <p>
                            Nothing has changed in your archive yet. Confirm
                            only after reviewing the summary below.
                          </p>
                        </div>
                        <span className="tvtime-preview-safe">
                          No changes yet
                        </span>
                      </div>
                      <dl className="tvtime-preview-summary">
                        <div>
                          <dt>Ready to import</dt>
                          <dd>
                            {tvTimePreview.items.length}{' '}
                            {tvTimePreview.items.length === 1
                              ? 'item'
                              : 'items'}
                          </dd>
                        </div>
                        <div>
                          <dt>Recognised source</dt>
                          <dd>
                            {tvTimePreview.files.length}{' '}
                            {tvTimePreview.files.length === 1
                              ? 'file'
                              : 'files'}
                          </dd>
                        </div>
                        <div>
                          <dt>Episodes found</dt>
                          <dd>
                            {tvTimePreview.seriesStructure.episodeCount > 0
                              ? `${tvTimePreview.seriesStructure.episodeCount} across ${tvTimePreview.seriesStructure.seasonCount} ${tvTimePreview.seriesStructure.seasonCount === 1 ? 'season' : 'seasons'}`
                              : 'None in selected files'}
                          </dd>
                        </div>
                        <div>
                          <dt>Needs attention</dt>
                          <dd>
                            {tvTimePreview.conflicts.length +
                              tvTimePreview.warnings.length}{' '}
                            notes
                          </dd>
                        </div>
                      </dl>
                      {tvTimePreview.seriesStructure.episodeCount > 0 && (
                        <p className="tvtime-preview-structure">
                          {tvTimePreview.seriesStructure.episodeCount} watched{' '}
                          {tvTimePreview.seriesStructure.episodeCount === 1
                            ? 'episode'
                            : 'episodes'}{' '}
                          will be added to{' '}
                          {tvTimePreview.seriesStructure.seriesCount}{' '}
                          {tvTimePreview.seriesStructure.seriesCount === 1
                            ? 'series'
                            : 'series'}
                          . To add them to a matching series already in your
                          library, choose “Update their TV Time progress and
                          status” below.
                        </p>
                      )}
                      {tvTimePreview.conflicts.length > 0 && (
                        <fieldset className="setting-row">
                          <legend>Matching local items</legend>
                          <p>
                            {tvTimePreview.conflicts.length}{' '}
                            {tvTimePreview.conflicts.length === 1
                              ? 'duplicate was'
                              : 'duplicates were'}{' '}
                            found. Choose how to handle them before importing.
                          </p>
                          <label>
                            <input
                              type="radio"
                              name="tv-time-duplicate-resolution"
                              checked={tvTimeDuplicateResolution === 'skip'}
                              onChange={() => {
                                setTvTimeDuplicateResolution('skip');
                                showTvTimeImportFeedback({
                                  kind: 'warning',
                                  title: 'Skip matching items selected',
                                  message:
                                    'Click Confirm import to apply this choice.',
                                });
                              }}
                            />{' '}
                            Skip matching items
                          </label>
                          <label>
                            <input
                              type="radio"
                              name="tv-time-duplicate-resolution"
                              checked={tvTimeDuplicateResolution === 'update'}
                              onChange={() => {
                                setTvTimeDuplicateResolution('update');
                                showTvTimeImportFeedback({
                                  kind: 'warning',
                                  title: 'Update matching items selected',
                                  message:
                                    'Click Confirm import to apply this choice.',
                                });
                              }}
                            />{' '}
                            Update their TV Time progress and status, keeping
                            local notes and collections
                          </label>
                        </fieldset>
                      )}
                      {tvTimePreview.warnings.length > 0 && (
                        <section
                          className="tvtime-preview-notes"
                          aria-labelledby="tvTimeImportNotes"
                        >
                          <h4 id="tvTimeImportNotes">
                            What will not be imported
                          </h4>
                          <ul>
                            {tvTimePreview.warnings.map((warning) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        </section>
                      )}
                      <div className="inline-actions">
                        <button
                          className="primary-btn"
                          type="button"
                          onClick={() => void handleTvTimeImport()}
                          disabled={isTvTimeImporting}
                        >
                          {isTvTimeImporting
                            ? 'Importing…'
                            : tvTimeDuplicateResolution === 'update'
                              ? 'Confirm import and update matches'
                              : 'Confirm import and skip matches'}
                        </button>
                        <button
                          className="ghost-btn"
                          type="button"
                          onClick={() => setTvTimePreview(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {MOBILE_NAV_ITEMS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className={`bottom-nav-item ${activeNav === key ? 'is-active' : ''}`}
            onClick={() => setActiveNav(key)}
          >
            <Icon
              size={19}
              strokeWidth={activeNav === key ? 2.35 : 1.8}
              aria-hidden="true"
            />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {detailView === 'expanded' && hasSelectedItem && (
        <div className="detail-page-layer" role="presentation">
          <button
            className="detail-page-backdrop"
            type="button"
            aria-label="Close item detail"
            onClick={() => setDetailView('summary')}
          />
          <article
            className="detail-page"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detailPageTitle"
          >
            <header className="detail-page-header">
              <div>
                <span className="eyebrow">
                  Your library / {selectedItem.category}
                </span>
                <p>Item details</p>
              </div>
              <div className="detail-actions">
                {canCompleteSelected && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => void handleCompleteSelected()}
                  >
                    Mark as complete
                  </button>
                )}
                <button
                  type="button"
                  className="mini-btn"
                  onClick={handleEditSelected}
                >
                  Edit item
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => void handleDeleteSelected()}
                >
                  Delete item
                </button>
                <button
                  type="button"
                  className="detail-page-close"
                  aria-label="Close item detail"
                  onClick={() => setDetailView('summary')}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="detail-page-body">
              <section className="detail-page-hero">
                <div
                  className="detail-page-cover"
                  aria-hidden="true"
                  style={{
                    backgroundImage: coverBackground(
                      selectedItem.image,
                      selectedItem.usePlaceholderCover,
                      'linear-gradient(180deg, rgba(24,27,22,0.05), rgba(24,27,22,0.46))',
                    ),
                    backgroundColor: selectedItem.jacket,
                  }}
                />
                <div className="detail-page-intro">
                  <div className="detail-page-title-row">
                    <h2 id="detailPageTitle">{selectedItem.title}</h2>
                    <span
                      className={`status-chip status-${selectedItem.status}`}
                    >
                      {STATUS_LABEL[selectedItem.status]}
                    </span>
                  </div>
                  <div className="detail-meta">
                    <span className="tag">{selectedItem.category}</span>
                    {selectedItem.tags.map((tag) => (
                      <span key={tag} className="tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <p className="detail-page-description">
                    {renderDescription(selectedItem.description)}
                  </p>
                  {selectedItem.imdbUrl && (
                    <a
                      className="imdb-source-link"
                      href={selectedItem.imdbUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open on IMDb
                    </a>
                  )}
                  <dl className="detail-facts">
                    <div>
                      <dt>Creator</dt>
                      <dd>{selectedItem.creator}</dd>
                    </div>
                    <div>
                      <dt>Format</dt>
                      <dd>{selectedItem.meta}</dd>
                    </div>
                    {selectedItem.genres.length > 0 && (
                      <div>
                        <dt>Genres</dt>
                        <dd>{selectedItem.genres.join(', ')}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Last updated</dt>
                      <dd>2 days ago</dd>
                    </div>
                  </dl>
                </div>
              </section>

              <div className="detail-page-grid">
                <section
                  className="detail-page-card detail-page-progress"
                  aria-labelledby="detailPageProgress"
                >
                  <div className="detail-progress-head">
                    <h3 id="detailPageProgress" className="section-label">
                      Progress
                    </h3>
                    <strong>
                      {selectedItem.progressKind === 'count'
                        ? selectedItem.progressText
                        : `${selectedProgressPercent}%`}
                    </strong>
                  </div>
                  {selectedItem.progressKind === 'count' ? (
                    <p className="detail-progress-note">
                      TV Time supplied only this aggregate watched-episode count
                      for the series. It did not supply individual season or
                      episode rows.
                    </p>
                  ) : selectedEpisodes.length > 0 ? (
                    <p className="detail-progress-note">
                      For a series, progress is calculated from completed
                      episodes. A season completes only when every episode in it
                      is marked complete.
                    </p>
                  ) : (
                    <>
                      <p className="field-help" id="detail-progress-help">
                        {selectedPageTarget
                          ? `Current page: 0 to ${selectedPageTarget}.`
                          : 'Progress: 0 to 100 percent.'}
                      </p>
                      <input
                        aria-describedby="detail-progress-help"
                        aria-label={
                          selectedPageTarget
                            ? 'Adjust current page'
                            : 'Adjust progress percentage'
                        }
                        className="progress-slider"
                        type="range"
                        min={0}
                        max={selectedPageTarget ?? 100}
                        step={1}
                        value={selectedPageCurrent ?? selectedProgress}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          handleProgressChange(
                            selectedPageTarget
                              ? (value / selectedPageTarget) * 100
                              : value,
                          );
                        }}
                      />
                    </>
                  )}
                  <div className="progress-values">
                    <span>{selectedProgressLabel}</span>
                    {selectedItem.progressKind !== 'count' && (
                      <span>{selectedProgressPercent}% complete</span>
                    )}
                  </div>
                </section>

                {selectedEpisodes.length > 0 && (
                  <section
                    className="detail-page-card detail-page-seasons"
                    aria-labelledby="detailPageSeasons"
                  >
                    <div className="detail-seasons-heading">
                      <div>
                        <h3 id="detailPageSeasons" className="section-label">
                          Seasons and episodes
                        </h3>
                        <p>
                          Mark an episode complete to update the season and
                          series progress.
                        </p>
                      </div>
                      <span className="detail-season-total">
                        {
                          selectedSeasons.filter((season) =>
                            season.episodes.every(
                              (episode) => episode.completed,
                            ),
                          ).length
                        }{' '}
                        / {selectedSeasons.length} seasons complete
                      </span>
                    </div>
                    <div className="season-list">
                      {selectedSeasons.map((season) => {
                        const completedCount = season.episodes.filter(
                          (episode) => episode.completed,
                        ).length;
                        const isComplete =
                          completedCount === season.episodes.length;
                        return (
                          <section
                            key={season.number}
                            className={`season-card ${isComplete ? 'is-complete' : ''}`}
                          >
                            <div className="season-card-head">
                              <div>
                                <h4>{season.title}</h4>
                                {season.description && (
                                  <p className="season-card-description">
                                    {season.description}
                                  </p>
                                )}
                                <span>
                                  {completedCount} of {season.episodes.length}{' '}
                                  episodes complete
                                </span>
                              </div>
                              <span className="season-status">
                                {isComplete ? 'Complete' : 'In progress'}
                              </span>
                            </div>
                            <div className="episode-list">
                              {season.episodes.map((episode) => {
                                const isComplete = episode.completed;
                                return (
                                  <div
                                    key={episode.number}
                                    className={`episode-card ${isComplete ? 'is-complete' : ''}`}
                                    style={{
                                      backgroundImage: coverBackground(
                                        episode.imageUrl ??
                                          season.imageUrl ??
                                          selectedItem.image,
                                        selectedItem.usePlaceholderCover,
                                        'linear-gradient(180deg, rgba(10,12,15,0.05) 18%, rgba(10,12,15,0.85) 100%)',
                                      ),
                                    }}
                                  >
                                    <button
                                      type="button"
                                      className="episode-card-detail"
                                      aria-label={`Open ${season.title}, episode ${episode.number}, ${episode.title}`}
                                      onClick={() =>
                                        setSelectedEpisode({
                                          seasonNumber: season.number,
                                          episodeNumber: episode.number,
                                        })
                                      }
                                    >
                                      <span className="episode-card-copy">
                                        <span className="episode-card-code">
                                          S{season.number} · E{episode.number}
                                        </span>
                                        <strong>{episode.title}</strong>
                                        <span>
                                          {isComplete
                                            ? 'Watched'
                                            : 'Mark as watched'}
                                        </span>
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      className="episode-card-state"
                                      aria-label={`${isComplete ? 'Rewatch' : 'Mark as watched'}: ${season.title}, episode ${episode.number}`}
                                      onClick={() =>
                                        void recordEpisodeWatch(episode.id)
                                      }
                                    >
                                      {isComplete ? '↻' : '+'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section
                  className="detail-page-card"
                  aria-labelledby="detailPageAttributes"
                >
                  <h3 id="detailPageAttributes" className="section-label">
                    Attributes
                  </h3>
                  <div className="attribute-list">
                    <span className="attribute">
                      Rating: {selectedItem.rating ?? 'Not rated'}
                      {selectedItem.rating !== undefined ? '★' : ''}
                    </span>
                    <span className="attribute">
                      Status: {STATUS_LABEL[selectedItem.status]}
                    </span>
                    <span className="attribute">
                      Progress target:{' '}
                      {selectedDomainItem?.progress.target ?? 'Not set'}{' '}
                      {selectedDomainItem?.progress.target !== undefined
                        ? progressUnitLabel(
                            selectedDomainItem,
                            selectedDomainItem.progress.target,
                          )
                        : ''}
                    </span>
                    <span className="attribute">Local only</span>
                  </div>
                </section>

                <section
                  className="detail-page-card"
                  aria-labelledby="detailPageNotes"
                >
                  <h3 id="detailPageNotes" className="section-label">
                    Highlights
                  </h3>
                  <ul className="detail-page-list">
                    <li>Personal notes are stored locally with this item.</li>
                    <li>
                      Keep the next action visible without opening another app.
                    </li>
                    <li>Your archive remains exportable at any time.</li>
                  </ul>
                </section>

                <section
                  className="detail-page-card"
                  aria-labelledby="detailPageHistory"
                >
                  <h3 id="detailPageHistory" className="section-label">
                    Recent history
                  </h3>
                  <HistoryTimeline
                    entries={timeline
                      .filter((entry) => entry.itemId === selectedItem.id)
                      .slice(0, 4)}
                    emptyMessage="No history has been recorded for this item locally."
                    label="Recent changes for this item, newest first"
                  />
                </section>
              </div>
            </div>
          </article>
        </div>
      )}

      {detailView === 'expanded' && selectedEpisodeDetail && (
        <div className="episode-detail-layer" role="presentation">
          <button
            className="episode-detail-backdrop"
            type="button"
            aria-label="Close episode details"
            onClick={() => setSelectedEpisode(null)}
          />
          <article
            className="episode-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="episodeDetailTitle"
          >
            <header className="episode-detail-header">
              <div>
                <span className="eyebrow">
                  {selectedItem.title} / {selectedEpisodeDetail.season.title}
                </span>
                <p>Episode details</p>
              </div>
              <button
                type="button"
                className="detail-page-close"
                aria-label="Close episode details"
                onClick={() => setSelectedEpisode(null)}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <div className="episode-detail-body">
              <div
                className="episode-detail-image"
                aria-hidden="true"
                style={{
                  backgroundImage: coverBackground(
                    selectedEpisodeDetail.episode.imageUrl ??
                      selectedEpisodeDetail.season.imageUrl ??
                      selectedItem.image,
                    selectedItem.usePlaceholderCover,
                    'linear-gradient(180deg, rgba(10,12,15,0.06), rgba(10,12,15,0.7))',
                  ),
                }}
              />
              <div className="episode-detail-copy">
                <span className="episode-detail-code">
                  Season {selectedEpisodeDetail.season.number} · Episode{' '}
                  {selectedEpisodeDetail.episode.number}
                </span>
                <h2 id="episodeDetailTitle">
                  {selectedEpisodeDetail.episode.title}
                </h2>
                <span
                  className={`episode-detail-status ${selectedEpisodeDetail.episode.completed ? 'is-complete' : ''}`}
                >
                  {selectedEpisodeDetail.episode.completed
                    ? 'Watched'
                    : 'Not watched'}
                </span>
                <dl className="episode-detail-facts">
                  <div>
                    <dt>Series</dt>
                    <dd>{selectedItem.title}</dd>
                  </div>
                  <div>
                    <dt>Season</dt>
                    <dd>{selectedEpisodeDetail.season.title}</dd>
                  </div>
                  <div>
                    <dt>Episode</dt>
                    <dd>{selectedEpisodeDetail.episode.number}</dd>
                  </div>
                </dl>
                <section
                  className="episode-detail-summary"
                  aria-labelledby="episodeSummaryTitle"
                >
                  <h3 id="episodeSummaryTitle" className="section-label">
                    Synopsis
                  </h3>
                  <p>
                    {selectedEpisodeDetail.episode.description ||
                      'No synopsis has been added for this episode yet.'}
                  </p>
                </section>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() =>
                    void recordEpisodeWatch(selectedEpisodeDetail.episode.id)
                  }
                >
                  {selectedEpisodeDetail.episode.completed
                    ? 'Rewatch episode'
                    : 'Mark as watched'}
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      {onboardingOpen && (
        <div className="onboarding-layer" role="presentation">
          <div className="onboarding-orbit onboarding-orbit-one" />
          <div className="onboarding-orbit onboarding-orbit-two" />
          <section
            className="onboarding-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboardingTitle"
          >
            <div
              className="onboarding-progress"
              aria-label={`Step ${onboardingStep + 1} of 3`}
            >
              {[0, 1, 2].map((step) => (
                <span
                  key={step}
                  className={step <= onboardingStep ? 'is-active' : ''}
                />
              ))}
            </div>
            {onboardingStep === 0 && (
              <div className="onboarding-step">
                <span className="eyebrow">Your archive, your rules</span>
                <h2 id="onboardingTitle">
                  Start with the things that matter to you.
                </h2>
                <p>
                  No account required. These preferences stay on this device and
                  are included in the archive model for export.
                </p>
                <label className="onboarding-field">
                  What should we call you?
                  <input
                    autoFocus
                    value={preferences.displayName}
                    onChange={(event) =>
                      void savePreferences({
                        ...preferences,
                        displayName: event.target.value,
                      })
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        setOnboardingStep(1);
                      }
                    }}
                    placeholder="Your name"
                    maxLength={80}
                  />
                </label>
              </div>
            )}
            {onboardingStep === 1 && (
              <div className="onboarding-step">
                <span className="eyebrow">Choose your worlds</span>
                <h2 id="onboardingTitle">What do you want to track?</h2>
                <p>Choose every category you use. You can change this later.</p>
                <div className="onboarding-option-grid">
                  {ACTIVITY_OPTIONS.map((activity) => {
                    const active = preferences.activities.includes(
                      activity.key,
                    );
                    return (
                      <button
                        key={activity.key}
                        type="button"
                        className={`onboarding-option ${active ? 'is-selected' : ''}`}
                        aria-pressed={active}
                        onClick={() =>
                          void savePreferences({
                            ...preferences,
                            activities: active
                              ? preferences.activities.filter(
                                  (entry) => entry !== activity.key,
                                )
                              : [...preferences.activities, activity.key],
                          })
                        }
                      >
                        {activity.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {onboardingStep === 2 && (
              <div className="onboarding-step">
                <span className="eyebrow">Make discovery useful</span>
                <h2 id="onboardingTitle">Pick a few favourite genres.</h2>
                <p>
                  They will guide local search filters and future optional
                  catalog discovery.
                </p>
                <div className="onboarding-option-grid genres">
                  {GENRE_OPTIONS.map((genre) => {
                    const active = preferences.favoriteGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        className={`onboarding-option ${active ? 'is-selected' : ''}`}
                        aria-pressed={active}
                        onClick={() =>
                          void savePreferences({
                            ...preferences,
                            favoriteGenres: active
                              ? preferences.favoriteGenres.filter(
                                  (entry) => entry !== genre,
                                )
                              : [...preferences.favoriteGenres, genre],
                          })
                        }
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="onboarding-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() =>
                  onboardingStep > 0
                    ? setOnboardingStep(onboardingStep - 1)
                    : undefined
                }
              >
                {onboardingStep === 0 ? 'Local-first' : 'Back'}
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  if (onboardingStep < 2) {
                    setOnboardingStep(onboardingStep + 1);
                  } else {
                    void savePreferences({
                      ...preferences,
                      onboardingCompleted: true,
                    });
                    setOnboardingOpen(false);
                  }
                }}
              >
                {onboardingStep === 2 ? 'Open my archive' : 'Continue'}
              </button>
            </div>
          </section>
        </div>
      )}

      {drawerOpen && (
        <>
          <div className="drawer-overlay is-open" onClick={closeItemDrawer} />
          <form
            ref={drawerForm}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void handleSaveDrawer();
            }}
            onChange={() => setDrawerSaveError(null)}
            className="add-drawer is-open"
            role="dialog"
            aria-modal="true"
            aria-labelledby="addDrawerTitle"
          >
            <div className="add-drawer-head">
              <h3 id="addDrawerTitle">New item</h3>
              <button
                className="add-drawer-close"
                aria-label="Close item form"
                type="button"
                onClick={closeItemDrawer}
              >
                &times;
              </button>
            </div>

            <div className="add-drawer-body">
              <p className="drawer-feedback" role="alert" aria-atomic="true">
                {drawerSaveError ??
                  (Object.keys(drawerErrors).length > 0
                    ? 'Please correct the highlighted fields before saving.'
                    : '')}
              </p>
              <div>
                <label className="field-label" htmlFor="fTitle">
                  Title <span aria-hidden="true">(required)</span>
                </label>
                <input
                  className="field-control"
                  id="fTitle"
                  required
                  {...fieldErrorProps('fTitle')}
                  type="text"
                  value={newItem.title}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Dune"
                />
                {fieldError('fTitle')}
              </div>

              <div>
                <label className="field-label" htmlFor="fCategory">
                  Category
                </label>
                <select
                  className="field-control"
                  id="fCategory"
                  value={newItem.category}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      category: event.target.value,
                    }))
                  }
                >
                  <option value="Book">Book</option>
                  <option value="Film">Film</option>
                  <option value="Series">Series</option>
                  <option value="Manga">Manga</option>
                  <option value="Anime">Anime</option>
                  <option value="Game">Game</option>
                </select>
              </div>

              {newItem.category === 'Book' && (
                <>
                  <div>
                    <label className="field-label" htmlFor="fPageTarget">
                      Total pages
                    </label>
                    <input
                      className="field-control"
                      id="fPageTarget"
                      type="text"
                      inputMode="numeric"
                      {...fieldErrorProps('fPageTarget')}
                      value={newItem.pageTarget}
                      onChange={(event) =>
                        setNewItem((state) => ({
                          ...state,
                          pageTarget: event.target.value,
                        }))
                      }
                    />
                    {fieldError('fPageTarget')}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="fCurrentPage">
                      Current page
                    </label>
                    <input
                      className="field-control"
                      id="fCurrentPage"
                      type="text"
                      inputMode="numeric"
                      {...fieldErrorProps('fCurrentPage')}
                      value={newItem.currentPage}
                      onChange={(event) =>
                        setNewItem((state) => ({
                          ...state,
                          currentPage: event.target.value,
                        }))
                      }
                    />
                    {fieldError('fCurrentPage')}
                  </div>
                </>
              )}

              <div>
                <label className="field-label" htmlFor="fDescription">
                  Description
                </label>
                <textarea
                  className="field-control"
                  id="fDescription"
                  value={newItem.description}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Your private description"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="fRating">
                  Rating
                </label>
                <input
                  className="field-control"
                  id="fRating"
                  ref={ratingInput}
                  aria-invalid={drawerErrors.fRating ? true : undefined}
                  aria-describedby={
                    drawerErrors.fRating
                      ? 'fRating-help fRating-error'
                      : 'fRating-help'
                  }
                  onInput={(event) =>
                    setRatingBadInput(event.currentTarget.validity.badInput)
                  }
                  type="number"
                  min="0"
                  max="5"
                  step="0.5"
                  value={newItem.rating}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      rating: event.target.value,
                    }))
                  }
                  placeholder="0–5"
                />
                <p className="field-help" id="fRating-help">
                  Optional. Enter a number from 0 to 5; decimals are allowed.
                </p>
                {fieldError('fRating')}
              </div>

              <div>
                <label className="field-label" htmlFor="fTags">
                  Tags
                </label>
                <input
                  className="field-control"
                  id="fTags"
                  type="text"
                  value={newItem.tags}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      tags: event.target.value,
                    }))
                  }
                  placeholder="e.g. science fiction, favourite"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="fCollections">
                  Collections
                </label>
                <input
                  className="field-control"
                  id="fCollections"
                  type="text"
                  value={newItem.collections}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      collections: event.target.value,
                    }))
                  }
                  placeholder="e.g. favourites, read later"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="fNotes">
                  Private notes
                </label>
                <textarea
                  className="field-control"
                  id="fNotes"
                  value={newItem.notes}
                  onChange={(event) =>
                    setNewItem((state) => ({
                      ...state,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="One note per line"
                />
              </div>

              <div>
                <label className="field-label">Status</label>
                <div className="panel-tools">
                  {Object.entries(STATUS_LABEL).map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      className={`filter-chip ${newItem.status === status ? 'is-selected' : ''}`}
                      aria-pressed={newItem.status === status}
                      onClick={() =>
                        setNewItem((state) => ({ ...state, status }))
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {newItem.category === 'Series' && (
                <section
                  className="series-editor"
                  aria-labelledby="seriesEditorTitle"
                >
                  <div className="series-editor-head">
                    <div>
                      <span className="eyebrow">Series structure</span>
                      <h4 id="seriesEditorTitle">Seasons and episodes</h4>
                      <p>
                        Add the episodes you want to track. Series progress is
                        calculated from episodes marked as watched.
                      </p>
                    </div>
                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={addDraftSeason}
                    >
                      Add season
                    </button>
                  </div>

                  {newItem.seasons.length === 0 ? (
                    <p className="series-editor-empty">
                      No seasons yet. You can save a series without episode
                      tracking, or add a season to track its progress.
                    </p>
                  ) : (
                    <div className="series-editor-list">
                      {newItem.seasons.map((season, seasonIndex) => (
                        <section
                          key={season.id}
                          className="series-draft-season"
                        >
                          <div className="series-draft-head">
                            <h5>Season {seasonIndex + 1}</h5>
                            <button
                              className="mini-btn"
                              type="button"
                              onClick={() => removeDraftSeason(season.id)}
                            >
                              Remove season
                            </button>
                          </div>
                          <label
                            className="field-label"
                            htmlFor={`season-title-${season.id}`}
                          >
                            Season {seasonIndex + 1} title
                          </label>
                          <input
                            className="field-control"
                            id={`season-title-${season.id}`}
                            required
                            {...fieldErrorProps(`season-title-${season.id}`)}
                            value={season.title}
                            onChange={(event) =>
                              updateDraftSeason(season.id, {
                                title: event.target.value,
                              })
                            }
                            placeholder={`Season ${seasonIndex + 1}`}
                          />
                          {fieldError(`season-title-${season.id}`)}
                          <label
                            className="field-label"
                            htmlFor={`season-description-${season.id}`}
                          >
                            Season {seasonIndex + 1} information
                          </label>
                          <textarea
                            className="field-control"
                            id={`season-description-${season.id}`}
                            value={season.description}
                            onChange={(event) =>
                              updateDraftSeason(season.id, {
                                description: event.target.value,
                              })
                            }
                            placeholder="Private notes or a short description"
                          />
                          <label
                            className="field-label"
                            htmlFor={`season-image-${season.id}`}
                          >
                            Season {seasonIndex + 1} image URL
                          </label>
                          <input
                            className="field-control"
                            id={`season-image-${season.id}`}
                            type="url"
                            value={season.imageUrl}
                            onChange={(event) =>
                              updateDraftSeason(season.id, {
                                imageUrl: event.target.value,
                              })
                            }
                            placeholder="https://…"
                          />

                          <div className="series-draft-episodes">
                            <div className="series-draft-head">
                              <h6>Episodes</h6>
                              <button
                                className="mini-btn"
                                type="button"
                                id={`season-add-episode-${season.id}`}
                                aria-describedby={
                                  drawerErrors[
                                    `season-add-episode-${season.id}`
                                  ]
                                    ? `season-add-episode-${season.id}-error`
                                    : undefined
                                }
                                onClick={() => addDraftEpisode(season.id)}
                              >
                                Add episode
                              </button>
                            </div>
                            {fieldError(`season-add-episode-${season.id}`)}
                            {season.episodes.map((episode, episodeIndex) => (
                              <fieldset
                                key={episode.id}
                                className="series-draft-episode"
                              >
                                <legend>Episode {episodeIndex + 1}</legend>
                                <label
                                  className="field-label"
                                  htmlFor={`episode-title-${episode.id}`}
                                >
                                  Episode {episodeIndex + 1} title
                                </label>
                                <input
                                  className="field-control"
                                  id={`episode-title-${episode.id}`}
                                  required
                                  {...fieldErrorProps(
                                    `episode-title-${episode.id}`,
                                  )}
                                  value={episode.title}
                                  onChange={(event) =>
                                    updateDraftEpisode(season.id, episode.id, {
                                      title: event.target.value,
                                    })
                                  }
                                  placeholder="Episode title"
                                />
                                {fieldError(`episode-title-${episode.id}`)}
                                <label
                                  className="field-label"
                                  htmlFor={`episode-description-${episode.id}`}
                                >
                                  Episode {episodeIndex + 1} information
                                </label>
                                <textarea
                                  className="field-control"
                                  id={`episode-description-${episode.id}`}
                                  value={episode.description}
                                  onChange={(event) =>
                                    updateDraftEpisode(season.id, episode.id, {
                                      description: event.target.value,
                                    })
                                  }
                                  placeholder="Private notes or a short description"
                                />
                                <label
                                  className="field-label"
                                  htmlFor={`episode-image-${episode.id}`}
                                >
                                  Episode {episodeIndex + 1} image URL
                                </label>
                                <input
                                  className="field-control"
                                  id={`episode-image-${episode.id}`}
                                  type="url"
                                  value={episode.imageUrl}
                                  onChange={(event) =>
                                    updateDraftEpisode(season.id, episode.id, {
                                      imageUrl: event.target.value,
                                    })
                                  }
                                  placeholder="https://…"
                                />
                                <div className="series-draft-episode-actions">
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={episode.completed}
                                      onChange={(event) =>
                                        updateDraftEpisode(
                                          season.id,
                                          episode.id,
                                          {
                                            completed: event.target.checked,
                                          },
                                        )
                                      }
                                    />{' '}
                                    Watched
                                  </label>
                                  <button
                                    className="mini-btn"
                                    type="button"
                                    onClick={() =>
                                      removeDraftEpisode(season.id, episode.id)
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </fieldset>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                </section>
              )}

              <label
                className="setting-row"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: 0,
                }}
              >
                <div>
                  <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                    Add placeholder cover
                  </strong>
                  <small style={{ color: 'var(--muted)' }}>
                    Uses a neutral cover, never artwork from another item
                  </small>
                </div>
                <label className="switch" style={{ marginLeft: 'auto' }}>
                  <input
                    type="checkbox"
                    checked={newItemUsesPlaceholderCover}
                    onChange={(event) =>
                      setNewItemUsesPlaceholderCover(event.target.checked)
                    }
                  />
                  <i />
                </label>
              </label>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.78rem',
                  color: 'var(--muted)',
                }}
              >
                Manual entry is always available. To search TMDB first, open
                Discover from the sidebar.
              </p>
            </div>

            <div className="add-drawer-foot">
              <button
                className="ghost-btn"
                type="button"
                onClick={closeItemDrawer}
              >
                Cancel
              </button>
              <button className="primary-btn" type="submit">
                Save item
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
