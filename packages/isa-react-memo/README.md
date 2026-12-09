# `isa-react-memo` (`v1.0.0`)

> Part of the [MemoFlow monorepo](https://github.com/yoonjonglyu/memo).

Tetris-inspired, local-first React block components (`Memo`, `Todo`, `Note`, `Draft`, `Timer`, `Counter`) with built-in theme presets (`light` / `dark` / `tetris`), compact folding, and v1/v2 backup & LWW sync utilities.

## Install

```shell
pnpm add isa-react-memo
# or
npm i isa-react-memo
```

## Usage

### Unified Component (`IsaReactMemo`)

```tsx
import React, { useState } from 'react';
import IsaReactMemo from 'isa-react-memo';

const App = () => {
  const [memo, setMemo] = useState('');
  return (
    <IsaReactMemo
      type="memo"
      value={memo}
      theme="tetris"
      onChange={e => setMemo(e.target.value)}
    />
  );
};
```

### Supported Block Types (`type`)

1. `memo` (`MemoProps`) — Quick memo textarea (`blockColor?: 'm' | 'o' | 'm2' | 'e'`, `theme?: 'light' | 'dark' | 'tetris'`, `size?: 'normal' | 'wide' | 'compact'`, `onExpand?`)
2. `todo` (`TodoProps`) — Checklist with optional `clearBlockHandler` when all items are completed
3. `note` (`NoteProps`) — Title + structured note lines (`onChangeItem`, `addItemHandler`, `deleteItemHandler`)
4. `draft` (`DraftProps`) — Long-form writing card with live character counter
5. `timer` (`TimerProps`) — Focus countdown timer with `5m` / `10m` / `25m` presets and `onComplete`
6. `counter` (`CounterProps`) — Check-in/tally counter with optional `target` progress bar

### Named Exports & Domain Utilities

```ts
import {
  MemoBox,
  Memo,
  Todo,
  Note,
  Draft,
  Timer,
  Counter,
  parseBackupPayload,
  createBackupPayload,
  mergeBlocksLWW,
  extractTagsFromBlocks,
  matchesBlockFilter,
} from 'isa-react-memo';
```

- `parseBackupPayload(raw)`: Losslessly parses both legacy v1 arrays (`{ idx, type, props }[]`) and `schemaVersion: 2` backups.
- `mergeBlocksLWW(localBlocks, remoteBlocks, remoteSchemaVersion)`: Per-block Last-Write-Wins merge with tombstone propagation.

## LICENSE

`MIT`
