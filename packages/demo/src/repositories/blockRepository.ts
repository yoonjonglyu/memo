import type { BlockEntity } from '../domain/block';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';

export type StorageEngineType = 'indexeddb' | 'localstorage' | 'memory';

export const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const DEFAULT_MEMO_CONFIG: MemoConfigStateProps = {
  sort: 'oldest',
  theme: 'light',
};

export interface BlockRepository {
  readonly engine: StorageEngineType;
  init(): Promise<void>;
  getAllBlocks(options?: { includeDeleted?: boolean }): Promise<BlockEntity[]>;
  getBlockById(id: string): Promise<BlockEntity | null>;
  upsertBlock(block: BlockEntity): Promise<void>;
  replaceAllBlocks(blocks: BlockEntity[]): Promise<void>;
  softDeleteBlock(id: string, deletedAt?: number): Promise<void>;
  restoreBlock(
    id: string,
    restoredAt?: number,
    options?: { clearExpired?: boolean }
  ): Promise<void>;
  hardDeleteBlock(id: string): Promise<void>;
  clearTombstones(): Promise<void>;
  getConfig(): Promise<MemoConfigStateProps>;
  setConfig(config: MemoConfigStateProps): Promise<void>;
  getMeta<T = unknown>(key: string): Promise<T | null>;
  setMeta<T = unknown>(key: string, value: T): Promise<void>;
}

/**
 * Filters out tombstones whose deletion timestamp is older than `ttlMs`.
 */
export function pruneExpiredTombstones(
  blocks: BlockEntity[],
  now: number = Date.now(),
  ttlMs: number = TOMBSTONE_TTL_MS
): BlockEntity[] {
  return blocks.filter(
    block => block.deletedAt === null || now - block.deletedAt < ttlMs
  );
}

export function sortBlocksForStorage(blocks: BlockEntity[]): BlockEntity[] {
  return blocks.slice().sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.createdAt - b.createdAt;
  });
}
