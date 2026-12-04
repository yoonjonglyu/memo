import type { BlockEntity } from '../domain/block';
import { toActiveBlocks } from '../domain/migration';
import { sortBlocksForStorage } from '../repositories/blockRepository';

export interface SyncDiffSummary {
  addedFromLocal: number;
  addedFromRemote: number;
  localWinsUpdated: number;
  remoteWinsUpdated: number;
  localWinsDeleted: number;
  remoteWinsDeleted: number;
  unchanged: number;
}

export interface SyncMergeResult {
  mergedBlocks: BlockEntity[];
  activeBlocks: BlockEntity[];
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
    JSON.stringify(a.props) === JSON.stringify(b.props)
  );
}

/**
 * Merges local and remote block collections using per-block Last-Write-Wins (LWW)
 * semantics with soft-delete tombstones (`deletedAt`).
 */
export function mergeBlocksLWW(
  localBlocks: BlockEntity[],
  remoteBlocks: BlockEntity[],
  remoteSchemaVersion: 1 | 2 = 2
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
        // Tie-breaker: preserve local edit on identical timestamps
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

    // remoteTs > localTs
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

  const needsRemoteUpload =
    upgradedFromLegacy ||
    summary.addedFromLocal > 0 ||
    summary.localWinsUpdated > 0 ||
    summary.localWinsDeleted > 0;

  const needsLocalUpdate =
    summary.addedFromRemote > 0 ||
    summary.remoteWinsUpdated > 0 ||
    summary.remoteWinsDeleted > 0;

  return {
    mergedBlocks,
    activeBlocks,
    summary,
    needsRemoteUpload,
    needsLocalUpdate,
    upgradedFromLegacy,
  };
}
