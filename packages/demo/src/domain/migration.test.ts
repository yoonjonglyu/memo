import {
  createBackupPayload,
  normalizeBlock,
  parseBackupPayload,
  toActiveBlocks,
} from './migration';

describe('domain/migration', () => {
  test('normalizes legacy v1 blocks while preserving idx and content', () => {
    const v1Memo = { idx: 'init-1', type: 'memo', props: 'Hello MemoFlow' };
    const normalized = normalizeBlock(v1Memo, 0, 1000);

    expect(normalized).not.toBeNull();
    expect(normalized).toMatchObject({
      id: 'init-1',
      idx: 'init-1',
      type: 'memo',
      props: 'Hello MemoFlow',
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
      order: 0,
      pinned: false,
      expiresAt: null,
      size: 'normal',
    });
  });

  test('normalizes timer, counter, pinned, size, and expiresAt metadata', () => {
    const timer = normalizeBlock(
      {
        id: 't-1',
        type: 'timer',
        pinned: true,
        size: 'wide',
        expiresAt: 999999,
        props: { label: 'Deep Work', durationSec: 600, remainingSec: 300, status: 'paused', lastStartedAt: null },
      },
      0,
      1000
    );
    const counter = normalizeBlock(
      {
        id: 'c-1',
        type: 'counter',
        size: 'compact',
        props: { label: 'Water', count: 3, step: 1, target: 8 },
      },
      1,
      1000
    );

    expect(timer).toMatchObject({
      id: 't-1',
      type: 'timer',
      pinned: true,
      size: 'wide',
      expiresAt: 999999,
    });
    expect(counter?.type).toBe('counter');
    expect(counter?.size).toBe('compact');
    if (counter?.type === 'counter') {
      expect(counter.props).toEqual({
        label: 'Water',
        count: 3,
        step: 1,
        target: 8,
      });
    }
  });

  test('ensures note blocks always have at least title and paragraph when empty', () => {
    const normalized = normalizeBlock(
      { idx: 'n-1', type: 'note', props: [] },
      2,
      5000
    );

    expect(normalized?.type).toBe('note');
    if (normalized?.type === 'note') {
      expect(normalized.props.length).toBe(2);
      expect(normalized.props[0].type).toBe('h1');
    }
  });

  test('parses v1 arrays and v2 backups including optional logs', () => {
    const legacyArray = [
      { idx: 'a1', type: 'memo', props: 'First' },
      {
        idx: 'a2',
        type: 'todo',
        props: [{ isAvail: true, todo: 'Done task' }],
      },
      { idx: 'bad', type: 'unknown', props: 'ignored' },
    ];

    const parsedV1 = parseBackupPayload(legacyArray, { defaultTimestamp: 2000 });
    expect(parsedV1.schemaVersion).toBe(1);
    expect(parsedV1.blocks).toHaveLength(2);
    expect(parsedV1.blocks[0].id).toBe('a1');
    expect(parsedV1.blocks[1].type).toBe('todo');

    const v2Payload = createBackupPayload(
      parsedV1.blocks,
      { sort: 'latest', theme: 'tetris' },
      'dev-1',
      [
        {
          id: 'log-1',
          timestamp: 3000,
          category: 'status',
          content: 'Working #focus',
        },
      ]
    );
    const parsedV2 = parseBackupPayload(v2Payload);
    expect(parsedV2.schemaVersion).toBe(2);
    expect(parsedV2.blocks).toHaveLength(2);
    expect(parsedV2.config).toEqual({ sort: 'latest', theme: 'tetris' });
    expect(parsedV2.logs).toHaveLength(1);

    const parsedV2LegacyConfig = parseBackupPayload({
      schemaVersion: 2,
      exportedAt: 1000,
      blocks: [],
      config: { sort: 'oldest' },
    });
    expect(parsedV2LegacyConfig.config).toEqual({ sort: 'oldest' });
  });

  test('throws on unsupported backup payload formats', () => {
    expect(() => parseBackupPayload({ schemaVersion: 99 })).toThrow();
    expect(() => parseBackupPayload('invalid')).toThrow();
  });

  test('toActiveBlocks filters out tombstones and sorts by order then createdAt', () => {
    const b1 = normalizeBlock(
      { id: '1', type: 'memo', props: 'A', order: 2, createdAt: 10 },
      0
    )!;
    const b2 = normalizeBlock(
      { id: '2', type: 'memo', props: 'B', order: 1, createdAt: 20 },
      1
    )!;
    const b3 = normalizeBlock(
      {
        id: '3',
        type: 'memo',
        props: 'Deleted',
        order: 0,
        createdAt: 5,
        deletedAt: 500,
      },
      2
    )!;

    const active = toActiveBlocks([b1, b2, b3]);
    expect(active.map(b => b.id)).toEqual(['2', '1']);
  });
});
