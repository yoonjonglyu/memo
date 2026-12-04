import { BLOCK_REGISTRY } from '../domain/blockRegistry';
import { TOMBSTONE_TTL_MS } from './blockRepository';
import { LocalStorageBlockRepository } from './localStorageBlockRepository';
import { MemoryBlockRepository } from './memoryBlockRepository';

describe('repositories/BlockRepository', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('LocalStorageBlockRepository preserves existing v1 MEMO_LIST data and separates tombstones', async () => {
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
    const activeAfterDelete = await repo.getAllBlocks();
    const allIncludingDeleted = await repo.getAllBlocks({
      includeDeleted: true,
    });

    expect(activeAfterDelete.map(b => b.id)).toEqual(['legacy-2']);
    expect(allIncludingDeleted).toHaveLength(2);

    const persistedActive = JSON.parse(localStorage.getItem('MEMO_LIST') || '[]');
    const persistedTombstones = JSON.parse(
      localStorage.getItem('MEMO_TOMBSTONES') || '[]'
    );
    expect(persistedActive).toHaveLength(1);
    expect(persistedTombstones).toHaveLength(1);
    expect(persistedTombstones[0].id).toBe('legacy-1');
  });

  test('MemoryBlockRepository supports CRUD, soft deletion, and 30-day tombstone pruning', async () => {
    const repo = new MemoryBlockRepository();
    await repo.init();

    const initial = await repo.getAllBlocks();
    expect(initial).toHaveLength(4);

    const now = Date.now();
    const created = BLOCK_REGISTRY.memo.createDefault(10, now);
    if (created.type === 'memo') {
      created.props = 'New block';
    }
    await repo.upsertBlock(created);
    expect(await repo.getBlockById(created.id)).toMatchObject({
      id: created.id,
      props: 'New block',
    });

    await repo.softDeleteBlock(created.id, now);
    const active = await repo.getAllBlocks();
    expect(active.find(b => b.id === created.id)).toBeUndefined();

    const withDeleted = await repo.getAllBlocks({ includeDeleted: true });
    expect(withDeleted.find(b => b.id === created.id)?.deletedAt).toBe(now);

    const expired = BLOCK_REGISTRY.memo.createDefault(11, now - TOMBSTONE_TTL_MS - 5000);
    await repo.upsertBlock({
      ...expired,
      deletedAt: now - TOMBSTONE_TTL_MS - 1000,
    });
    const afterPrune = await repo.getAllBlocks({ includeDeleted: true });
    expect(afterPrune.find(b => b.id === expired.id)).toBeUndefined();
  });
});
