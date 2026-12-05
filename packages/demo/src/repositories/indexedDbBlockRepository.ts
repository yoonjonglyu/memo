import {
  type BlockEntity,
  createOnboardingBlocks,
  generateBlockId,
} from '../domain/block';
import { parseBackupPayload, toActiveBlocks } from '../domain/migration';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import {
  type BlockRepository,
  DEFAULT_MEMO_CONFIG,
  pruneExpiredTombstones,
  sortBlocksForStorage,
} from './blockRepository';

const DB_NAME = 'memoflow_db';
const DB_VERSION = 1;
const STORE_BLOCKS = 'blocks';
const STORE_CONFIG = 'config';
const STORE_META = 'meta';
const CONFIG_KEY = 'memo_config';

export class IndexedDBBlockRepository implements BlockRepository {
  readonly engine = 'indexeddb' as const;
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB is not available in this environment.'));
        return;
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_BLOCKS)) {
          db.createObjectStore(STORE_BLOCKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CONFIG)) {
          db.createObjectStore(STORE_CONFIG);
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error('Failed to open IndexedDB.'));
    });
  }

  private getDb(): IDBDatabase {
    if (!this.db) {
      throw new Error('IndexedDBBlockRepository is not initialized.');
    }
    return this.db;
  }

  private runTransaction<T>(
    storeNames: string | string[],
    mode: IDBTransactionMode,
    executor: (
      tx: IDBTransaction,
      resolve: (value: T) => void,
      reject: (reason?: unknown) => void
    ) => void
  ): Promise<T> {
    const db = this.getDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      tx.onerror = () =>
        reject(tx.error ?? new Error('IndexedDB transaction failed.'));
      executor(tx, resolve, reject);
    });
  }

  private async getAllBlocksRaw(): Promise<BlockEntity[]> {
    return this.runTransaction<BlockEntity[]>(
      STORE_BLOCKS,
      'readonly',
      (tx, resolve, reject) => {
        const store = tx.objectStore(STORE_BLOCKS);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as BlockEntity[]) ?? []);
        req.onerror = () => reject(req.error);
      }
    );
  }

  private async putManyBlocks(blocks: BlockEntity[]): Promise<void> {
    return this.runTransaction<void>(
      STORE_BLOCKS,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_BLOCKS);
        blocks.forEach(block => {
          store.put(block);
        });
        tx.oncomplete = () => resolve();
      }
    );
  }

  private async deleteManyBlockIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    return this.runTransaction<void>(
      STORE_BLOCKS,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_BLOCKS);
        ids.forEach(id => {
          store.delete(id);
        });
        tx.oncomplete = () => resolve();
      }
    );
  }

  private async migrateFromLegacyLocalStorage(): Promise<void> {
    const migrated = await this.getMeta<{ migratedAt: number }>('v1_migrated');
    if (migrated) return;

    const existingBlocks = await this.getAllBlocksRaw();
    let seededBlocks: BlockEntity[] | null = null;

    if (typeof localStorage !== 'undefined') {
      const legacyListRaw = localStorage.getItem('MEMO_LIST');
      if (legacyListRaw !== null && existingBlocks.length === 0) {
        try {
          const parsedJson = JSON.parse(legacyListRaw);
          const parsed = parseBackupPayload(parsedJson);
          seededBlocks = parsed.blocks;
        } catch {
          // Ignore corrupted legacy JSON and fall back below
        }
      }

      const legacyConfigRaw = localStorage.getItem('MEMO_CONFIG');
      if (legacyConfigRaw !== null) {
        try {
          const parsedConfig = JSON.parse(legacyConfigRaw) as MemoConfigStateProps;
          if (
            parsedConfig &&
            (parsedConfig.sort === 'latest' || parsedConfig.sort === 'oldest')
          ) {
            await this.setConfigInternal(parsedConfig);
          }
        } catch {
          // Ignore malformed legacy config
        }
      }
    }

    if (seededBlocks && seededBlocks.length > 0) {
      await this.putManyBlocks(seededBlocks);
    } else if (existingBlocks.length === 0 && typeof localStorage !== 'undefined' && localStorage.getItem('MEMO_LIST') === null) {
      await this.putManyBlocks(createOnboardingBlocks());
    } else if (existingBlocks.length === 0 && typeof localStorage === 'undefined') {
      await this.putManyBlocks(createOnboardingBlocks());
    }

    await this.setMetaInternal('v1_migrated', { migratedAt: Date.now() });
  }

  private async setConfigInternal(config: MemoConfigStateProps): Promise<void> {
    return this.runTransaction<void>(
      STORE_CONFIG,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_CONFIG);
        store.put(config, CONFIG_KEY);
        tx.oncomplete = () => resolve();
      }
    );
  }

  private async getMetaInternal<T = unknown>(key: string): Promise<T | null> {
    return this.runTransaction<T | null>(
      STORE_META,
      'readonly',
      (tx, resolve, reject) => {
        const store = tx.objectStore(STORE_META);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => reject(req.error);
      }
    );
  }

  private async setMetaInternal<T = unknown>(
    key: string,
    value: T
  ): Promise<void> {
    return this.runTransaction<void>(
      STORE_META,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_META);
        store.put(value, key);
        tx.oncomplete = () => resolve();
      }
    );
  }

  async init(): Promise<void> {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.db = await this.openDatabase();
      await this.migrateFromLegacyLocalStorage();

      const deviceId = await this.getMetaInternal<string>('deviceId');
      if (!deviceId) {
        await this.setMetaInternal('deviceId', generateBlockId());
      }

      const raw = await this.getAllBlocksRaw();
      const pruned = pruneExpiredTombstones(raw);
      if (pruned.length !== raw.length) {
        const keepIds = new Set(pruned.map(b => b.id));
        const expiredIds = raw.filter(b => !keepIds.has(b.id)).map(b => b.id);
        await this.deleteManyBlockIds(expiredIds);
      }
    })();

    try {
      await this.initPromise;
    } catch (error) {
      this.initPromise = null;
      this.db = null;
      throw error;
    }
  }

  async getAllBlocks(options?: {
    includeDeleted?: boolean;
  }): Promise<BlockEntity[]> {
    await this.init();
    const raw = pruneExpiredTombstones(await this.getAllBlocksRaw());
    if (options?.includeDeleted) {
      return sortBlocksForStorage(raw);
    }
    return toActiveBlocks(raw);
  }

  async getBlockById(id: string): Promise<BlockEntity | null> {
    await this.init();
    return this.runTransaction<BlockEntity | null>(
      STORE_BLOCKS,
      'readonly',
      (tx, resolve, reject) => {
        const store = tx.objectStore(STORE_BLOCKS);
        const req = store.get(id);
        req.onsuccess = () => resolve((req.result as BlockEntity) ?? null);
        req.onerror = () => reject(req.error);
      }
    );
  }

  async upsertBlock(block: BlockEntity): Promise<void> {
    await this.init();
    return this.runTransaction<void>(
      STORE_BLOCKS,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_BLOCKS);
        store.put(block);
        tx.oncomplete = () => resolve();
      }
    );
  }

  async replaceAllBlocks(blocks: BlockEntity[]): Promise<void> {
    await this.init();
    const pruned = pruneExpiredTombstones(blocks);
    return this.runTransaction<void>(
      STORE_BLOCKS,
      'readwrite',
      (tx, resolve) => {
        const store = tx.objectStore(STORE_BLOCKS);
        store.clear();
        pruned.forEach(block => {
          store.put(block);
        });
        tx.oncomplete = () => resolve();
      }
    );
  }

  async softDeleteBlock(
    id: string,
    deletedAt: number = Date.now()
  ): Promise<void> {
    await this.init();
    const existing = await this.getBlockById(id);
    if (!existing) return;

    await this.upsertBlock({
      ...existing,
      deletedAt,
      updatedAt: Math.max(existing.updatedAt, deletedAt),
    });
  }

  async restoreBlock(
    id: string,
    restoredAt: number = Date.now(),
    options?: { clearExpired?: boolean }
  ): Promise<void> {
    await this.init();
    const existing = await this.getBlockById(id);
    if (!existing) return;

    await this.upsertBlock({
      ...existing,
      deletedAt: null,
      ...(options?.clearExpired ? { expiresAt: null } : {}),
      updatedAt: Math.max(existing.updatedAt, restoredAt),
    });
  }

  async hardDeleteBlock(id: string): Promise<void> {
    await this.init();
    await this.deleteManyBlockIds([id]);
  }

  async clearTombstones(): Promise<void> {
    await this.init();
    const raw = await this.getAllBlocksRaw();
    const tombstoneIds = raw
      .filter(block => block.deletedAt !== null)
      .map(block => block.id);
    await this.deleteManyBlockIds(tombstoneIds);
  }

  async getConfig(): Promise<MemoConfigStateProps> {
    await this.init();
    const config = await this.runTransaction<MemoConfigStateProps | null>(
      STORE_CONFIG,
      'readonly',
      (tx, resolve, reject) => {
        const store = tx.objectStore(STORE_CONFIG);
        const req = store.get(CONFIG_KEY);
        req.onsuccess = () =>
          resolve((req.result as MemoConfigStateProps) ?? null);
        req.onerror = () => reject(req.error);
      }
    );
    if (config && (config.sort === 'latest' || config.sort === 'oldest')) {
      return config;
    }
    return { ...DEFAULT_MEMO_CONFIG };
  }

  async setConfig(config: MemoConfigStateProps): Promise<void> {
    await this.init();
    await this.setConfigInternal(config);
  }

  async getMeta<T = unknown>(key: string): Promise<T | null> {
    await this.init();
    return this.getMetaInternal<T>(key);
  }

  async setMeta<T = unknown>(key: string, value: T): Promise<void> {
    await this.init();
    await this.setMetaInternal(key, value);
  }
}
