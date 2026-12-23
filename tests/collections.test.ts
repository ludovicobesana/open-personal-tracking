import { describe, expect, it, vi } from 'vitest';
import {
  ArchiveApplication,
  collectionNamesForEditor,
  resolveCollectionNames,
} from '../src/application/archive-application.js';
import {
  createEmptyArchive,
  type ArchiveSnapshot,
} from '../src/domain/archive.js';

function setup() {
  let stored = createEmptyArchive();
  const persistence = {
    load: async () => structuredClone(stored),
    save: vi.fn(async (value: ArchiveSnapshot) => {
      stored = structuredClone(value);
    }),
    clear: async () => {
      stored = createEmptyArchive();
    },
  };
  return { application: new ArchiveApplication(persistence), persistence };
}

describe('local collection management', () => {
  it('creates, renames, assigns, removes and deletes without deleting tracked items', async () => {
    const { application } = setup();
    const empty = await application.load();
    const created = await application.createCollection(
      empty,
      '  Reading  ',
      ' Books ',
    );
    expect(created.collections[0]).toMatchObject({
      name: 'Reading',
      description: 'Books',
      itemIds: [],
    });
    const id = created.collections[0].id;
    const withItem = await application.createItem(created, {
      title: 'Book fixture',
      category: 'Book',
      progress: { current: 0, target: 100, unit: 'pages' },
      collections: resolveCollectionNames(created, ['reading']),
    });
    const itemId = withItem.items[0].id;
    expect(withItem.collections[0].itemIds).toEqual([itemId]);
    const renamed = await application.renameCollection(
      withItem,
      id,
      'Finished reads',
      'New description',
    );
    expect(renamed.collections[0]).toMatchObject({
      id,
      name: 'Finished reads',
      itemIds: [itemId],
    });
    expect(collectionNamesForEditor(renamed, [id])).toEqual(['Finished reads']);
    const removed = await application.setCollectionMembership(
      renamed,
      id,
      itemId,
      false,
    );
    expect(removed.items[0].collections).toEqual([]);
    expect(removed.collections[0].itemIds).toEqual([]);
    const assigned = await application.setCollectionMembership(
      removed,
      id,
      itemId,
      true,
    );
    const repeated = await application.setCollectionMembership(
      assigned,
      id,
      itemId,
      true,
    );
    expect(repeated.items[0].collections).toEqual([id]);
    expect(repeated.collections[0].itemIds).toEqual([itemId]);
    const backup = application.exportBackup(repeated);
    const restored = await application.restoreBackup(
      application.prepareRestore(backup),
    );
    expect(restored.collections).toEqual(repeated.collections);
    expect(restored.items).toEqual(repeated.items);
    const deleted = await application.deleteCollection(restored, id);
    expect(deleted.collections).toEqual([]);
    expect(deleted.items[0]).toMatchObject({
      id: itemId,
      collections: [],
      title: 'Book fixture',
    });
    expect(await application.load()).toEqual(deleted);
  });

  it('rejects duplicate and empty names, missing IDs and failed persistence atomically', async () => {
    const { application, persistence } = setup();
    const archive = await application.createCollection(
      await application.load(),
      'Reading',
    );
    const before = structuredClone(archive);
    await expect(
      application.createCollection(archive, ' reading '),
    ).rejects.toThrow('already exists');
    await expect(application.createCollection(archive, ' ')).rejects.toThrow(
      'Enter a collection name',
    );
    await expect(application.createCollection(archive, 'a, b')).rejects.toThrow(
      'commas',
    );
    await expect(
      application.deleteCollection(archive, 'missing'),
    ).rejects.toThrow('no longer exists');
    persistence.save.mockRejectedValueOnce(new Error('quota'));
    await expect(
      application.renameCollection(
        archive,
        archive.collections[0].id,
        'Renamed',
      ),
    ).rejects.toThrow('quota');
    expect(archive).toEqual(before);
    expect(await application.load()).toEqual(before);
  });
});
