import type { BlockRepository, StorageEngineType } from './blockRepository';
import { IndexedDBBlockRepository } from './indexedDbBlockRepository';
import { LocalStorageBlockRepository } from './localStorageBlockRepository';

let activeRepository: BlockRepository | null = null;
let repositoryPromise: Promise<BlockRepository> | null = null;

async function createDefaultRepository(): Promise<BlockRepository> {
  if (typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined') {
    const idbRepo = new IndexedDBBlockRepository();
    try {
      await idbRepo.init();
      return idbRepo;
    } catch {
      // Fallback to localStorage (e.g., private browsing / restricted storage)
    }
  }

  const lsRepo = new LocalStorageBlockRepository();
  await lsRepo.init();
  return lsRepo;
}

export async function getBlockRepository(): Promise<BlockRepository> {
  if (activeRepository) return activeRepository;
  if (!repositoryPromise) {
    repositoryPromise = createDefaultRepository().then(repo => {
      activeRepository = repo;
      return repo;
    });
  }
  return repositoryPromise;
}

export function setBlockRepository(repo: BlockRepository | null): void {
  activeRepository = repo;
  repositoryPromise = null;
}

export function getActiveStorageEngine(): StorageEngineType {
  return activeRepository?.engine ?? 'localstorage';
}
