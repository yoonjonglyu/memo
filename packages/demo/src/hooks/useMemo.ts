import { useCallback } from 'react';
import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';
import { FlushQueue } from 'isa-util';

import type {
  BlockEntity,
  BlockSize,
  BlockType,
  CounterProps,
  NoteItem,
  TimerProps,
} from '../domain/block';
import { getBlockDefinition } from '../domain/blockRegistry';
import { toActiveBlocks } from '../domain/migration';
import { getBlockRepository } from '../repositories';
import {
  captureLocalSnapshot,
  deleteLocalSnapshot,
  listLocalSnapshots,
  restoreLocalSnapshot,
  type LocalSnapshot,
} from '../services/snapshotService';
import MemoConfigState from '../store/config/memoConfigState';
import type { FlowLog } from '../store/log/flowLogState';
import MemoState, { MemoListState } from '../store/memo/memoListState';
import SyncState from '../store/sync/syncState';
import UndoToastState from '../store/toast/undoToastState';

import useLog from './useLog';

const flushQueue = new FlushQueue({ debounceMs: 15 });
const noteDraftCache = new Map<string, NoteItem[]>();

let noteSequencePromise: Promise<void> = Promise.resolve();
const addToNoteQueue = (task: () => Promise<void>) => {
  noteSequencePromise = noteSequencePromise
    .then(() => task())
    .catch(console.error);
  return noteSequencePromise;
};

let lastMyActionId: string | null = null;

function generateActionId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const SIZE_CYCLE: BlockSize[] = ['normal', 'wide', 'compact'];

function getNextOrder(blocks: BlockEntity[]): number {
  if (blocks.length === 0) return 0;
  return blocks.reduce((max, b) => (b.order > max ? b.order : max), -1) + 1;
}

function useMemo() {
  const [_memo, set_Memo] = useRecoilState(MemoState);
  const memoList = useRecoilValue(MemoListState);
  const memoConfig = useRecoilValue(MemoConfigState);
  const setSyncState = useSetRecoilState(SyncState);
  const setUndoToast = useSetRecoilState(UndoToastState);
  const { addActivityLog } = useLog();

  const markSyncDirty = useCallback(() => {
    setSyncState(prev => ({
      ...prev,
      status:
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'offline'
          : 'dirty',
      storageEngine: prev.storageEngine,
    }));
  }, [setSyncState]);

  const resolveBlock = (
    idOrIndex: string | number
  ): BlockEntity | undefined => {
    if (typeof idOrIndex === 'string') {
      return _memo.list.find(
        item => item.id === idOrIndex && item.deletedAt === null
      );
    }
    return memoList[idOrIndex];
  };

  const persistUpsert = (block: BlockEntity) => {
    flushQueue.add(`upsert:${block.id}`, async () => {
      const repo = await getBlockRepository();
      await repo.upsertBlock(block);
    });
  };

  const sweepExpiredBlocks = useCallback(async () => {
    const repo = await getBlockRepository();
    const active = await repo.getAllBlocks();
    const now = Date.now();
    const expired = active.filter(
      b => typeof b.expiresAt === 'number' && b.expiresAt <= now
    );
    if (expired.length === 0) return;

    for (const block of expired) {
      await repo.softDeleteBlock(block.id, now);
      noteDraftCache.delete(block.id);
    }

    const remaining = await repo.getAllBlocks();
    set_Memo({ list: remaining, date: performance.now() });
    markSyncDirty();
    addActivityLog(
      `${expired.length} expired block${expired.length > 1 ? 's' : ''} auto-cleared`,
      'clear',
      'system',
      'e'
    );
  }, [addActivityLog, markSyncDirty, set_Memo]);

  const initMemo = useCallback(async () => {
    const repo = await getBlockRepository();
    const data = await repo.getAllBlocks();
    const now = Date.now();
    const expired = data.filter(
      b => typeof b.expiresAt === 'number' && b.expiresAt <= now
    );

    let activeBlocks = data;
    if (expired.length > 0) {
      for (const block of expired) {
        await repo.softDeleteBlock(block.id, now);
      }
      activeBlocks = await repo.getAllBlocks();
      markSyncDirty();
      addActivityLog(
        `${expired.length} expired block${expired.length > 1 ? 's' : ''} auto-cleared`,
        'clear',
        'system',
        'e'
      );
    }

    noteDraftCache.clear();
    activeBlocks.forEach(block => {
      if (block.type === 'note') {
        noteDraftCache.set(block.id, block.props.map(item => ({ ...item })));
      }
    });
    set_Memo({ list: activeBlocks, date: performance.now() });
    setSyncState(prev => ({
      ...prev,
      storageEngine: repo.engine,
    }));
  }, [addActivityLog, markSyncDirty, setSyncState, set_Memo]);

  const handleNewBlock = async (type: BlockType) => {
    const now = Date.now();
    const nextOrder = getNextOrder(_memo.list);
    const definition = getBlockDefinition(type);
    const newBlock = definition.createDefault(nextOrder, now);

    set_Memo(prev => ({
      list: [...prev.list, newBlock],
      date: performance.now(),
    }));

    if (newBlock.type === 'note') {
      noteDraftCache.set(newBlock.id, newBlock.props.map(item => ({ ...item })));
    }

    flushQueue.add(`create:${newBlock.id}`, async () => {
      const repo = await getBlockRepository();
      await repo.upsertBlock(newBlock);
    });

    markSyncDirty();
    addActivityLog(
      `New ${definition.label} created`,
      'add',
      type,
      definition.color
    );
  };

  const handleNewTodo = async () => handleNewBlock('todo');
  const handleNewNote = async () => handleNewBlock('note');
  const handleNewMemo = async () => handleNewBlock('memo');
  const handleNewDraft = async () => handleNewBlock('draft');

  const softRemoveBlock = async (
    idOrIndex: string | number,
    mode: 'delete' | 'clear'
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target) return;

    const deletedAt = Date.now();
    noteDraftCache.delete(target.id);

    set_Memo(prev => ({
      list: prev.list.filter(item => item.id !== target.id),
      date: performance.now(),
    }));

    flushQueue.add(`delete:${target.id}`, async () => {
      const repo = await getBlockRepository();
      await repo.softDeleteBlock(target.id, deletedAt);
    });

    const def = getBlockDefinition(target.type);
    setUndoToast({
      id: generateActionId(),
      blockId: target.id,
      message:
        mode === 'clear'
          ? `${def.label} block cleared!`
          : `${def.label} block moved to Trash`,
      clearExpired: false,
    });

    markSyncDirty();
    addActivityLog(
      mode === 'clear'
        ? `${def.label} block cleared`
        : `${target.type.toUpperCase()} block deleted`,
      mode,
      target.type,
      mode === 'clear' ? def.color : 'e'
    );
  };

  const handleDeleteMemo = async (idOrIndex: string | number) => {
    await softRemoveBlock(idOrIndex, 'delete');
  };

  const handleClearBlock = async (idOrIndex: string | number) => {
    await softRemoveBlock(idOrIndex, 'clear');
  };

  const handleRestoreBlock = async (
    blockId: string,
    options?: { clearExpired?: boolean }
  ) => {
    const repo = await getBlockRepository();
    await repo.restoreBlock(blockId, Date.now(), options);
    const restored = await repo.getBlockById(blockId);

    if (restored && restored.deletedAt === null) {
      if (restored.type === 'note') {
        noteDraftCache.set(
          restored.id,
          restored.props.map(item => ({ ...item }))
        );
      }
      set_Memo(prev => {
        const exists = prev.list.some(item => item.id === restored.id);
        return {
          list: exists
            ? prev.list.map(item =>
                item.id === restored.id ? restored : item
              )
            : [...prev.list, restored],
          date: performance.now(),
        };
      });
      markSyncDirty();
      addActivityLog(
        `Restored ${getBlockDefinition(restored.type).label} block`,
        'restore',
        restored.type,
        getBlockDefinition(restored.type).color
      );
    }
  };

  const handleTogglePin = async (idOrIndex: string | number) => {
    const target = resolveBlock(idOrIndex);
    if (!target) return;

    const nextPinned = !Boolean(target.pinned);
    const updatedBlock: BlockEntity = {
      ...target,
      pinned: nextPinned,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
    addActivityLog(
      nextPinned
        ? `Held ${getBlockDefinition(target.type).label} block`
        : `Released ${getBlockDefinition(target.type).label} from HOLD`,
      'update',
      target.type,
      getBlockDefinition(target.type).color
    );
  };

  const handleSetExpiration = async (
    idOrIndex: string | number,
    expiresAt: number | null
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target) return;

    const updatedBlock: BlockEntity = {
      ...target,
      expiresAt,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
  };

  const handleRotateBlock = async (
    idOrIndex: string | number,
    explicitSize?: BlockSize
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target) return;

    const currentSize: BlockSize = target.size ?? 'normal';
    const nextSize =
      explicitSize ??
      SIZE_CYCLE[(SIZE_CYCLE.indexOf(currentSize) + 1) % SIZE_CYCLE.length];

    const updatedBlock: BlockEntity = {
      ...target,
      size: nextSize,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
  };

  const handleMoveBlock = async (
    blockId: string,
    direction: 'prev' | 'next',
    scopedIds?: string[]
  ) => {
    const orderedIds =
      scopedIds && scopedIds.length > 0
        ? scopedIds
        : memoList.map(item => item.id);
    const pos = orderedIds.indexOf(blockId);
    if (pos === -1) return;

    const neighborPos = direction === 'prev' ? pos - 1 : pos + 1;
    if (neighborPos < 0 || neighborPos >= orderedIds.length) return;

    const neighborId = orderedIds[neighborPos];
    const now = Date.now();

    // Ensure distinct sequential `order` across active blocks before swapping
    const normalizedList = toActiveBlocks(_memo.list).map((block, idx) => ({
      ...block,
      order: idx,
    }));

    const first = normalizedList.find(b => b.id === blockId);
    const second = normalizedList.find(b => b.id === neighborId);
    if (!first || !second) return;

    const firstOrder = first.order;
    const secondOrder = second.order;

    const nextList = normalizedList.map(block => {
      if (block.id === first.id) {
        return { ...block, order: secondOrder, updatedAt: now };
      }
      if (block.id === second.id) {
        return { ...block, order: firstOrder, updatedAt: now };
      }
      return block;
    });

    set_Memo({ list: nextList, date: performance.now() });
    const updatedFirst = nextList.find(b => b.id === first.id);
    const updatedSecond = nextList.find(b => b.id === second.id);
    if (updatedFirst) persistUpsert(updatedFirst);
    if (updatedSecond) persistUpsert(updatedSecond);
    markSyncDirty();
  };

  const handleMemo = async (idOrIndex: string | number, value: string) => {
    const target = resolveBlock(idOrIndex);
    if (!target || (target.type !== 'memo' && target.type !== 'draft')) return;

    const updatedBlock: BlockEntity = {
      ...target,
      props: value,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
  };

  const handleUpdateTimer = async (
    idOrIndex: string | number,
    nextProps: TimerProps
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target || target.type !== 'timer') return;

    const updatedBlock: BlockEntity = {
      ...target,
      props: nextProps,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
  };

  const handleTimerComplete = (label: string) => {
    addActivityLog(
      `${label || 'Focus Sprint'} completed`,
      'check',
      'timer',
      'm2'
    );
  };

  const handleUpdateCounter = async (
    idOrIndex: string | number,
    nextProps: CounterProps
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target || target.type !== 'counter') return;

    const updatedBlock: BlockEntity = {
      ...target,
      props: nextProps,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();
  };

  const updateTodoBlock = (
    idOrIndex: string | number,
    updater: (block: Extract<BlockEntity, { type: 'todo' }>) => {
      props: Array<{ isAvail: boolean; todo: string }>;
      logMessage?: string;
      logAction?: 'add' | 'delete' | 'check';
    }
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target || target.type !== 'todo') return;

    const { props, logMessage, logAction } = updater(target);
    const updatedBlock: BlockEntity = {
      ...target,
      props,
      updatedAt: Date.now(),
    };

    set_Memo(prev => ({
      list: prev.list.map(item =>
        item.id === target.id ? updatedBlock : item
      ),
      date: performance.now(),
    }));

    persistUpsert(updatedBlock);
    markSyncDirty();

    if (logMessage && logAction) {
      addActivityLog(logMessage, logAction, 'todo', 'o');
    }
  };

  const handleAddTodo = async (idOrIndex: string | number, value: string) => {
    updateTodoBlock(idOrIndex, target => ({
      props: [...target.props, { isAvail: false, todo: value }],
      logMessage: `Added todo: ${value}`,
      logAction: 'add',
    }));
  };

  const handleDeleteTodo = async (
    idOrIndex: string | number,
    todoIdx: number
  ) => {
    updateTodoBlock(idOrIndex, target => ({
      props: target.props.filter((_, idx) => idx !== todoIdx),
      logMessage: 'Todo item removed',
      logAction: 'delete',
    }));
  };

  const handleCheckTodo = async (
    idOrIndex: string | number,
    todoIdx: number
  ) => {
    updateTodoBlock(idOrIndex, target => {
      const nextProps = target.props.map((item, idx) =>
        idx === todoIdx ? { ...item, isAvail: !item.isAvail } : item
      );
      const changed = nextProps[todoIdx];
      const status = changed?.isAvail ? 'completed' : 'uncompleted';
      return {
        props: nextProps,
        logMessage: changed
          ? `"${changed.todo}" marked as ${status}`
          : undefined,
        logAction: 'check',
      };
    });
  };

  const processNoteTaskWithSession = async (
    idOrIndex: string | number,
    updateLogic: (items: NoteItem[]) => NoteItem[],
    shouldUpdateUI: boolean
  ) => {
    const target = resolveBlock(idOrIndex);
    if (!target || target.type !== 'note') return;

    const actionId = generateActionId();
    lastMyActionId = actionId;
    const targetId = target.id;

    await addToNoteQueue(async () => {
      const repo = await getBlockRepository();
      const persisted = await repo.getBlockById(targetId);
      const baseItems =
        noteDraftCache.get(targetId) ??
        (persisted && persisted.type === 'note'
          ? persisted.props
          : target.props);

      const nextItems = updateLogic(baseItems.map(item => ({ ...item })));
      noteDraftCache.set(targetId, nextItems);

      const baseBlock =
        persisted && persisted.type === 'note' ? persisted : target;
      const updatedBlock: BlockEntity = {
        ...baseBlock,
        props: nextItems,
        updatedAt: Date.now(),
      };

      await repo.upsertBlock(updatedBlock);
      markSyncDirty();

      if (shouldUpdateUI && lastMyActionId === actionId) {
        set_Memo(prev => ({
          list: prev.list.map(item =>
            item.id === targetId ? updatedBlock : item
          ),
          date: performance.now(),
        }));
      }
    });
  };

  const handleNote = async (
    idOrIndex: string | number,
    cdx: number,
    value: { value: string }
  ) => {
    await processNoteTaskWithSession(
      idOrIndex,
      items =>
        items.map((item, idx) =>
          idx === cdx ? { ...item, value: value.value } : item
        ),
      false
    );
  };

  const handleAddNoteItem = async (
    idOrIndex: string | number,
    cdx: number,
    type: string
  ) => {
    await processNoteTaskWithSession(
      idOrIndex,
      items => {
        const next = items.slice();
        next.splice(cdx, 0, { idx: Date.now(), type, value: '' });
        return next;
      },
      true
    );
    addActivityLog(`Added ${type} block to note`, 'add', 'note', 'm2');
  };

  const handleDeleteNoteItem = async (
    idOrIndex: string | number,
    cdx: number
  ) => {
    await processNoteTaskWithSession(
      idOrIndex,
      items => items.filter((_, idx) => idx !== cdx),
      true
    );
    addActivityLog('Note block removed', 'delete', 'note', 'm2');
  };

  const getTrashBlocks = useCallback(async (): Promise<BlockEntity[]> => {
    const repo = await getBlockRepository();
    const all = await repo.getAllBlocks({ includeDeleted: true });
    return all
      .filter(block => block.deletedAt !== null)
      .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  }, []);

  const hardDeleteTrashBlock = useCallback(async (blockId: string) => {
    const repo = await getBlockRepository();
    await repo.hardDeleteBlock(blockId);
  }, []);

  const emptyTrash = useCallback(async () => {
    const repo = await getBlockRepository();
    await repo.clearTombstones();
  }, []);

  const getSnapshots = useCallback(async (): Promise<LocalSnapshot[]> => {
    const repo = await getBlockRepository();
    return listLocalSnapshots(repo);
  }, []);

  const createManualSnapshot = useCallback(
    async (logs?: FlowLog[]): Promise<LocalSnapshot> => {
      const repo = await getBlockRepository();
      const snapshot = await captureLocalSnapshot(repo, 'manual', logs);
      addActivityLog('Local snapshot saved', 'sync', 'system', 'o');
      return snapshot;
    },
    [addActivityLog]
  );

  const restoreSnapshot = useCallback(
    async (
      snapshotId: string,
      currentLogs?: FlowLog[],
      onRestoreLogs?: (logs: FlowLog[]) => void
    ): Promise<boolean> => {
      const repo = await getBlockRepository();
      const restored = await restoreLocalSnapshot(repo, snapshotId, currentLogs);
      if (!restored) return false;

      if (restored.logs && onRestoreLogs) {
        onRestoreLogs(restored.logs);
      }
      await initMemo();
      markSyncDirty();
      addActivityLog(
        `Rolled back to snapshot (${restored.blockCount} blocks)`,
        'restore',
        'system',
        'm2'
      );
      return true;
    },
    [addActivityLog, initMemo, markSyncDirty]
  );

  const removeSnapshot = useCallback(async (snapshotId: string) => {
    const repo = await getBlockRepository();
    await deleteLocalSnapshot(repo, snapshotId);
  }, []);

  return {
    memoList,
    memoConfig,
    initMemo,
    sweepExpiredBlocks,
    handleNewBlock,
    handleNewMemo,
    handleNewTodo,
    handleNewNote,
    handleNewDraft,
    handleDeleteMemo,
    handleClearBlock,
    handleRestoreBlock,
    handleTogglePin,
    handleSetExpiration,
    handleRotateBlock,
    handleMoveBlock,
    handleMemo,
    handleUpdateTimer,
    handleTimerComplete,
    handleUpdateCounter,
    handleAddTodo,
    handleCheckTodo,
    handleDeleteTodo,
    handleNote,
    handleAddNoteItem,
    handleDeleteNoteItem,
    getTrashBlocks,
    hardDeleteTrashBlock,
    emptyTrash,
    getSnapshots,
    createManualSnapshot,
    restoreSnapshot,
    removeSnapshot,
  };
}

export default useMemo;
