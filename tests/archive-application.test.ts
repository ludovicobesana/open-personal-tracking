import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ArchiveApplication,
  canCompleteItem,
} from '../src/application/archive-application.js';
import { loadLocalArchive } from '../src/application/local-archive-application.js';
import {
  createEmptyArchive,
  createItem,
  type ArchiveSnapshot,
} from '../src/domain/archive.js';

class MemoryArchivePersistence {
  snapshot: ArchiveSnapshot | null = null;

  async load(): Promise<ArchiveSnapshot | null> {
    return this.snapshot;
  }

  async save(snapshot: ArchiveSnapshot): Promise<void> {
    this.snapshot = structuredClone(snapshot);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}

describe('archive application', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates, updates, and reloads items through the persistence boundary', async () => {
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);

    const created = await application.createItem(await application.load(), {
      id: 'dune',
      title: 'Dune',
      category: 'Book',
      progress: { current: 0, target: 688, unit: 'pages' },
      notes: ['Read before the film', 'Revisit the appendix'],
      tags: ['science fiction'],
    });
    const edited = await application.updateItem(created, 'dune', {
      rating: 5,
      notes: ['Read before the film', 'Revisit the appendix'],
      tags: ['science fiction', 'favourite'],
      collections: ['favorites'],
    });
    const updated = await application.updateProgress(edited, 'dune', {
      current: 184,
      target: 688,
      unit: 'pages',
    });

    expect((await application.load()).items[0]).toMatchObject({
      title: 'Dune',
      progress: { current: 184, target: 688, unit: 'pages' },
      notes: ['Read before the film', 'Revisit the appendix'],
      tags: ['science fiction', 'favourite'],
      rating: 5,
    });
    expect(updated.collections[0]).toMatchObject({
      id: 'favorites',
      itemIds: ['dune'],
    });
    expect(updated.history.map((entry) => entry.action)).toEqual([
      'created',
      'updated',
      'updated',
    ]);
  });

  it('persists preferences and removes item references when deleting an item', async () => {
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);
    const archive = createEmptyArchive();
    archive.exportedAt = '2020-01-01T00:00:00.000Z';
    archive.collections.push({
      id: 'favorites',
      name: 'Favorites',
      itemIds: ['dune'],
      createdAt: archive.exportedAt,
      updatedAt: archive.exportedAt,
    });
    const withItem = await application.createItem(archive, {
      id: 'dune',
      title: 'Dune',
      category: 'Book',
      progress: { current: 0, unit: 'pages' },
      collections: ['favorites'],
    });
    const withPreferences = await application.updatePreferences(withItem, {
      displayName: 'Ludovico',
      locale: 'it',
      activities: ['books'],
      favoriteGenres: ['Sci-fi'],
      placeholderCovers: false,
      onboardingCompleted: true,
    });
    const deleted = await application.deleteItem(withPreferences, 'dune');

    expect(withItem.collections[0].itemIds).toEqual(['dune']);
    expect(deleted.items).toEqual([]);
    expect(deleted.collections[0].itemIds).toEqual([]);
    expect(deleted.collections[0].updatedAt).not.toBe(
      withPreferences.collections[0].updatedAt,
    );
    expect(deleted.preferences.displayName).toBe('Ludovico');
    expect(deleted.history.at(-1)?.action).toBe('deleted');
  });

  it('moves legacy onboarding preferences into the archive once', async () => {
    const values = new Map<string, string>([
      [
        'open-personal-tracking.preferences.v1',
        JSON.stringify({
          displayName: 'Ludovico',
          locale: 'it',
          activities: ['books'],
          favoriteGenres: ['Sci-fi'],
          onboardingCompleted: true,
        }),
      ],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      removeItem: (key: string) => values.delete(key),
    });
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);

    const archive = await loadLocalArchive(application);

    expect(archive.preferences).toMatchObject({
      displayName: 'Ludovico',
      locale: 'it',
      onboardingCompleted: true,
    });
    expect(values.has('open-personal-tracking.preferences.v1')).toBe(false);
    expect(persistence.snapshot?.preferences.displayName).toBe('Ludovico');
  });

  it('keeps legacy preferences when their archive migration cannot be saved', async () => {
    const key = 'open-personal-tracking.preferences.v1';
    const values = new Map<string, string>([
      [
        key,
        JSON.stringify({ displayName: 'Ludovico', onboardingCompleted: true }),
      ],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (storageKey: string) => values.get(storageKey) ?? null,
      removeItem: (storageKey: string) => values.delete(storageKey),
    });
    const persistence = new MemoryArchivePersistence();
    persistence.save = async () => {
      throw new Error('Storage is unavailable');
    };

    await expect(
      loadLocalArchive(new ArchiveApplication(persistence)),
    ).rejects.toThrow('Storage is unavailable');
    expect(values.has(key)).toBe(true);
  });

  it('recovers the complete archive from an exported local backup', async () => {
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);
    const created = await application.createItem(await application.load(), {
      id: 'dune',
      title: 'Dune',
      category: 'Book',
      progress: { current: 184, target: 688, unit: 'pages' },
      rating: 5,
      notes: ['Read before the film'],
      tags: ['science fiction'],
      collections: ['favorites'],
      attributes: { creator: 'Frank Herbert' },
    });
    const archive = await application.updatePreferences(created, {
      displayName: 'Ludovico',
      locale: 'it',
      activities: ['books'],
      favoriteGenres: ['Science fiction'],
      placeholderCovers: false,
      onboardingCompleted: true,
    });

    const backup = application.exportBackup(archive);
    await persistence.clear();

    const restored = await application.restoreBackup(
      application.prepareRestore(backup),
    );

    expect(await application.load()).toEqual(restored);
    expect(restored).toEqual(archive);
  });

  it('keeps the current archive when a backup is malformed, invalid, or newer than the app', async () => {
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);
    const archive = await application.createItem(await application.load(), {
      id: 'dune',
      title: 'Dune',
      category: 'Book',
      progress: { current: 0, unit: 'pages' },
    });

    expect(() => application.prepareRestore('{not JSON')).toThrow(
      'Backup file is not valid JSON',
    );
    expect(() =>
      application.prepareRestore(
        JSON.stringify({
          schemaVersion: 2,
          exportedAt: new Date().toISOString(),
          items: [],
        }),
      ),
    ).toThrow('Invalid archive snapshot for the current schema version');
    expect(() =>
      application.prepareRestore(
        JSON.stringify({
          schemaVersion: 3,
          exportedAt: new Date().toISOString(),
          items: [],
          collections: [],
          history: [],
        }),
      ),
    ).toThrow('Unsupported archive schema version: 3');

    expect(await application.load()).toEqual(archive);
  });

  it('keeps the current archive when a validated backup cannot be persisted', async () => {
    const persistence = new MemoryArchivePersistence();
    const application = new ArchiveApplication(persistence);
    const current = await application.createItem(await application.load(), {
      id: 'dune',
      title: 'Dune',
      category: 'Book',
      progress: { current: 0, unit: 'pages' },
    });
    const replacement = createEmptyArchive();
    replacement.items.push(
      createItem({
        id: 'earthsea',
        title: 'A Wizard of Earthsea',
        category: 'Book',
        progress: { current: 0, unit: 'pages' },
      }),
    );
    persistence.save = async () => {
      throw new Error('Storage is unavailable');
    };

    await expect(application.restoreBackup(replacement)).rejects.toThrow(
      'Storage is unavailable',
    );
    expect(await application.load()).toEqual(current);
  });
});

describe('mark as complete', () => {
  it('updates status, progress and history in one persisted operation', async () => {
    const application = new ArchiveApplication(new MemoryArchivePersistence());
    const archive = await application.createItem(await application.load(), {
      id: 'book',
      title: 'Book',
      category: 'Book',
      status: 'in_progress',
      progress: { current: 184, target: 688, unit: 'pages' },
      rating: 4,
      notes: ['Keep this'],
      collections: ['reading'],
    });
    expect(canCompleteItem(archive.items[0])).toBe(true);
    const completed = await application.completeItem(archive, 'book');
    expect(completed.items[0]).toMatchObject({
      status: 'completed',
      progress: { current: 688, target: 688, unit: 'pages' },
      rating: 4,
      notes: ['Keep this'],
      collections: ['reading'],
    });
    expect(completed.history.at(-1)?.action).toBe('completed');
    expect(await application.load()).toEqual(completed);
    expect(canCompleteItem(completed.items[0])).toBe(false);
  });

  it('does not invent a target or modify an ineligible item', async () => {
    const application = new ArchiveApplication(new MemoryArchivePersistence());
    const archive = await application.createItem(await application.load(), {
      id: 'unknown',
      title: 'Unknown length',
      category: 'Book',
      status: 'in_progress',
      progress: { current: 10, unit: 'pages' },
    });
    expect(canCompleteItem(archive.items[0])).toBe(false);
    await expect(application.completeItem(archive, 'unknown')).rejects.toThrow(
      'This item cannot be completed automatically',
    );
    expect(await application.load()).toEqual(archive);
  });
});
