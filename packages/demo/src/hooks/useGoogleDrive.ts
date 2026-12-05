import { useState } from 'react';
import { useRecoilState } from 'recoil';

import {
  createBackupPayload,
  parseBackupPayload,
} from '../domain/migration';
import { getBlockRepository } from '../repositories';
import { fetchRemoteBackup, uploadFlow } from '../services/driveService';
import { captureLocalSnapshot } from '../services/snapshotService';
import {
  mergeBlocksLWW,
  mergeLogs,
  type SyncMergeResult,
} from '../services/syncEngine';
import { FlowLogState } from '../store/log/flowLogState';
import SyncState from '../store/sync/syncState';

import useGoogleAuth from './useGoogleAuth';
import useLog from './useLog';
import useMemo from './useMemo';

let cachedAccessToken: string | null = null;

export interface SyncPreviewState {
  remoteExists: boolean;
  mergeResult: SyncMergeResult;
}

export interface SyncFeedback {
  type: 'success' | 'error' | 'info';
  message: string;
}

const useGoogleDrive = () => {
  const { initMemo } = useMemo();
  const { addActivityLog } = useLog();
  const { signIn } = useGoogleAuth();
  const [flowLogs, setFlowLogs] = useRecoilState(FlowLogState);
  const [syncState, setSyncState] = useRecoilState(SyncState);
  const [feedback, setFeedback] = useState<SyncFeedback | null>(null);

  const clearFeedback = () => setFeedback(null);

  const getErrorMessage = (error: unknown, fallback: string): string => {
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  };

  const connect = async () => {
    try {
      const token = await signIn();
      if (!token) {
        setFeedback({
          type: 'error',
          message: 'Google Sign-In was cancelled or failed.',
        });
        return null;
      }

      cachedAccessToken = token;
      setSyncState(prev => ({
        ...prev,
        connected: true,
        lastError: null,
        status:
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : prev.status === 'error'
            ? 'idle'
            : prev.status,
      }));
      setFeedback({
        type: 'success',
        message: 'Connected to Google Drive.',
      });
      return token;
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to connect Google Drive.');
      setSyncState(prev => ({
        ...prev,
        status: 'error',
        lastError: message,
      }));
      setFeedback({ type: 'error', message });
      return null;
    }
  };

  const previewSync = async (): Promise<SyncPreviewState | null> => {
    const token = cachedAccessToken;
    if (!token) {
      setFeedback({
        type: 'error',
        message: 'Please connect Google Drive first.',
      });
      return null;
    }

    const prevStatus = syncState.status;
    setSyncState(prev => ({ ...prev, status: 'syncing', lastError: null }));

    try {
      const repo = await getBlockRepository();
      const [localAll, remote] = await Promise.all([
        repo.getAllBlocks({ includeDeleted: true }),
        fetchRemoteBackup(token),
      ]);

      let mergeResult: SyncMergeResult;
      if (!remote.exists) {
        mergeResult = mergeBlocksLWW(localAll, [], 2, {
          localLogs: flowLogs,
          remoteLogs: [],
        });
      } else {
        const parsed = parseBackupPayload(remote.rawData, {
          defaultTimestamp: remote.modifiedTime ?? Date.now(),
        });
        mergeResult = mergeBlocksLWW(
          localAll,
          parsed.blocks,
          parsed.schemaVersion,
          {
            localLogs: flowLogs,
            remoteLogs: parsed.logs ?? [],
          }
        );
      }

      setSyncState(prev => ({
        ...prev,
        status: prevStatus === 'syncing' ? 'idle' : prevStatus,
      }));

      return {
        remoteExists: remote.exists,
        mergeResult,
      };
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Failed to inspect Google Drive backup.'
      );
      setSyncState(prev => ({
        ...prev,
        status: 'error',
        lastError: message,
      }));
      setFeedback({ type: 'error', message });
      return null;
    }
  };

  const executeSmartSync = async (
    existingPreview?: SyncPreviewState | null
  ): Promise<boolean> => {
    const token = cachedAccessToken;
    if (!token) {
      setFeedback({
        type: 'error',
        message: 'Please connect Google Drive first.',
      });
      return false;
    }

    const preview = existingPreview ?? (await previewSync());
    if (!preview) return false;

    setSyncState(prev => ({ ...prev, status: 'syncing', lastError: null }));

    try {
      const repo = await getBlockRepository();
      const { mergeResult, remoteExists } = preview;

      if (mergeResult.needsLocalUpdate || mergeResult.upgradedFromLegacy) {
        await captureLocalSnapshot(repo, 'auto-sync', flowLogs);
        await repo.replaceAllBlocks(mergeResult.mergedBlocks);
      }

      if (mergeResult.mergedLogs) {
        setFlowLogs(mergeResult.mergedLogs);
      }

      if (mergeResult.needsRemoteUpload || !remoteExists) {
        const [config, deviceId] = await Promise.all([
          repo.getConfig(),
          repo.getMeta<string>('deviceId'),
        ]);
        const payload = createBackupPayload(
          mergeResult.mergedBlocks,
          config,
          deviceId ?? undefined,
          mergeResult.mergedLogs ?? flowLogs
        );
        await uploadFlow(token, payload);
      }

      const syncedAt = Date.now();
      await repo.setMeta('lastSyncedAt', syncedAt);
      await initMemo();

      setSyncState(prev => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: syncedAt,
        lastError: null,
      }));

      addActivityLog(
        'Smart sync completed with Google Drive',
        'sync',
        'system',
        'm'
      );
      setFeedback({
        type: 'success',
        message: 'Smart sync completed.',
      });
      return true;
    } catch (error) {
      const message = getErrorMessage(error, 'Smart sync failed.');
      setSyncState(prev => ({
        ...prev,
        status: 'error',
        lastError: message,
      }));
      setFeedback({ type: 'error', message });
      return false;
    }
  };

  const download = async (): Promise<boolean> => {
    const token = cachedAccessToken;
    if (!token) return false;

    setSyncState(prev => ({ ...prev, status: 'syncing', lastError: null }));

    try {
      const remote = await fetchRemoteBackup(token);
      if (!remote.exists) {
        setSyncState(prev => ({ ...prev, status: 'idle' }));
        setFeedback({
          type: 'info',
          message: 'No backup file found in Google Drive.',
        });
        return false;
      }

      const parsed = parseBackupPayload(remote.rawData, {
        defaultTimestamp: remote.modifiedTime ?? Date.now(),
      });
      const repo = await getBlockRepository();
      await captureLocalSnapshot(repo, 'auto-download', flowLogs);
      await repo.replaceAllBlocks(parsed.blocks);
      if (parsed.config) {
        await repo.setConfig(parsed.config);
      }
      if (parsed.logs) {
        setFlowLogs(mergeLogs([], parsed.logs).mergedLogs);
      }

      const syncedAt = Date.now();
      await repo.setMeta('lastSyncedAt', syncedAt);
      await initMemo();

      setSyncState(prev => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: syncedAt,
        lastError: null,
      }));
      addActivityLog(
        'Backup downloaded from Google Drive',
        'sync',
        'system',
        'm2'
      );
      setFeedback({
        type: 'success',
        message: 'Backup data loaded from Google Drive.',
      });
      return true;
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Failed to download backup from Google Drive.'
      );
      setSyncState(prev => ({
        ...prev,
        status: 'error',
        lastError: message,
      }));
      setFeedback({ type: 'error', message });
      return false;
    }
  };

  const upload = async (): Promise<boolean> => {
    const token = cachedAccessToken;
    if (!token) return false;

    setSyncState(prev => ({ ...prev, status: 'syncing', lastError: null }));

    try {
      const repo = await getBlockRepository();
      const [allBlocks, config, deviceId] = await Promise.all([
        repo.getAllBlocks({ includeDeleted: true }),
        repo.getConfig(),
        repo.getMeta<string>('deviceId'),
      ]);

      const payload = createBackupPayload(
        allBlocks,
        config,
        deviceId ?? undefined,
        flowLogs
      );
      await uploadFlow(token, payload);

      const syncedAt = Date.now();
      await repo.setMeta('lastSyncedAt', syncedAt);

      setSyncState(prev => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: syncedAt,
        lastError: null,
      }));
      addActivityLog('Backup uploaded to Google Drive', 'sync', 'system', 'm');
      setFeedback({
        type: 'success',
        message: 'Backup data uploaded to Google Drive.',
      });
      return true;
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Failed to upload backup to Google Drive.'
      );
      setSyncState(prev => ({
        ...prev,
        status: 'error',
        lastError: message,
      }));
      setFeedback({ type: 'error', message });
      return false;
    }
  };

  return {
    connected: syncState.connected,
    syncState,
    feedback,
    clearFeedback,
    connect,
    previewSync,
    executeSmartSync,
    upload,
    download,
  };
};

export default useGoogleDrive;
