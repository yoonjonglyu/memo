import {
  type BlockColor,
  type BlockEntity,
  type BlockType,
  generateBlockId,
} from './block';

export interface BlockDefinition {
  type: BlockType;
  label: string;
  description: string;
  color: BlockColor;
  bgClass: string;
  borderClass: string;
  createDefault: (order: number, now?: number) => BlockEntity;
  toMarkdown: (block: BlockEntity) => string;
  toHtml: (block: BlockEntity) => string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const BLOCK_COLOR_CLASSES: Record<
  BlockColor,
  { bg: string; border: string; text: string }
> = {
  m: {
    bg: 'bg-memo-m',
    border: 'border-memo-m',
    text: 'text-memo-m',
  },
  o: {
    bg: 'bg-memo-o',
    border: 'border-memo-o',
    text: 'text-memo-o',
  },
  m2: {
    bg: 'bg-memo-m2',
    border: 'border-memo-m2',
    text: 'text-memo-m2',
  },
  e: {
    bg: 'bg-memo-e',
    border: 'border-memo-e',
    text: 'text-memo-e',
  },
};

export const BLOCK_REGISTRY: Record<BlockType, BlockDefinition> = {
  memo: {
    type: 'memo',
    label: 'Memo',
    description: 'Quick thought',
    color: 'm',
    bgClass: 'bg-memo-m',
    borderClass: 'border-memo-m',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'memo',
        props: '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'memo') return '';
      return `\`${block.props}\`\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'memo') return '';
      return `<section><textarea>${escapeHtml(block.props)}</textarea></section>`;
    },
  },
  todo: {
    type: 'todo',
    label: 'Todo',
    description: 'Action item',
    color: 'o',
    bgClass: 'bg-memo-o',
    borderClass: 'border-memo-o',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'todo',
        props: [],
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'todo') return '';
      if (block.props.length === 0) return '';
      return `${block.props
        .map(item => `- [${item.isAvail ? 'x' : ' '}] ${item.todo}`)
        .join('\n')}\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'todo') return '';
      return `<section><ul>${block.props
        .map(
          item =>
            `<li${item.isAvail ? ' style="text-decoration:line-through;opacity:0.6;"' : ''}>${escapeHtml(item.todo)}</li>`
        )
        .join('')}</ul></section>`;
    },
  },
  note: {
    type: 'note',
    label: 'Note',
    description: 'List up mind',
    color: 'm2',
    bgClass: 'bg-memo-m2',
    borderClass: 'border-memo-m2',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'note',
        props: [
          { idx: now, type: 'h1', value: '' },
          { idx: now + 1, type: 'p', value: '' },
        ],
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'note') return '';
      return `---\n${block.props
        .map((item, idx) => `${idx} ${item.value}`)
        .join('\n')}\n\n---\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'note') return '';
      return `<section><ol>${block.props
        .map(item => `<li>${escapeHtml(item.value)}</li>`)
        .join('\n')}</ol></section>`;
    },
  },
  draft: {
    type: 'draft',
    label: 'Draft',
    description: 'Unsorted idea',
    color: 'e',
    bgClass: 'bg-memo-e',
    borderClass: 'border-memo-e',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'draft',
        props: '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'draft') return '';
      return `## Draft (초안)\n\n${block.props}\n\n---\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'draft') return '';
      return `
    <section class="draft-section" style="grid-column: 1 / -1; width: 100%; height: auto; min-height: 300px;">
      <h3 style="color: #4dabf7;">📝 Draft</h3>
      <div style="white-space: pre-wrap; font-size: 1.1rem; line-height: 1.8;">${escapeHtml(block.props)}</div>
    </section>`;
    },
  },
};

export const BLOCK_TYPE_LIST: BlockDefinition[] = [
  BLOCK_REGISTRY.memo,
  BLOCK_REGISTRY.todo,
  BLOCK_REGISTRY.note,
  BLOCK_REGISTRY.draft,
];

export function getBlockDefinition(type: BlockType): BlockDefinition {
  return BLOCK_REGISTRY[type];
}
