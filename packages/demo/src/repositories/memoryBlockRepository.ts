import {
  type BlockEntity,
  createOnboardingBlocks,
  generateBlockId,
} from '../domain/block';
import { toActiveBlocks } from '../domain/migration';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import {
  type BlockRepository,
  DEFAULT_MEMO_CONFIG,
  pruneExpiredTombstones,
  sortBlocksForStorage,
} from './blockRepository';

export class MemoryBlockRepository implements BlockRepository {
  readonly engine = 'memory' as const;
  private blocks: BlockEntity[];
  private config: MemoConfigStateProps;
  private meta = new Map<string, unknown>();
  private initialized = false;

  constructor(
    initialBlocks?: BlockEntity[],
    initialConfig: MemoConfigStateProps = DEFAULT_MEMO_CONFIG
  ) {
    this.blocks = initialBlocks ? [...initialBlocks] : [];
    this.config = { ...initialConfig };
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.blocks.length === 0) {
      this.blocks = createOnboardingBlocks();
    }
    if (!this.meta.has('deviceId')) {
      this.meta.set('deviceId', generateBlockId());
    }
    this.initialized = true;
  }

  async getAllBlocks(options?: {
    includeDeleted?: boolean;
  }): Promise<BlockEntity[]> {
    await this.init();
    this.blocks = pruneExpiredTombstones(this.blocks);
    if (options?.includeDeleted) {
      return sortBlocksForStorage(this.blocks);
    }
    return toActiveBlocks(this.blocks);
  }

  async getBlockById(id: string): Promise<BlockEntity | null> {
    await this.init();
    return this.blocks.find(b => b.id === id) ?? null;
  }

  async upsertBlock(block: BlockEntity): Promise<void> {
    await this.init();
    const index = this.blocks.findIndex(b => b.id === block.id);
    if (index >= 0) {
      this.blocks[index] = block;
    } else {
      this.blocks.push(block);
    }
  }

  async replaceAllBlocks(blocks: BlockEntity[]): Promise<void> {
    await this.init();
    this.blocks = pruneExpiredTombstones(blocks);
  }

  async softDeleteBlock(
    id: string,
    deletedAt: number = Date.now()
  ): Promise<void> {
    await this.init();
    this.blocks = this.blocks.map(block =>
      block.id === id
        ? {
            ...block,
            deletedAt,
            updatedAt: Math.max(block.updatedAt, deletedAt),
          }
        : block
    );
  }

  async restoreBlock(
    id: string,
    restoredAt: number = Date.now(),
    options?: { clearExpired?: boolean }
  ): Promise<void> {
    await this.init();
    this.blocks = this.blocks.map(block =>
      block.id === id
        ? {
            ...block,
            deletedAt: null,
            ...(options?.clearExpired ? { expiresAt: null } : {}),
            updatedAt: Math.max(block.updatedAt, restoredAt),
          }
        : block
    );
  }

  async hardDeleteBlock(id: string): Promise<void> {
    await this.init();
    this.blocks = this.blocks.filter(block => block.id !== id);
  }

  async clearTombstones(): Promise<void> {
    await this.init();
    this.blocks = this.blocks.filter(block => block.deletedAt === null);
  }

  async getConfig(): Promise<MemoConfigStateProps> {
    await this.init();
    return { ...this.config };
  }

  async setConfig(config: MemoConfigStateProps): Promise<void> {
    await this.init();
    this.config = { ...config };
  }

  async getMeta<T = unknown>(key: string): Promise<T | null> {
    return (this.meta.get(key) as T) ?? null;
  }

  async setMeta<T = unknown>(key: string, value: T): Promise<void> {
    this.meta.set(key, value);
  }
}
