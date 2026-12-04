import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import {
  type BlockEntity,
  type BlockType,
  type MemoFlowBackupV2,
  type NoteItem,
  type TodoItem,
  generateBlockId,
} from './block';

const VALID_BLOCK_TYPES: BlockType[] = ['memo', 'todo', 'note', 'draft'];

export interface ParsedBackupResult {
  schemaVersion: 1 | 2;
  blocks: BlockEntity[];
  config?: MemoConfigStateProps;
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
        todo: typeof candidate.todo === 'string' ? candidate.todo : String(candidate.todo ?? ''),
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
            idx: typeof candidate.idx === 'number' && Number.isFinite(candidate.idx) ? candidate.idx : idx + 1,
            type: typeof candidate.type === 'string' && candidate.type ? candidate.type : idx === 0 ? 'h1' : 'p',
            value: typeof candidate.value === 'string' ? candidate.value : String(candidate.value ?? ''),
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

  const createdAt = normalizeTimestamp(candidate.createdAt, fallbackTimestamp + fallbackOrder);
  const updatedAt = normalizeTimestamp(candidate.updatedAt, createdAt);
  const deletedAt =
    typeof candidate.deletedAt === 'number' && Number.isFinite(candidate.deletedAt)
      ? candidate.deletedAt
      : null;
  const order =
    typeof candidate.order === 'number' && Number.isFinite(candidate.order)
      ? candidate.order
      : fallbackOrder;

  const baseMeta = {
    id: rawId,
    idx: rawId,
    createdAt,
    updatedAt,
    deletedAt,
    order,
  };

  switch (candidate.type) {
    case 'memo':
      return {
        ...baseMeta,
        type: 'memo',
        props: typeof candidate.props === 'string' ? candidate.props : String(candidate.props ?? ''),
      };
    case 'draft':
      return {
        ...baseMeta,
        type: 'draft',
        props: typeof candidate.props === 'string' ? candidate.props : String(candidate.props ?? ''),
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
  }
}

function normalizeConfig(raw: unknown): MemoConfigStateProps | undefined {
  if (raw === null || typeof raw !== 'object') return undefined;
  const candidate = raw as Record<string, unknown>;
  if (candidate.sort === 'latest' || candidate.sort === 'oldest') {
    return { sort: candidate.sort };
  }
  return undefined;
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
      return {
        schemaVersion: 2,
        blocks,
        config: normalizeConfig(candidate.config),
      };
    }
  }

  throw new Error('Unsupported backup payload format.');
}

export function createBackupPayload(
  blocks: BlockEntity[],
  config?: MemoConfigStateProps,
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
