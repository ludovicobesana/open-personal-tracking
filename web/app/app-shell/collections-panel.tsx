'use client';

import { useRef, useState } from 'react';
import type { ArchiveApplication } from '../../../src/application/archive-application';
import type { ArchiveSnapshot, Collection } from '../../../src/domain/archive';

type CollectionsPanelProps = {
  archive: ArchiveSnapshot;
  application: ArchiveApplication;
  onArchiveChange: (archive: ArchiveSnapshot) => void;
  onOpenItem: (id: string) => void;
};

export function CollectionsPanel({
  archive,
  application,
  onArchiveChange,
  onOpenItem,
}: CollectionsPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const saving = useRef(false);
  const selected = archive.collections.find((entry) => entry.id === selectedId);
  const members = selected
    ? archive.items.filter((item) => selected.itemIds.includes(item.id))
    : [];
  const matching = selected
    ? archive.items.filter(
        (item) =>
          !selected.itemIds.includes(item.id) &&
          item.title.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : [];

  function select(collection: Collection) {
    setSelectedId(collection.id);
    setCreating(false);
    setName(collection.name);
    setDescription(collection.description ?? '');
    setQuery('');
    setError('');
    setFeedback('');
  }

  function startCreate() {
    setSelectedId(null);
    setCreating(true);
    setName('');
    setDescription('');
    setQuery('');
    setError('');
    setFeedback('');
  }

  async function save(
    operation: () => Promise<ArchiveSnapshot>,
    message: string,
    after?: (next: ArchiveSnapshot) => void,
  ) {
    if (saving.current) return;
    saving.current = true;
    setPending(true);
    setError('');
    setFeedback('');
    try {
      const next = await operation();
      onArchiveChange(next);
      after?.(next);
      setFeedback(message);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Could not save your collection.',
      );
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <div className="screen-hero">
        <div>
          <h2>Collections</h2>
          <p>Organize your tracked items into shelves stored on this device.</p>
        </div>
        <button
          className="primary-btn"
          type="button"
          disabled={pending}
          onClick={startCreate}
        >
          New collection
        </button>
      </div>
      <p role="status">{feedback}</p>
      <p role="alert">{error}</p>
      <section className="detail-page-card" aria-label="Saved collections">
        {archive.collections.length === 0 ? (
          <p className="empty-state">
            No collections yet. Create one to organize your items.
          </p>
        ) : (
          <ul className="collection-list">
            {archive.collections.map((collection) => (
              <li key={collection.id}>
                <button
                  className="filter-chip"
                  type="button"
                  aria-pressed={selectedId === collection.id}
                  disabled={pending}
                  onClick={() => select(collection)}
                >
                  {collection.name} ({collection.itemIds.length})
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {creating || selected ? (
        <section
          className="detail-page-card"
          aria-label={creating ? 'Create collection' : 'Edit collection'}
        >
          <h3>{creating ? 'Create collection' : 'Edit collection'}</h3>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (creating) {
                void save(
                  () =>
                    application.createCollection(archive, name, description),
                  'Collection created.',
                  (next) => {
                    const created = next.collections.at(-1);
                    if (created) select(created);
                  },
                );
              } else if (selected) {
                void save(
                  () =>
                    application.renameCollection(
                      archive,
                      selected.id,
                      name,
                      description,
                    ),
                  'Collection updated.',
                );
              }
            }}
          >
            <label className="field-label" htmlFor="collection-name">
              Name
            </label>
            <input
              id="collection-name"
              className="field-control"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={pending}
            />
            <label className="field-label" htmlFor="collection-description">
              Description (optional)
            </label>
            <textarea
              id="collection-description"
              className="field-control"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={pending}
            />
            <div className="panel-tools">
              <button className="primary-btn" type="submit" disabled={pending}>
                {creating ? 'Create collection' : 'Save collection'}
              </button>
              {selected ? (
                <button
                  className="filter-chip"
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Delete “${selected.name}”? Tracked items will not be deleted.`,
                      )
                    )
                      return;
                    void save(
                      () => application.deleteCollection(archive, selected.id),
                      'Collection deleted.',
                      () => {
                        setSelectedId(null);
                        setCreating(false);
                      },
                    );
                  }}
                >
                  Delete collection
                </button>
              ) : (
                <button
                  className="filter-chip"
                  type="button"
                  disabled={pending}
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      ) : null}
      {selected ? (
        <section className="detail-page-card" aria-label="Collection items">
          <h3>Items in {selected.name}</h3>
          {members.length === 0 ? (
            <p>No items in this collection.</p>
          ) : (
            <ul className="collection-list">
              {members.map((item) => (
                <li key={item.id}>
                  <button
                    className="filter-chip"
                    type="button"
                    disabled={pending}
                    onClick={() => onOpenItem(item.id)}
                  >
                    {item.title}
                  </button>
                  <button
                    className="filter-chip"
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      void save(
                        () =>
                          application.setCollectionMembership(
                            archive,
                            selected.id,
                            item.id,
                            false,
                          ),
                        'Item removed from collection.',
                      )
                    }
                    aria-label={`Remove ${item.title}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="field-label" htmlFor="collection-search">
            Find items to add
          </label>
          <input
            id="collection-search"
            className="field-control"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={pending}
          />
          {matching.length === 0 ? (
            <p>No matching items to add.</p>
          ) : (
            <ul className="collection-list">
              {matching.map((item) => (
                <li key={item.id}>
                  <span>{item.title}</span>
                  <button
                    className="filter-chip"
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      void save(
                        () =>
                          application.setCollectionMembership(
                            archive,
                            selected.id,
                            item.id,
                            true,
                          ),
                        'Item added to collection.',
                      )
                    }
                    aria-label={`Add ${item.title}`}
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
