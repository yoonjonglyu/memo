import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';
import { FlushQueue } from 'isa-util';

import type { BlockEntity, BlockType, NoteItem } from '../domain/block';
import { getBlockDefinition } from '../domain/blockRegistry';
import { getBlockRepository } from '../repositories';
import MemoConfigState from '../store/config/memoConfigState';
import MemoState, { MemoListState } from '../store/memo/memoListState';
import SyncState from '../store/sync/syncState';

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

function getNextOrder(blocks: BlockEntity[]): number {
  if (blocks.length === 0) return 0;
  return blocks.reduce((max, b) => (b.order > max ? b.order : max), -1) + 1;
}

function useMemo() {
  const [_memo, set_Memo] = useRecoilState(MemoState);
  const memoList = useRecoilValue(MemoListState);
  const memoConfig = useRecoilValue(MemoConfigState);
  const setSyncState = useSetRecoilState(SyncState);
  const { addActivityLog } = useLog();

  const markSyncDirty = () => {
    setSyncState(prev => ({
      ...prev,
      status:
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'offline'
          : 'dirty',
      storageEngine: prev.storageEngine,
    }));
  };

  const resolveBlock = (
    idOrIndex: string | number
  ): BlockEntity | undefined => {
    if (typeof idOrIndex === 'string') {
      return _memo.list.find(item => item.id === idOrIndex && item.deletedAt === null);
    }
    return memoList[idOrIndex];
  };

  const persistUpsert = (block: BlockEntity) => {
    flushQueue.add(`upsert:${block.id}`, async () => {
      const repo = await getBlockRepository();
      await repo.upsertBlock(block);
    });
  };

  const initMemo = async () => {
    const repo = await getBlockRepository();
    const data = await repo.getAllBlocks();
    noteDraftCache.clear();
    data.forEach(block => {
      if (block.type === 'note') {
        noteDraftCache.set(block.id, block.props.map(item => ({ ...item })));
      }
    });
    set_Memo({ list: data, date: performance.now() });
    setSyncState(prev => ({
      ...prev,
      storageEngine: repo.engine,
    }));
  };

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

  const handleDeleteMemo = async (idOrIndex: string | number) => {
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

    markSyncDirty();
    addActivityLog(
      `${target.type.toUpperCase()} block deleted`,
      'delete',
      target.type,
      'e'
    );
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
      addActivityLog(logMessage, logAction, 'todo', 'm');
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

  /**
   * Note 편집 시 타이핑 중 리렌더링으로 인한 커서 튐을 방지하기 위해
   * 모듈 캐시 + 직렬 Promise 큐로 Repository에만 안전하게 영속화한다.
   */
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

  return {
    memoList,
    memoConfig,
    initMemo,
    handleNewBlock,
    handleNewMemo,
    handleNewTodo,
    handleNewNote,
    handleNewDraft,
    handleDeleteMemo,
    handleMemo,
    handleAddTodo,
    handleCheckTodo,
    handleDeleteTodo,
    handleNote,
    handleAddNoteItem,
    handleDeleteNoteItem,
  };
}

export default useMemo;
