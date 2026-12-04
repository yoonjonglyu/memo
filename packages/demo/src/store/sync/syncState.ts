import { atom } from 'recoil';

import type { StorageEngineType } from '../../repositories/blockRepository';

export type SyncStatus =
  | 'idle'
  | 'offline'
  | 'dirty'
  | 'syncing'
  | 'synced'
  | 'error';

export interface SyncStateProps {
  status: SyncStatus;
  connected: boolean;
  lastSyncedAt: number | null;
  lastError: string | null;
  storageEngine: StorageEngineType;
}

const isOffline =
  typeof navigator !== 'undefined' && navigator.onLine === false;

const SyncState = atom<SyncStateProps>({
  key: 'syncState',
  default: {
    status: isOffline ? 'offline' : 'idle',
    connected: false,
    lastSyncedAt: null,
    lastError: null,
    storageEngine: 'localstorage',
  },
});

export default SyncState;
