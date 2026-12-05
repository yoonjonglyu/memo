import type { BlockEntity } from '../domain/block';
import { toActiveBlocks } from '../domain/migration';
import { sortBlocksForStorage } from '../repositories/blockRepository';
import type { FlowLog } from '../store/log/flowLogState';

export interface SyncDiffSummary {
  addedFromLocal: number;
  addedFromRemote: number;
  localWinsUpdated: number;
  remoteWinsUpdated: number;
  localWinsDeleted: number;
  remoteWinsDeleted: number;
  unchanged: number;
  logsAddedFromLocal?: number;
  logsAddedFromRemote?: number;
}

export interface SyncMergeResult {
  mergedBlocks: BlockEntity[];
  activeBlocks: BlockEntity[];
  mergedLogs?: FlowLog[];
  summary: SyncDiffSummary;
  needsRemoteUpload: boolean;
  needsLocalUpdate: boolean;
  upgradedFromLegacy: boolean;
}

function getEffectiveTimestamp(block: BlockEntity): number {
  return Math.max(block.updatedAt, block.deletedAt ?? 0);
}

function areBlocksEquivalent(a: BlockEntity, b: BlockEntity): boolean {
  return (
    a.type === b.type &&
    a.deletedAt === b.deletedAt &&
    a.order === b.order &&
    Boolean(a.pinned) === Boolean(b.pinned) &&
    (a.expiresAt ?? null) === (b.expiresAt ?? null) &&
    (a.size ?? 'normal') === (b.size ?? 'normal') &&
    JSON.stringify(a.props) === JSON.stringify(b.props)
  );
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LOG_COUNT = 1000;

export function mergeLogs(
  localLogs: FlowLog[],
  remoteLogs: FlowLog[],
  now: number = Date.now()
): {
  mergedLogs: FlowLog[];
  addedFromLocal: number;
  addedFromRemote: number;
} {
  const localIds = new Set(localLogs.map(l => l.id));
  const remoteIds = new Set(remoteLogs.map(l => l.id));
  const map = new Map<string, FlowLog>();

  let addedFromLocal = 0;
  let addedFromRemote = 0;

  localLogs.forEach(log => {
    map.set(log.id, log);
    if (!remoteIds.has(log.id)) addedFromLocal += 1;
  });

  remoteLogs.forEach(log => {
    if (!map.has(log.id)) {
      map.set(log.id, log);
    }
    if (!localIds.has(log.id)) addedFromRemote += 1;
  });

  const mergedLogs = Array.from(map.values())
    .filter(
      log => log.category === 'status' || now - log.timestamp < SEVEN_DAYS_MS
    )
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_LOG_COUNT);

  return {
    mergedLogs,
    addedFromLocal,
    addedFromRemote,
  };
}

/**
 * Merges local and remote block collections using per-block Last-Write-Wins (LWW)
 * semantics with soft-delete tombstones (`deletedAt`), plus optional `FlowLog` union merge.
 */
export function mergeBlocksLWW(
  localBlocks: BlockEntity[],
  remoteBlocks: BlockEntity[],
  remoteSchemaVersion: 1 | 2 = 2,
  logOptions?: { localLogs?: FlowLog[]; remoteLogs?: FlowLog[] }
): SyncMergeResult {
  const localMap = new Map<string, BlockEntity>();
  const remoteMap = new Map<string, BlockEntity>();

  localBlocks.forEach(block => {
    localMap.set(block.id, block);
  });
  remoteBlocks.forEach(block => {
    remoteMap.set(block.id, block);
  });

  const allIds = new Set<string>();
  localMap.forEach((_, id) => allIds.add(id));
  remoteMap.forEach((_, id) => allIds.add(id));

  const summary: SyncDiffSummary = {
    addedFromLocal: 0,
    addedFromRemote: 0,
    localWinsUpdated: 0,
    remoteWinsUpdated: 0,
    localWinsDeleted: 0,
    remoteWinsDeleted: 0,
    unchanged: 0,
  };

  const merged: BlockEntity[] = [];

  allIds.forEach(id => {
    const local = localMap.get(id);
    const remote = remoteMap.get(id);

    if (local && !remote) {
      merged.push(local);
      if (local.deletedAt === null) {
        summary.addedFromLocal += 1;
      } else {
        summary.localWinsDeleted += 1;
      }
      return;
    }

    if (!local && remote) {
      merged.push(remote);
      if (remote.deletedAt === null) {
        summary.addedFromRemote += 1;
      } else {
        summary.remoteWinsDeleted += 1;
      }
      return;
    }

    if (!local || !remote) return;

    const localTs = getEffectiveTimestamp(local);
    const remoteTs = getEffectiveTimestamp(remote);

    if (localTs === remoteTs) {
      if (areBlocksEquivalent(local, remote)) {
        merged.push(local);
        summary.unchanged += 1;
      } else {
        merged.push(local);
        if (local.deletedAt !== null) {
          summary.localWinsDeleted += 1;
        } else {
          summary.localWinsUpdated += 1;
        }
      }
      return;
    }

    if (localTs > remoteTs) {
      merged.push(local);
      if (local.deletedAt !== null && remote.deletedAt === null) {
        summary.localWinsDeleted += 1;
      } else if (!areBlocksEquivalent(local, remote)) {
        summary.localWinsUpdated += 1;
      } else {
        summary.unchanged += 1;
      }
      return;
    }

    merged.push(remote);
    if (remote.deletedAt !== null && local.deletedAt === null) {
      summary.remoteWinsDeleted += 1;
    } else if (!areBlocksEquivalent(local, remote)) {
      summary.remoteWinsUpdated += 1;
    } else {
      summary.unchanged += 1;
    }
  });

  const mergedBlocks = sortBlocksForStorage(merged);
  const activeBlocks = toActiveBlocks(mergedBlocks);
  const upgradedFromLegacy = remoteSchemaVersion === 1;

  let mergedLogs: FlowLog[] | undefined;
  let logsAddedFromLocal = 0;
  let logsAddedFromRemote = 0;

  if (logOptions?.localLogs || logOptions?.remoteLogs) {
    const logMerge = mergeLogs(
      logOptions.localLogs ?? [],
      logOptions.remoteLogs ?? []
    );
    mergedLogs = logMerge.mergedLogs;
    logsAddedFromLocal = logMerge.addedFromLocal;
    logsAddedFromRemote = logMerge.addedFromRemote;
    summary.logsAddedFromLocal = logsAddedFromLocal;
    summary.logsAddedFromRemote = logsAddedFromRemote;
  }

  const needsRemoteUpload =
    upgradedFromLegacy ||
    summary.addedFromLocal > 0 ||
    summary.localWinsUpdated > 0 ||
    summary.localWinsDeleted > 0 ||
    logsAddedFromLocal > 0;

  const needsLocalUpdate =
    summary.addedFromRemote > 0 ||
    summary.remoteWinsUpdated > 0 ||
    summary.remoteWinsDeleted > 0 ||
    logsAddedFromRemote > 0;

  return {
    mergedBlocks,
    activeBlocks,
    ...(mergedLogs !== undefined ? { mergedLogs } : {}),
    summary,
    needsRemoteUpload,
    needsLocalUpdate,
    upgradedFromLegacy,
  };
}
