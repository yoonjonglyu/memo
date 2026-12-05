import type {
  BlockEntity,
  BlockSize,
  BlockType,
  CounterValue,
  MemoConfig,
  MemoFlowBackupV2,
  NoteItem,
  TimerValue,
  TodoItem,
} from './types';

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
  config?: MemoConfig;
}

export function generateBlockId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const random = Math.random().toString(36).slice(2, 10);
  return `blk_${Date.now().toString(36)}_${random}`;
}

export function isValidBlockType(type: unknown): type is BlockType {
  return (
    typeof type === 'string' && VALID_BLOCK_TYPES.includes(type as BlockType)
  );
}

function normalizeTodoProps(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(item => item !== null && typeof item === 'object')
    .map(item => {
      const c = item as Record<string, unknown>;
      return {
        isAvail: Boolean(c.isAvail),
        todo: typeof c.todo === 'string' ? c.todo : String(c.todo ?? ''),
      };
    });
}

function normalizeNoteProps(raw: unknown): NoteItem[] {
  const items = Array.isArray(raw)
    ? raw
        .filter(item => item !== null && typeof item === 'object')
        .map((item, idx) => {
          const c = item as Record<string, unknown>;
          return {
            idx:
              typeof c.idx === 'number' && Number.isFinite(c.idx)
                ? c.idx
                : idx + 1,
            type:
              typeof c.type === 'string' && c.type
                ? c.type
                : idx === 0
                ? 'h1'
                : 'p',
            value:
              typeof c.value === 'string' ? c.value : String(c.value ?? ''),
          };
        })
    : [];

  return items.length > 0
    ? items
    : [
        { idx: 1, type: 'h1', value: '' },
        { idx: 2, type: 'p', value: '' },
      ];
}

function normalizeTimerProps(raw: unknown): TimerValue {
  const c =
    raw !== null && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : {};
  const durationSec =
    typeof c.durationSec === 'number' && c.durationSec > 0
      ? c.durationSec
      : 25 * 60;
  const remainingSec =
    typeof c.remainingSec === 'number' && c.remainingSec >= 0
      ? Math.min(c.remainingSec, durationSec)
      : durationSec;
  const status =
    c.status === 'idle' ||
    c.status === 'running' ||
    c.status === 'paused' ||
    c.status === 'done'
      ? c.status
      : 'idle';

  return {
    label: typeof c.label === 'string' ? c.label : 'Focus Sprint',
    durationSec,
    remainingSec,
    status,
    lastStartedAt:
      typeof c.lastStartedAt === 'number' && Number.isFinite(c.lastStartedAt)
        ? c.lastStartedAt
        : null,
    soundEnabled: typeof c.soundEnabled === 'boolean' ? c.soundEnabled : true,
  };
}

function normalizeCounterProps(raw: unknown): CounterValue {
  const c =
    raw !== null && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : {};
  const target =
    typeof c.target === 'number' && c.target > 0 ? c.target : undefined;
  return {
    label: typeof c.label === 'string' ? c.label : 'Daily Check-in',
    count: typeof c.count === 'number' && Number.isFinite(c.count) ? c.count : 0,
    step: typeof c.step === 'number' && c.step > 0 ? c.step : 1,
    ...(target !== undefined ? { target } : {}),
  };
}

export function normalizeBlock(
  raw: unknown,
  fallbackOrder: number,
  fallbackTimestamp: number = Date.now()
): BlockEntity | null {
  if (raw === null || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (!isValidBlockType(c.type)) return null;

  const id =
    typeof c.id === 'string' && c.id.trim()
      ? c.id
      : typeof c.idx === 'string' && c.idx.trim()
      ? c.idx
      : generateBlockId();

  const createdAt =
    typeof c.createdAt === 'number' && c.createdAt > 0
      ? c.createdAt
      : fallbackTimestamp + fallbackOrder;
  const updatedAt =
    typeof c.updatedAt === 'number' && c.updatedAt > 0
      ? c.updatedAt
      : createdAt;
  const deletedAt =
    typeof c.deletedAt === 'number' && Number.isFinite(c.deletedAt)
      ? c.deletedAt
      : null;
  const order =
    typeof c.order === 'number' && Number.isFinite(c.order)
      ? c.order
      : fallbackOrder;
  const size: BlockSize =
    c.size === 'wide' || c.size === 'compact' ? c.size : 'normal';
  const expiresAt =
    typeof c.expiresAt === 'number' && c.expiresAt > 0 ? c.expiresAt : null;

  const meta = {
    id,
    idx: id,
    createdAt,
    updatedAt,
    deletedAt,
    order,
    pinned: Boolean(c.pinned),
    expiresAt,
    size,
  };

  switch (c.type) {
    case 'memo':
      return {
        ...meta,
        type: 'memo',
        props: typeof c.props === 'string' ? c.props : String(c.props ?? ''),
      };
    case 'draft':
      return {
        ...meta,
        type: 'draft',
        props: typeof c.props === 'string' ? c.props : String(c.props ?? ''),
      };
    case 'todo':
      return {
        ...meta,
        type: 'todo',
        props: normalizeTodoProps(c.props),
      };
    case 'note':
      return {
        ...meta,
        type: 'note',
        props: normalizeNoteProps(c.props),
      };
    case 'timer':
      return {
        ...meta,
        type: 'timer',
        props: normalizeTimerProps(c.props),
      };
    case 'counter':
      return {
        ...meta,
        type: 'counter',
        props: normalizeCounterProps(c.props),
      };
  }
}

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
    return { schemaVersion: 1, blocks };
  }

  if (raw !== null && typeof raw === 'object') {
    const c = raw as Record<string, unknown>;
    if (c.schemaVersion === 2 && Array.isArray(c.blocks)) {
      const blocks: BlockEntity[] = [];
      c.blocks.forEach((item, index) => {
        const normalized = normalizeBlock(item, index, defaultTs);
        if (normalized) blocks.push(normalized);
      });
      const rawCfg = c.config as Record<string, unknown> | undefined;
      const config: MemoConfig | undefined =
        rawCfg &&
        (rawCfg.sort === 'latest' || rawCfg.sort === 'oldest')
          ? {
              sort: rawCfg.sort,
              ...(rawCfg.theme === 'light' ||
              rawCfg.theme === 'dark' ||
              rawCfg.theme === 'tetris'
                ? { theme: rawCfg.theme }
                : {}),
            }
          : undefined;

      return { schemaVersion: 2, blocks, ...(config ? { config } : {}) };
    }
  }

  throw new Error('Unsupported backup payload format.');
}

export function createBackupPayload(
  blocks: BlockEntity[],
  config?: MemoConfig,
  deviceId?: string
): MemoFlowBackupV2 {
  return {
    schemaVersion: 2,
    exportedAt: Date.now(),
    ...(deviceId ? { deviceId } : {}),
    blocks,
    ...(config ? { config } : {}),
  };
}

export function toActiveBlocks(blocks: BlockEntity[]): BlockEntity[] {
  return blocks
    .filter(b => b.deletedAt === null)
    .slice()
    .sort((a, b) =>
      a.order !== b.order ? a.order - b.order : a.createdAt - b.createdAt
    );
}
