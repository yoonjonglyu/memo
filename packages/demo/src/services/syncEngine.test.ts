import type { BlockEntity } from '../domain/block';
import { parseBackupPayload } from '../domain/migration';
import { mergeBlocksLWW } from './syncEngine';

function makeMemo(
  id: string,
  props: string,
  updatedAt: number,
  options?: { deletedAt?: number | null; order?: number }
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

  test('resolves conflicts by choosing newer updatedAt (LWW)', () => {
    const local = [
      makeMemo('shared-1', 'Local newer', 3000, { order: 0 }),
      makeMemo('shared-2', 'Local older', 1000, { order: 1 }),
    ];
    const remote = [
      makeMemo('shared-1', 'Remote older', 2000, { order: 0 }),
      makeMemo('shared-2', 'Remote newer', 4000, { order: 1 }),
    ];

    const result = mergeBlocksLWW(local, remote, 2);

    const b1 = result.activeBlocks.find(b => b.id === 'shared-1');
    const b2 = result.activeBlocks.find(b => b.id === 'shared-2');
    expect(b1?.props).toBe('Local newer');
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
});
