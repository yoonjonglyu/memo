import {
  type BlockEntity,
  createOnboardingBlocks,
  generateBlockId,
} from '../domain/block';
import {
  normalizeBlock,
  parseBackupPayload,
  toActiveBlocks,
} from '../domain/migration';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import {
  type BlockRepository,
  DEFAULT_MEMO_CONFIG,
  pruneExpiredTombstones,
  sortBlocksForStorage,
} from './blockRepository';

const KEY_MEMO_LIST = 'MEMO_LIST';
const KEY_MEMO_CONFIG = 'MEMO_CONFIG';
const KEY_MEMO_TOMBSTONES = 'MEMO_TOMBSTONES';
const KEY_MEMO_META = 'MEMO_META';

export class LocalStorageBlockRepository implements BlockRepository {
  readonly engine = 'localstorage' as const;
  private initialized = false;

  private readJson<T>(key: string): T | null {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private writeJson(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
  }

  private loadAllBlocksInternal(): BlockEntity[] {
    const rawActive = this.readJson<unknown>(KEY_MEMO_LIST);
    const active: BlockEntity[] = [];

    if (Array.isArray(rawActive)) {
      rawActive.forEach((item, idx) => {
        const normalized = normalizeBlock(item, idx);
        if (normalized && normalized.deletedAt === null) {
          active.push(normalized);
        }
      });
    } else if (rawActive && typeof rawActive === 'object') {
      try {
        const parsed = parseBackupPayload(rawActive);
        parsed.blocks.forEach(block => {
          if (block.deletedAt === null) active.push(block);
        });
      } catch {
        // Ignore malformed legacy object
      }
    }

    const rawTombstones = this.readJson<unknown>(KEY_MEMO_TOMBSTONES);
    const tombstones: BlockEntity[] = [];
    if (Array.isArray(rawTombstones)) {
      rawTombstones.forEach((item, idx) => {
        const normalized = normalizeBlock(item, idx);
        if (normalized && normalized.deletedAt !== null) {
          tombstones.push(normalized);
        }
      });
    }

    return pruneExpiredTombstones([...active, ...tombstones]);
  }

  private persistBlocksInternal(blocks: BlockEntity[]): void {
    const pruned = pruneExpiredTombstones(blocks);
    const active = toActiveBlocks(pruned);
    const tombstones = pruned.filter(block => block.deletedAt !== null);

    this.writeJson(KEY_MEMO_LIST, active);
    this.writeJson(KEY_MEMO_TOMBSTONES, tombstones);
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const existingList = localStorage.getItem(KEY_MEMO_LIST);
    if (existingList === null) {
      const onboarding = createOnboardingBlocks();
      this.persistBlocksInternal(onboarding);
    } else {
      // Normalize in-place only for tombstones cleanup without erasing legacy v1 compatibility
      const pruned = this.loadAllBlocksInternal();
      this.writeJson(
        KEY_MEMO_TOMBSTONES,
        pruned.filter(block => block.deletedAt !== null)
      );
    }

    const existingConfig = localStorage.getItem(KEY_MEMO_CONFIG);
    if (existingConfig === null) {
      this.writeJson(KEY_MEMO_CONFIG, DEFAULT_MEMO_CONFIG);
    }

    const existingDeviceId = await this.getMeta<string>('deviceId');
    if (!existingDeviceId) {
      await this.setMeta('deviceId', generateBlockId());
    }

    this.initialized = true;
  }

  async getAllBlocks(options?: {
    includeDeleted?: boolean;
  }): Promise<BlockEntity[]> {
    await this.init();
    const all = this.loadAllBlocksInternal();
    if (options?.includeDeleted) {
      return sortBlocksForStorage(all);
    }
    return toActiveBlocks(all);
  }

  async getBlockById(id: string): Promise<BlockEntity | null> {
    await this.init();
    const all = this.loadAllBlocksInternal();
    return all.find(block => block.id === id) ?? null;
  }

  async upsertBlock(block: BlockEntity): Promise<void> {
    await this.init();
    const all = this.loadAllBlocksInternal();
    const index = all.findIndex(item => item.id === block.id);
    if (index >= 0) {
      all[index] = block;
    } else {
      all.push(block);
    }
    this.persistBlocksInternal(all);
  }

  async replaceAllBlocks(blocks: BlockEntity[]): Promise<void> {
    await this.init();
    this.persistBlocksInternal(blocks);
  }

  async softDeleteBlock(
    id: string,
    deletedAt: number = Date.now()
  ): Promise<void> {
    await this.init();
    const all = this.loadAllBlocksInternal();
    const target = all.find(block => block.id === id);
    if (!target) return;

    const updated = all.map(block =>
      block.id === id
        ? {
            ...block,
            deletedAt,
            updatedAt: Math.max(block.updatedAt, deletedAt),
          }
        : block
    );
    this.persistBlocksInternal(updated);
  }

  async restoreBlock(
    id: string,
    restoredAt: number = Date.now(),
    options?: { clearExpired?: boolean }
  ): Promise<void> {
    await this.init();
    const all = this.loadAllBlocksInternal();
    const updated = all.map(block =>
      block.id === id
        ? {
            ...block,
            deletedAt: null,
            ...(options?.clearExpired ? { expiresAt: null } : {}),
            updatedAt: Math.max(block.updatedAt, restoredAt),
          }
        : block
    );
    this.persistBlocksInternal(updated);
  }

  async hardDeleteBlock(id: string): Promise<void> {
    await this.init();
    const all = this.loadAllBlocksInternal().filter(block => block.id !== id);
    this.persistBlocksInternal(all);
  }

  async clearTombstones(): Promise<void> {
    await this.init();
    const active = this.loadAllBlocksInternal().filter(
      block => block.deletedAt === null
    );
    this.persistBlocksInternal(active);
  }

  async getConfig(): Promise<MemoConfigStateProps> {
    await this.init();
    const saved = this.readJson<MemoConfigStateProps>(KEY_MEMO_CONFIG);
    if (saved && (saved.sort === 'latest' || saved.sort === 'oldest')) {
      return saved;
    }
    return { ...DEFAULT_MEMO_CONFIG };
  }

  async setConfig(config: MemoConfigStateProps): Promise<void> {
    await this.init();
    this.writeJson(KEY_MEMO_CONFIG, config);
  }

  async getMeta<T = unknown>(key: string): Promise<T | null> {
    const meta = this.readJson<Record<string, unknown>>(KEY_MEMO_META) ?? {};
    return (meta[key] as T) ?? null;
  }

  async setMeta<T = unknown>(key: string, value: T): Promise<void> {
    const meta = this.readJson<Record<string, unknown>>(KEY_MEMO_META) ?? {};
    meta[key] = value;
    this.writeJson(KEY_MEMO_META, meta);
  }
}
