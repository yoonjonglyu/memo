import type { BlockEntity } from '../domain/block';
import { generateBlockId } from '../domain/block';
import type { BlockRepository } from '../repositories/blockRepository';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import type { FlowLog } from '../store/log/flowLogState';

export type SnapshotReason =
  | 'auto-sync'
  | 'auto-download'
  | 'auto-import'
  | 'auto-rollback'
  | 'manual';

export interface LocalSnapshot {
  id: string;
  createdAt: number;
  reason: SnapshotReason;
  blockCount: number;
  blocks: BlockEntity[];
  config: MemoConfigStateProps;
  logs?: FlowLog[];
}

export const SNAPSHOT_META_KEY = 'local_snapshots';
export const MAX_LOCAL_SNAPSHOTS = 5;

export async function listLocalSnapshots(
  repo: BlockRepository
): Promise<LocalSnapshot[]> {
  const saved = await repo.getMeta<LocalSnapshot[]>(SNAPSHOT_META_KEY);
  if (!Array.isArray(saved)) return [];
  return saved.slice().sort((a, b) => b.createdAt - a.createdAt);
}

export async function captureLocalSnapshot(
  repo: BlockRepository,
  reason: SnapshotReason,
  logs?: FlowLog[]
): Promise<LocalSnapshot> {
  const [blocks, config, existing] = await Promise.all([
    repo.getAllBlocks({ includeDeleted: true }),
    repo.getConfig(),
    listLocalSnapshots(repo),
  ]);

  const activeCount = blocks.filter(b => b.deletedAt === null).length;
  const snapshot: LocalSnapshot = {
    id: generateBlockId(),
    createdAt: Date.now(),
    reason,
    blockCount: activeCount,
    blocks: JSON.parse(JSON.stringify(blocks)) as BlockEntity[],
    config: { ...config },
    ...(logs ? { logs: JSON.parse(JSON.stringify(logs)) as FlowLog[] } : {}),
  };

  const next = [snapshot, ...existing].slice(0, MAX_LOCAL_SNAPSHOTS);
  await repo.setMeta(SNAPSHOT_META_KEY, next);
  return snapshot;
}

export async function restoreLocalSnapshot(
  repo: BlockRepository,
  snapshotId: string,
  currentLogs?: FlowLog[]
): Promise<LocalSnapshot | null> {
  const snapshots = await listLocalSnapshots(repo);
  const target = snapshots.find(s => s.id === snapshotId);
  if (!target) return null;

  // Save a safety snapshot right before rolling back
  await captureLocalSnapshot(repo, 'auto-rollback', currentLogs);

  await repo.replaceAllBlocks(target.blocks);
  if (target.config) {
    await repo.setConfig(target.config);
  }

  return target;
}

export async function deleteLocalSnapshot(
  repo: BlockRepository,
  snapshotId: string
): Promise<void> {
  const snapshots = await listLocalSnapshots(repo);
  const filtered = snapshots.filter(s => s.id !== snapshotId);
  await repo.setMeta(SNAPSHOT_META_KEY, filtered);
}
