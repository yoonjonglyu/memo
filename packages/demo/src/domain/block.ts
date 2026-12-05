import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import type { FlowLog } from '../store/log/flowLogState';

export type BlockType =
  | 'memo'
  | 'todo'
  | 'note'
  | 'draft'
  | 'timer'
  | 'counter';
export type BlockColor = 'm' | 'o' | 'm2' | 'e';
export type BlockSize = 'normal' | 'wide' | 'compact';

export interface TodoItem {
  isAvail: boolean;
  todo: string;
}

export interface NoteItem {
  idx: number;
  type: string;
  value: string;
}

export interface TimerProps {
  label: string;
  durationSec: number;
  remainingSec: number;
  status: 'idle' | 'running' | 'paused' | 'done';
  lastStartedAt: number | null;
  soundEnabled?: boolean;
}

export interface CounterProps {
  label: string;
  count: number;
  step: number;
  target?: number;
}

export interface BlockMetadata {
  id: string;
  idx: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  order: number;
  pinned?: boolean;
  expiresAt?: number | null;
  size?: BlockSize;
}

export interface MemoBlock extends BlockMetadata {
  type: 'memo';
  props: string;
}

export interface TodoBlock extends BlockMetadata {
  type: 'todo';
  props: Array<TodoItem>;
}

export interface NoteBlock extends BlockMetadata {
  type: 'note';
  props: Array<NoteItem>;
}

export interface DraftBlock extends BlockMetadata {
  type: 'draft';
  props: string;
}

export interface TimerBlock extends BlockMetadata {
  type: 'timer';
  props: TimerProps;
}

export interface CounterBlock extends BlockMetadata {
  type: 'counter';
  props: CounterProps;
}

export type BlockEntity =
  | MemoBlock
  | TodoBlock
  | NoteBlock
  | DraftBlock
  | TimerBlock
  | CounterBlock;

export interface LegacyBlockItem {
  id?: string;
  idx?: string;
  type: string;
  props: unknown;
  createdAt?: number;
  updatedAt?: number;
  deletedAt?: number | null;
  order?: number;
  pinned?: boolean;
  expiresAt?: number | null;
  size?: BlockSize;
}

export interface MemoFlowBackupV2 {
  schemaVersion: 2;
  exportedAt: number;
  deviceId?: string;
  blocks: BlockEntity[];
  config?: MemoConfigStateProps;
  logs?: FlowLog[];
}

/**
 * Generates a collision-resistant block ID with fallback for environments
 * without `crypto.randomUUID`.
 */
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

/**
 * Creates the default 4 onboarding cards preserving the legacy `init-1`..`init-4` IDs.
 */
export function createOnboardingBlocks(now: number = Date.now()): BlockEntity[] {
  return [
    {
      id: 'init-1',
      idx: 'init-1',
      type: 'memo',
      props:
        'Welcome to MemoFlow! 👋 Capture your thoughts instantly. This is a "Memo" card, perfect for quick snippets and reminders.',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      order: 0,
      pinned: false,
      expiresAt: null,
    },
    {
      id: 'init-2',
      idx: 'init-2',
      type: 'todo',
      props: [
        { isAvail: true, todo: 'Try adding a new memo' },
        { isAvail: false, todo: 'Explore different card types' },
        { isAvail: false, todo: 'Google Drive Sync (Now with Smart Merge)' },
      ],
      createdAt: now + 1,
      updatedAt: now + 1,
      deletedAt: null,
      order: 1,
      pinned: false,
      expiresAt: null,
    },
    {
      id: 'init-3',
      idx: 'init-3',
      type: 'note',
      props: [
        { idx: 1, type: 'h1', value: 'Structured Thinking' },
        {
          idx: 2,
          type: 'p',
          value:
            'Use "Note" cards to organize ideas with headers and paragraphs. Ideal for project outlines.',
        },
        {
          idx: 3,
          type: 'p',
          value: 'You can edit as much as you want.',
        },
      ],
      createdAt: now + 2,
      updatedAt: now + 2,
      deletedAt: null,
      order: 2,
      pinned: false,
      expiresAt: null,
    },
    {
      id: 'init-4',
      idx: 'init-4',
      type: 'draft',
      props:
        'The "Draft" card is your canvas for long-form writing. Journal your day or brainstorm your next big project here. Your data is stored locally and securely. 🔒',
      createdAt: now + 3,
      updatedAt: now + 3,
      deletedAt: null,
      order: 3,
      pinned: false,
      expiresAt: null,
    },
  ];
}
