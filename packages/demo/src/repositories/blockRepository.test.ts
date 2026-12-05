import { BLOCK_REGISTRY } from '../domain/blockRegistry';
import { TOMBSTONE_TTL_MS } from './blockRepository';
import { LocalStorageBlockRepository } from './localStorageBlockRepository';
import { MemoryBlockRepository } from './memoryBlockRepository';

describe('repositories/BlockRepository', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('LocalStorageBlockRepository preserves v1 MEMO_LIST and supports restore/hardDelete', async () => {
    const legacyData = [
      { idx: 'legacy-1', type: 'memo', props: 'Old memo' },
      {
        idx: 'legacy-2',
        type: 'todo',
        props: [{ isAvail: false, todo: 'Legacy task' }],
      },
    ];
    localStorage.setItem('MEMO_LIST', JSON.stringify(legacyData));
    localStorage.setItem('MEMO_CONFIG', JSON.stringify({ sort: 'latest' }));

    const repo = new LocalStorageBlockRepository();
    await repo.init();

    const blocks = await repo.getAllBlocks();
    expect(blocks.map(b => b.id)).toEqual(['legacy-1', 'legacy-2']);
    expect(await repo.getConfig()).toEqual({ sort: 'latest' });

    const deletedAt = Date.now();
    await repo.softDeleteBlock('legacy-1', deletedAt);
    expect((await repo.getAllBlocks()).map(b => b.id)).toEqual(['legacy-2']);

    await repo.restoreBlock('legacy-1', deletedAt + 10);
    expect((await repo.getAllBlocks()).map(b => b.id)).toEqual([
      'legacy-1',
      'legacy-2',
    ]);

    await repo.softDeleteBlock('legacy-1', deletedAt + 20);
    await repo.hardDeleteBlock('legacy-1');
    expect(
      await repo.getAllBlocks({ includeDeleted: true })
    ).toHaveLength(1);
  });

  test('MemoryBlockRepository supports CRUD, restoreBlock(clearExpired), clearTombstones, and 30-day pruning', async () => {
    const repo = new MemoryBlockRepository();
    await repo.init();

    const now = Date.now();
    const created = BLOCK_REGISTRY.memo.createDefault(10, now);
    created.expiresAt = now + 1000;
    await repo.upsertBlock(created);

    await repo.softDeleteBlock(created.id, now);
    await repo.restoreBlock(created.id, now + 50, { clearExpired: true });
    const restored = await repo.getBlockById(created.id);
    expect(restored?.deletedAt).toBeNull();
    expect(restored?.expiresAt).toBeNull();

    await repo.softDeleteBlock(created.id, now + 100);
    await repo.clearTombstones();
    expect(await repo.getBlockById(created.id)).toBeNull();

    const expired = BLOCK_REGISTRY.memo.createDefault(
      11,
      now - TOMBSTONE_TTL_MS - 5000
    );
    await repo.upsertBlock({
      ...expired,
      deletedAt: now - TOMBSTONE_TTL_MS - 1000,
    });
    const afterPrune = await repo.getAllBlocks({ includeDeleted: true });
    expect(afterPrune.find(b => b.id === expired.id)).toBeUndefined();
  });
});
