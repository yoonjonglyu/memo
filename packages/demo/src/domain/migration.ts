import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import type { FlowLog } from '../store/log/flowLogState';
import {
  type BlockEntity,
  type BlockSize,
  type BlockType,
  type CounterProps,
  type MemoFlowBackupV2,
  type NoteItem,
  type TimerProps,
  type TodoItem,
  generateBlockId,
} from './block';

const VALID_BLOCK_TYPES: BlockType[] = [
  'memo',
  'todo',
  'note',
  'draft',
  'timer',
  'counter',
];

export interface ParsedBackupResult {
  schemaVersion: 1 | 2;
  blocks: BlockEntity[];
  config?: MemoConfigStateProps;
  logs?: FlowLog[];
}

export function isValidBlockType(type: unknown): type is BlockType {
  return (
    typeof type === 'string' && VALID_BLOCK_TYPES.includes(type as BlockType)
  );
}

function normalizeTodoProps(rawProps: unknown): TodoItem[] {
  if (!Array.isArray(rawProps)) return [];
  return rawProps
    .filter(item => item !== null && typeof item === 'object')
    .map(item => {
      const candidate = item as Record<string, unknown>;
      return {
        isAvail: Boolean(candidate.isAvail),
        todo:
          typeof candidate.todo === 'string'
            ? candidate.todo
            : String(candidate.todo ?? ''),
      };
    });
}

function normalizeNoteProps(rawProps: unknown): NoteItem[] {
  const items = Array.isArray(rawProps)
    ? rawProps
        .filter(item => item !== null && typeof item === 'object')
        .map((item, idx) => {
          const candidate = item as Record<string, unknown>;
          return {
            idx:
              typeof candidate.idx === 'number' && Number.isFinite(candidate.idx)
                ? candidate.idx
                : idx + 1,
            type:
              typeof candidate.type === 'string' && candidate.type
                ? candidate.type
                : idx === 0
                ? 'h1'
                : 'p',
            value:
              typeof candidate.value === 'string'
                ? candidate.value
                : String(candidate.value ?? ''),
          };
        })
    : [];

  if (items.length === 0) {
    return [
      { idx: 1, type: 'h1', value: '' },
      { idx: 2, type: 'p', value: '' },
    ];
  }

  return items;
}

function normalizeTimerProps(rawProps: unknown): TimerProps {
  const candidate =
    rawProps !== null && typeof rawProps === 'object'
      ? (rawProps as Record<string, unknown>)
      : {};
  const durationSec =
    typeof candidate.durationSec === 'number' &&
    Number.isFinite(candidate.durationSec) &&
    candidate.durationSec > 0
      ? candidate.durationSec
      : 25 * 60;
  const remainingSec =
    typeof candidate.remainingSec === 'number' &&
    Number.isFinite(candidate.remainingSec) &&
    candidate.remainingSec >= 0
      ? Math.min(candidate.remainingSec, durationSec)
      : durationSec;
  const status =
    candidate.status === 'idle' ||
    candidate.status === 'running' ||
    candidate.status === 'paused' ||
    candidate.status === 'done'
      ? candidate.status
      : 'idle';

  return {
    label: typeof candidate.label === 'string' ? candidate.label : 'Focus Sprint',
    durationSec,
    remainingSec,
    status,
    lastStartedAt:
      typeof candidate.lastStartedAt === 'number' &&
      Number.isFinite(candidate.lastStartedAt)
        ? candidate.lastStartedAt
        : null,
    soundEnabled:
      typeof candidate.soundEnabled === 'boolean'
        ? candidate.soundEnabled
        : true,
  };
}

function normalizeCounterProps(rawProps: unknown): CounterProps {
  const candidate =
    rawProps !== null && typeof rawProps === 'object'
      ? (rawProps as Record<string, unknown>)
      : {};
  const count =
    typeof candidate.count === 'number' && Number.isFinite(candidate.count)
      ? candidate.count
      : 0;
  const step =
    typeof candidate.step === 'number' &&
    Number.isFinite(candidate.step) &&
    candidate.step > 0
      ? candidate.step
      : 1;
  const target =
    typeof candidate.target === 'number' &&
    Number.isFinite(candidate.target) &&
    candidate.target > 0
      ? candidate.target
      : undefined;

  return {
    label: typeof candidate.label === 'string' ? candidate.label : 'Daily Check-in',
    count,
    step,
    ...(target !== undefined ? { target } : {}),
  };
}

function normalizeTimestamp(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/**
 * Normalizes either a v1 (`{ idx, type, props }`) or v2 (`BlockEntity`) block
 * without losing existing IDs or content. Returns `null` if the entry is invalid.
 */
export function normalizeBlock(
  raw: unknown,
  fallbackOrder: number,
  fallbackTimestamp: number = Date.now()
): BlockEntity | null {
  if (raw === null || typeof raw !== 'object') return null;

  const candidate = raw as Record<string, unknown>;
  if (!isValidBlockType(candidate.type)) return null;

  const rawId =
    typeof candidate.id === 'string' && candidate.id.trim().length > 0
      ? candidate.id
      : typeof candidate.idx === 'string' && candidate.idx.trim().length > 0
      ? candidate.idx
      : generateBlockId();

  const createdAt = normalizeTimestamp(
    candidate.createdAt,
    fallbackTimestamp + fallbackOrder
  );
  const updatedAt = normalizeTimestamp(candidate.updatedAt, createdAt);
  const deletedAt =
    typeof candidate.deletedAt === 'number' && Number.isFinite(candidate.deletedAt)
      ? candidate.deletedAt
      : null;
  const order =
    typeof candidate.order === 'number' && Number.isFinite(candidate.order)
      ? candidate.order
      : fallbackOrder;
  const pinned = Boolean(candidate.pinned);
  const expiresAt =
    typeof candidate.expiresAt === 'number' &&
    Number.isFinite(candidate.expiresAt) &&
    candidate.expiresAt > 0
      ? candidate.expiresAt
      : null;
  const size: BlockSize =
    candidate.size === 'wide' || candidate.size === 'compact'
      ? candidate.size
      : 'normal';

  const baseMeta = {
    id: rawId,
    idx: rawId,
    createdAt,
    updatedAt,
    deletedAt,
    order,
    pinned,
    expiresAt,
    size,
  };

  switch (candidate.type) {
    case 'memo':
      return {
        ...baseMeta,
        type: 'memo',
        props:
          typeof candidate.props === 'string'
            ? candidate.props
            : String(candidate.props ?? ''),
      };
    case 'draft':
      return {
        ...baseMeta,
        type: 'draft',
        props:
          typeof candidate.props === 'string'
            ? candidate.props
            : String(candidate.props ?? ''),
      };
    case 'todo':
      return {
        ...baseMeta,
        type: 'todo',
        props: normalizeTodoProps(candidate.props),
      };
    case 'note':
      return {
        ...baseMeta,
        type: 'note',
        props: normalizeNoteProps(candidate.props),
      };
    case 'timer':
      return {
        ...baseMeta,
        type: 'timer',
        props: normalizeTimerProps(candidate.props),
      };
    case 'counter':
      return {
        ...baseMeta,
        type: 'counter',
        props: normalizeCounterProps(candidate.props),
      };
  }
}

function normalizeConfig(raw: unknown): MemoConfigStateProps | undefined {
  if (raw === null || typeof raw !== 'object') return undefined;
  const candidate = raw as Record<string, unknown>;
  const sort =
    candidate.sort === 'latest' || candidate.sort === 'oldest'
      ? candidate.sort
      : undefined;
  const theme =
    candidate.theme === 'light' ||
    candidate.theme === 'dark' ||
    candidate.theme === 'tetris'
      ? candidate.theme
      : undefined;

  if (!sort && !theme) return undefined;
  return {
    sort: sort ?? 'oldest',
    ...(theme ? { theme } : {}),
  };
}

function normalizeLogs(raw: unknown): FlowLog[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const logs: FlowLog[] = [];
  raw.forEach(item => {
    if (item === null || typeof item !== 'object') return;
    const c = item as Record<string, unknown>;
    if (
      typeof c.id !== 'string' ||
      typeof c.timestamp !== 'number' ||
      (c.category !== 'activity' && c.category !== 'status') ||
      typeof c.content !== 'string'
    ) {
      return;
    }
    logs.push({
      id: c.id,
      timestamp: c.timestamp,
      category: c.category,
      content: c.content,
      ...(typeof c.actionType === 'string'
        ? { actionType: c.actionType as FlowLog['actionType'] }
        : {}),
      ...(typeof c.sourceType === 'string'
        ? { sourceType: c.sourceType as FlowLog['sourceType'] }
        : {}),
      ...(c.color === 'm' ||
      c.color === 'o' ||
      c.color === 'm2' ||
      c.color === 'e'
        ? { color: c.color }
        : {}),
    });
  });
  return logs;
}

/**
 * Parses either a v1 array backup (`MemoListStateProps[]`) or a v2 structured
 * backup (`MemoFlowBackupV2`), throwing an informative Error for invalid payloads.
 */
export function parseBackupPayload(
  raw: unknown,
  options?: { defaultTimestamp?: number }
): ParsedBackupResult {
  const defaultTs = options?.defaultTimestamp ?? Date.now();

  if (Array.isArray(raw)) {
    const blocks: BlockEntity[] = [];
    raw.forEach((item, index) => {
      const normalized = normalizeBlock(item, index, defaultTs);
      if (normalized) blocks.push(normalized);
    });
    return {
      schemaVersion: 1,
      blocks,
    };
  }

  if (raw !== null && typeof raw === 'object') {
    const candidate = raw as Record<string, unknown>;
    if (candidate.schemaVersion === 2 && Array.isArray(candidate.blocks)) {
      const blocks: BlockEntity[] = [];
      candidate.blocks.forEach((item, index) => {
        const normalized = normalizeBlock(item, index, defaultTs);
        if (normalized) blocks.push(normalized);
      });
      const logs = normalizeLogs(candidate.logs);
      return {
        schemaVersion: 2,
        blocks,
        config: normalizeConfig(candidate.config),
        ...(logs !== undefined ? { logs } : {}),
      };
    }
  }

  throw new Error('Unsupported backup payload format.');
}

export function createBackupPayload(
  blocks: BlockEntity[],
  config?: MemoConfigStateProps,
  deviceId?: string,
  logs?: FlowLog[]
): MemoFlowBackupV2 {
  return {
    schemaVersion: 2,
    exportedAt: Date.now(),
    ...(deviceId ? { deviceId } : {}),
    blocks,
    ...(config ? { config } : {}),
    ...(logs ? { logs } : {}),
  };
}

/**
 * Filters out soft-deleted tombstones and sorts active blocks stably by order then createdAt.
 */
export function toActiveBlocks(blocks: BlockEntity[]): BlockEntity[] {
  return blocks
    .filter(block => block.deletedAt === null)
    .slice()
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.createdAt - b.createdAt;
    });
}
