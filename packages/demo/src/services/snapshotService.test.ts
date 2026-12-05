import { BLOCK_REGISTRY } from '../domain/blockRegistry';
import { MemoryBlockRepository } from '../repositories/memoryBlockRepository';
import {
  captureLocalSnapshot,
  deleteLocalSnapshot,
  listLocalSnapshots,
  MAX_LOCAL_SNAPSHOTS,
  restoreLocalSnapshot,
} from './snapshotService';

describe('services/snapshotService', () => {
  test('captures snapshots with rolling cap and restores previous state safely', async () => {
    const repo = new MemoryBlockRepository();
    await repo.init();

    const firstSnap = await captureLocalSnapshot(repo, 'manual', [
      { id: 'log-1', timestamp: 1000, category: 'status', content: 'Initial' },
    ]);
    expect(firstSnap.blockCount).toBe(4);

    // Mutate repository blocks and config
    const added = BLOCK_REGISTRY.memo.createDefault(99, Date.now());
    await repo.upsertBlock(added);
    await repo.setConfig({ sort: 'latest', theme: 'tetris' });
    expect(await repo.getAllBlocks()).toHaveLength(5);

    // Restore back to firstSnap
    const restored = await restoreLocalSnapshot(repo, firstSnap.id);
    expect(restored).not.toBeNull();
    expect(await repo.getAllBlocks()).toHaveLength(4);
    expect(await repo.getConfig()).toEqual({ sort: 'oldest', theme: 'light' });

    // An auto-rollback safety snapshot should have been captured before restoring
    const snapshots = await listLocalSnapshots(repo);
    expect(snapshots.some(s => s.reason === 'auto-rollback')).toBe(true);
  });

  test('enforces MAX_LOCAL_SNAPSHOTS limit and supports deletion', async () => {
    const repo = new MemoryBlockRepository();
    await repo.init();

    for (let i = 0; i < MAX_LOCAL_SNAPSHOTS + 3; i += 1) {
      await captureLocalSnapshot(repo, 'auto-sync');
    }

    const snapshots = await listLocalSnapshots(repo);
    expect(snapshots).toHaveLength(MAX_LOCAL_SNAPSHOTS);

    await deleteLocalSnapshot(repo, snapshots[0].id);
    expect(await listLocalSnapshots(repo)).toHaveLength(
      MAX_LOCAL_SNAPSHOTS - 1
    );
  });
});
