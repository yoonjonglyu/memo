'use strict';

const assert = require('assert');
const Module = require('module');

// Stub *.module.css imports when running in plain Node.js
const origCssHandler = Module._extensions['.css'];
Module._extensions['.css'] = function (mod) {
  mod.exports = new Proxy(
    {},
    {
      get(_target, prop) {
        return String(prop);
      },
    }
  );
};

try {
  const pkg = require('../dist');

  // 1. Component exports
  assert.strictEqual(typeof pkg.default, 'function', 'default IsaReactMemo should be exported');
  ['MemoBox', 'Memo', 'Todo', 'Note', 'Draft', 'Timer', 'Counter'].forEach(name => {
    assert.strictEqual(typeof pkg[name], 'function', `${name} should be exported`);
  });

  // 2. v1 & v2 backup compatibility
  const parsedV1 = pkg.parseBackupPayload(
    [
      { idx: 'init-1', type: 'memo', props: 'Hello #release' },
      { idx: 'init-2', type: 'todo', props: [{ isAvail: true, todo: 'Ship' }] },
    ],
    { defaultTimestamp: 1000 }
  );
  assert.strictEqual(parsedV1.schemaVersion, 1);
  assert.strictEqual(parsedV1.blocks.length, 2);
  assert.strictEqual(parsedV1.blocks[0].id, 'init-1');
  assert.strictEqual(parsedV1.blocks[0].size, 'normal');

  const v2Payload = pkg.createBackupPayload(parsedV1.blocks, {
    sort: 'latest',
    theme: 'tetris',
  });
  const parsedV2 = pkg.parseBackupPayload(v2Payload);
  assert.strictEqual(parsedV2.schemaVersion, 2);
  assert.deepStrictEqual(parsedV2.config, { sort: 'latest', theme: 'tetris' });

  // 3. LWW merge & tag filtering
  const merged = pkg.mergeBlocksLWW(
    [{ ...parsedV1.blocks[0], updatedAt: 5000, props: 'Updated local #tag1' }],
    [{ ...parsedV1.blocks[0], updatedAt: 2000, props: 'Older remote' }],
    2
  );
  assert.strictEqual(merged.activeBlocks[0].props, 'Updated local #tag1');
  assert.deepStrictEqual(pkg.extractTagsFromBlocks(merged.activeBlocks), ['tag1']);
  assert.strictEqual(
    pkg.matchesBlockFilter(merged.activeBlocks[0], {
      types: ['memo'],
      searchQuery: 'local',
      tag: 'tag1',
    }),
    true
  );

  console.log('isa-react-memo tests passed.');
} finally {
  if (origCssHandler) {
    Module._extensions['.css'] = origCssHandler;
  } else {
    delete Module._extensions['.css'];
  }
}
