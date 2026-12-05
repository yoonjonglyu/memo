import { toActiveBlocks } from './migration';
import type { BlockEntity, BlockType } from './types';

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

function getEffectiveTs(block: BlockEntity): number {
  return Math.max(block.updatedAt, block.deletedAt ?? 0);
}

function areEqual(a: BlockEntity, b: BlockEntity): boolean {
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

export function mergeBlocksLWW(
  localBlocks: BlockEntity[],
  remoteBlocks: BlockEntity[],
  remoteSchemaVersion: 1 | 2 = 2
): SyncMergeResult {
  const localMap = new Map(localBlocks.map(b => [b.id, b]));
  const remoteMap = new Map(remoteBlocks.map(b => [b.id, b]));
  const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);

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
      if (local.deletedAt === null) summary.addedFromLocal += 1;
      else summary.localWinsDeleted += 1;
      return;
    }

    if (!local && remote) {
      merged.push(remote);
      if (remote.deletedAt === null) summary.addedFromRemote += 1;
      else summary.remoteWinsDeleted += 1;
      return;
    }

    if (!local || !remote) return;

    const localTs = getEffectiveTs(local);
    const remoteTs = getEffectiveTs(remote);

    if (localTs === remoteTs) {
      merged.push(local);
      if (areEqual(local, remote)) {
        summary.unchanged += 1;
      } else if (local.deletedAt !== null) {
        summary.localWinsDeleted += 1;
      } else {
        summary.localWinsUpdated += 1;
      }
      return;
    }

    if (localTs > remoteTs) {
      merged.push(local);
      if (local.deletedAt !== null && remote.deletedAt === null) {
        summary.localWinsDeleted += 1;
      } else if (!areEqual(local, remote)) {
        summary.localWinsUpdated += 1;
      } else {
        summary.unchanged += 1;
      }
      return;
    }

    merged.push(remote);
    if (remote.deletedAt !== null && local.deletedAt === null) {
      summary.remoteWinsDeleted += 1;
    } else if (!areEqual(local, remote)) {
      summary.remoteWinsUpdated += 1;
    } else {
      summary.unchanged += 1;
    }
  });

  const mergedBlocks = merged
    .slice()
    .sort((a, b) =>
      a.order !== b.order ? a.order - b.order : a.createdAt - b.createdAt
    );

  const upgradedFromLegacy = remoteSchemaVersion === 1;

  return {
    mergedBlocks,
    activeBlocks: toActiveBlocks(mergedBlocks),
    summary,
    needsRemoteUpload:
      upgradedFromLegacy ||
      summary.addedFromLocal > 0 ||
      summary.localWinsUpdated > 0 ||
      summary.localWinsDeleted > 0,
    needsLocalUpdate:
      summary.addedFromRemote > 0 ||
      summary.remoteWinsUpdated > 0 ||
      summary.remoteWinsDeleted > 0,
    upgradedFromLegacy,
  };
}

const HASHTAG_REGEX = /#([0-9A-Za-z가-힣_-]+)/g;

export function extractBlockSearchText(block: BlockEntity): string {
  switch (block.type) {
    case 'memo':
    case 'draft':
      return block.props;
    case 'todo':
      return block.props.map(i => i.todo).join(' ');
    case 'note':
      return block.props.map(i => i.value).join(' ');
    case 'timer':
    case 'counter':
      return block.props.label;
  }
}

export function extractTagsFromBlock(block: BlockEntity): string[] {
  const text = extractBlockSearchText(block);
  const tags = new Set<string>();
  const regex = new RegExp(HASHTAG_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags);
}

export function extractTagsFromBlocks(blocks: BlockEntity[]): string[] {
  const all = new Set<string>();
  blocks.forEach(block => {
    extractTagsFromBlock(block).forEach(tag => all.add(tag));
  });
  return Array.from(all).sort();
}

export function matchesBlockFilter(
  block: BlockEntity,
  filter: { types: BlockType[]; searchQuery: string; tag: string | null }
): boolean {
  if (filter.types.length > 0 && !filter.types.includes(block.type)) {
    return false;
  }
  if (filter.tag) {
    const tags = extractTagsFromBlock(block);
    if (!tags.includes(filter.tag.toLowerCase())) return false;
  }
  const q = filter.searchQuery.trim().toLowerCase();
  if (q && !extractBlockSearchText(block).toLowerCase().includes(q)) {
    return false;
  }
  return true;
}
