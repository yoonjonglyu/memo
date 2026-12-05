import type { BlockEntity } from '../domain/block';
import { parseBackupPayload } from '../domain/migration';
import type { FlowLog } from '../store/log/flowLogState';
import { mergeBlocksLWW, mergeLogs } from './syncEngine';

function makeMemo(
  id: string,
  props: string,
  updatedAt: number,
  options?: {
    deletedAt?: number | null;
    order?: number;
    pinned?: boolean;
    size?: 'normal' | 'wide' | 'compact';
  }
): BlockEntity {
  return {
    id,
    idx: id,
    type: 'memo',
    props,
    createdAt: 100,
    updatedAt,
    deletedAt: options?.deletedAt ?? null,
    order: options?.order ?? 0,
    pinned: options?.pinned ?? false,
    expiresAt: null,
    size: options?.size ?? 'normal',
  };
}

describe('services/syncEngine', () => {
  test('merges local-only and remote-only blocks cleanly', () => {
    const local = [makeMemo('a', 'Local only', 1000, { order: 0 })];
    const remote = [makeMemo('b', 'Remote only', 1200, { order: 1 })];

    const result = mergeBlocksLWW(local, remote, 2);

    expect(result.activeBlocks.map(b => b.id)).toEqual(['a', 'b']);
    expect(result.summary.addedFromLocal).toBe(1);
    expect(result.summary.addedFromRemote).toBe(1);
    expect(result.needsLocalUpdate).toBe(true);
    expect(result.needsRemoteUpload).toBe(true);
    expect(result.upgradedFromLegacy).toBe(false);
  });

  test('resolves conflicts by choosing newer updatedAt including pinned and size changes', () => {
    const local = [
      makeMemo('shared-1', 'Local newer', 3000, {
        order: 0,
        pinned: true,
        size: 'wide',
      }),
      makeMemo('shared-2', 'Local older', 1000, { order: 1 }),
    ];
    const remote = [
      makeMemo('shared-1', 'Local newer', 2000, {
        order: 0,
        pinned: false,
        size: 'normal',
      }),
      makeMemo('shared-2', 'Remote newer', 4000, { order: 1 }),
    ];

    const result = mergeBlocksLWW(local, remote, 2);

    const b1 = result.activeBlocks.find(b => b.id === 'shared-1');
    const b2 = result.activeBlocks.find(b => b.id === 'shared-2');
    expect(b1?.pinned).toBe(true);
    expect(b1?.size).toBe('wide');
    expect(b2?.props).toBe('Remote newer');
    expect(result.summary.localWinsUpdated).toBe(1);
    expect(result.summary.remoteWinsUpdated).toBe(1);
  });

  test('propagates soft-delete tombstones when deletion timestamp is newer', () => {
    const local = [
      makeMemo('del-1', 'Deleted locally', 5000, { deletedAt: 5000, order: 0 }),
      makeMemo('del-2', 'Still alive locally', 2000, { order: 1 }),
    ];
    const remote = [
      makeMemo('del-1', 'Edited earlier remotely', 3000, { order: 0 }),
      makeMemo('del-2', 'Deleted remotely', 6000, { deletedAt: 6000, order: 1 }),
    ];

    const result = mergeBlocksLWW(local, remote, 2);

    expect(result.activeBlocks).toHaveLength(0);
    expect(result.mergedBlocks).toHaveLength(2);
    expect(result.summary.localWinsDeleted).toBe(1);
    expect(result.summary.remoteWinsDeleted).toBe(1);
  });

  test('upgrades legacy v1 remote backup and triggers remote upload', () => {
    const local = [makeMemo('init-1', 'Edited locally', 9000, { order: 0 })];
    const legacyParsed = parseBackupPayload(
      [
        { idx: 'init-1', type: 'memo', props: 'Legacy remote text' },
        { idx: 'init-2', type: 'memo', props: 'Second remote block' },
      ],
      { defaultTimestamp: 4000 }
    );

    const result = mergeBlocksLWW(
      local,
      legacyParsed.blocks,
      legacyParsed.schemaVersion
    );

    expect(result.upgradedFromLegacy).toBe(true);
    expect(result.needsRemoteUpload).toBe(true);
    expect(result.activeBlocks).toHaveLength(2);
    expect(result.activeBlocks.find(b => b.id === 'init-1')?.props).toBe(
      'Edited locally'
    );
  });

  test('merges FlowLogs by id, retains status logs, and prunes expired activity logs', () => {
    const now = Date.now();
    const oldTs = now - 10 * 24 * 60 * 60 * 1000;
    const localLogs: FlowLog[] = [
      { id: 'l1', timestamp: now - 1000, category: 'activity', content: 'Local' },
      { id: 'l-old-status', timestamp: oldTs, category: 'status', content: 'Keep status' },
    ];
    const remoteLogs: FlowLog[] = [
      { id: 'l1', timestamp: now - 1000, category: 'activity', content: 'Local' },
      { id: 'r1', timestamp: now - 500, category: 'activity', content: 'Remote' },
      { id: 'r-old-act', timestamp: oldTs, category: 'activity', content: 'Expired act' },
    ];

    const merged = mergeLogs(localLogs, remoteLogs, now);
    expect(merged.addedFromLocal).toBe(1);
    expect(merged.addedFromRemote).toBe(2);
    expect(merged.mergedLogs.map(l => l.id)).toEqual([
      'r1',
      'l1',
      'l-old-status',
    ]);
  });
});
