import {
  BLOCK_REGISTRY,
  BLOCK_TYPE_LIST,
  escapeHtml,
  extractTagsFromBlocks,
  matchesBlockFilter,
} from './blockRegistry';

describe('domain/blockRegistry', () => {
  test('registers all 6 block types including timer and counter', () => {
    expect(BLOCK_TYPE_LIST.map(def => def.type)).toEqual([
      'memo',
      'todo',
      'note',
      'draft',
      'timer',
      'counter',
    ]);
    expect(BLOCK_REGISTRY.memo.color).toBe('m');
    expect(BLOCK_REGISTRY.todo.color).toBe('o');
    expect(BLOCK_REGISTRY.note.color).toBe('m2');
    expect(BLOCK_REGISTRY.draft.color).toBe('e');
    expect(BLOCK_REGISTRY.timer.color).toBe('m2');
    expect(BLOCK_REGISTRY.counter.color).toBe('m');
  });

  test('creates default block entities with metadata', () => {
    const todo = BLOCK_REGISTRY.todo.createDefault(3, 12345);
    expect(todo).toMatchObject({
      type: 'todo',
      props: [],
      order: 3,
      createdAt: 12345,
      updatedAt: 12345,
      deletedAt: null,
      pinned: false,
      expiresAt: null,
    });
    expect(todo.id).toBe(todo.idx);
  });

  test('converts blocks to markdown and escapes HTML safely', () => {
    const memo = {
      ...BLOCK_REGISTRY.memo.createDefault(0, 100),
      type: 'memo' as const,
      props: '<script>alert(1)</script>',
    };
    const todo = {
      ...BLOCK_REGISTRY.todo.createDefault(1, 100),
      type: 'todo' as const,
      props: [
        { isAvail: true, todo: 'Check & verify' },
        { isAvail: false, todo: 'Next' },
      ],
    };

    expect(BLOCK_REGISTRY.memo.toMarkdown(memo)).toContain(
      '`<script>alert(1)</script>`'
    );
    expect(BLOCK_REGISTRY.todo.toMarkdown(todo)).toContain('- [x] Check & verify');
    expect(BLOCK_REGISTRY.todo.toMarkdown(todo)).toContain('- [ ] Next');

    const html = BLOCK_REGISTRY.memo.toHtml(memo);
    expect(html).not.toContain('<script>');
    expect(html).toContain(escapeHtml('<script>alert(1)</script>'));
  });

  test('extracts #tags and filters blocks by type, query, and tag', () => {
    const memo = {
      ...BLOCK_REGISTRY.memo.createDefault(0, 100),
      type: 'memo' as const,
      props: 'Ship #release and #Frontend fixes',
    };
    const counter = BLOCK_REGISTRY.counter.createDefault(1, 101);

    expect(extractTagsFromBlocks([memo, counter])).toEqual([
      'frontend',
      'release',
    ]);
    expect(
      matchesBlockFilter(memo, {
        types: ['memo'],
        searchQuery: 'ship',
        tag: 'frontend',
      })
    ).toBe(true);
    expect(
      matchesBlockFilter(counter, {
        types: ['memo'],
        searchQuery: '',
        tag: null,
      })
    ).toBe(false);
  });
});
