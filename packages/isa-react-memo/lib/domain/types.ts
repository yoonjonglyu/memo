export type BlockType =
  | 'memo'
  | 'todo'
  | 'note'
  | 'draft'
  | 'timer'
  | 'counter';

export type BlockColor = 'm' | 'o' | 'm2' | 'e';
export type BlockSize = 'normal' | 'wide' | 'compact';
export type ThemePreset = 'light' | 'dark' | 'tetris';

export interface TodoItem {
  isAvail: boolean;
  todo: string;
}

export interface NoteItem {
  idx: number;
  type: string;
  value: string;
}

export interface TimerValue {
  label: string;
  durationSec: number;
  remainingSec: number;
  status: 'idle' | 'running' | 'paused' | 'done';
  lastStartedAt: number | null;
  soundEnabled?: boolean;
}

export interface CounterValue {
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
  props: TodoItem[];
}

export interface NoteBlock extends BlockMetadata {
  type: 'note';
  props: NoteItem[];
}

export interface DraftBlock extends BlockMetadata {
  type: 'draft';
  props: string;
}

export interface TimerBlock extends BlockMetadata {
  type: 'timer';
  props: TimerValue;
}

export interface CounterBlock extends BlockMetadata {
  type: 'counter';
  props: CounterValue;
}

export type BlockEntity =
  | MemoBlock
  | TodoBlock
  | NoteBlock
  | DraftBlock
  | TimerBlock
  | CounterBlock;

export interface MemoConfig {
  sort: 'latest' | 'oldest';
  theme?: ThemePreset;
}

export interface MemoFlowBackupV2 {
  schemaVersion: 2;
  exportedAt: number;
  deviceId?: string;
  blocks: BlockEntity[];
  config?: MemoConfig;
}

export const BLOCK_DEFAULT_COLORS: Record<BlockType, BlockColor> = {
  memo: 'm',
  todo: 'o',
  note: 'm2',
  draft: 'e',
  timer: 'm2',
  counter: 'm',
};
