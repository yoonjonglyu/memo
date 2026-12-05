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
  textClass: string;
  createDefault: (order: number, now?: number) => BlockEntity;
  toMarkdown: (block: BlockEntity) => string;
  toHtml: (block: BlockEntity) => string;
  extractSearchText: (block: BlockEntity) => string;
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
    textClass: 'text-memo-m',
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
        pinned: false,
        expiresAt: null,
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
    extractSearchText: block => (block.type === 'memo' ? block.props : ''),
  },
  todo: {
    type: 'todo',
    label: 'Todo',
    description: 'Action item',
    color: 'o',
    bgClass: 'bg-memo-o',
    borderClass: 'border-memo-o',
    textClass: 'text-memo-o',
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
        pinned: false,
        expiresAt: null,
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
            `<li${
              item.isAvail
                ? ' style="text-decoration:line-through;opacity:0.6;"'
                : ''
            }>${escapeHtml(item.todo)}</li>`
        )
        .join('')}</ul></section>`;
    },
    extractSearchText: block =>
      block.type === 'todo' ? block.props.map(i => i.todo).join(' ') : '',
  },
  note: {
    type: 'note',
    label: 'Note',
    description: 'List up mind',
    color: 'm2',
    bgClass: 'bg-memo-m2',
    borderClass: 'border-memo-m2',
    textClass: 'text-memo-m2',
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
        pinned: false,
        expiresAt: null,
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
    extractSearchText: block =>
      block.type === 'note' ? block.props.map(i => i.value).join(' ') : '',
  },
  draft: {
    type: 'draft',
    label: 'Draft',
    description: 'Unsorted idea',
    color: 'e',
    bgClass: 'bg-memo-e',
    borderClass: 'border-memo-e',
    textClass: 'text-memo-e',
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
        pinned: false,
        expiresAt: null,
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
      <div style="white-space: pre-wrap; font-size: 1.1rem; line-height: 1.8;">${escapeHtml(
        block.props
      )}</div>
    </section>`;
    },
    extractSearchText: block => (block.type === 'draft' ? block.props : ''),
  },
  timer: {
    type: 'timer',
    label: 'Focus',
    description: 'Pomodoro & countdown',
    color: 'm2',
    bgClass: 'bg-memo-m2',
    borderClass: 'border-memo-m2',
    textClass: 'text-memo-m2',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'timer',
        props: {
          label: 'Focus Sprint',
          durationSec: 25 * 60,
          remainingSec: 25 * 60,
          status: 'idle',
          lastStartedAt: null,
        },
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
        pinned: false,
        expiresAt: null,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'timer') return '';
      const mins = Math.round(block.props.durationSec / 60);
      return `### ⏱ ${block.props.label} (${mins}m - ${block.props.status})\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'timer') return '';
      const mins = Math.round(block.props.durationSec / 60);
      return `<section><h3>⏱ ${escapeHtml(block.props.label)}</h3><p>${mins}m (${escapeHtml(block.props.status)})</p></section>`;
    },
    extractSearchText: block =>
      block.type === 'timer' ? block.props.label : '',
  },
  counter: {
    type: 'counter',
    label: 'Counter',
    description: 'Quick tally & habit',
    color: 'm',
    bgClass: 'bg-memo-m',
    borderClass: 'border-memo-m',
    textClass: 'text-memo-m',
    createDefault: (order: number, now: number = Date.now()) => {
      const id = generateBlockId();
      return {
        id,
        idx: id,
        type: 'counter',
        props: {
          label: 'Daily Check-in',
          count: 0,
          step: 1,
          target: 5,
        },
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        order,
        pinned: false,
        expiresAt: null,
      };
    },
    toMarkdown: block => {
      if (block.type !== 'counter') return '';
      const target = block.props.target ? ` / ${block.props.target}` : '';
      return `### 🔢 ${block.props.label}: ${block.props.count}${target}\n\n`;
    },
    toHtml: block => {
      if (block.type !== 'counter') return '';
      const target = block.props.target ? ` / ${block.props.target}` : '';
      return `<section><h3>🔢 ${escapeHtml(block.props.label)}</h3><p>${block.props.count}${target}</p></section>`;
    },
    extractSearchText: block =>
      block.type === 'counter' ? block.props.label : '',
  },
};

export const BLOCK_TYPE_LIST: BlockDefinition[] = [
  BLOCK_REGISTRY.memo,
  BLOCK_REGISTRY.todo,
  BLOCK_REGISTRY.note,
  BLOCK_REGISTRY.draft,
  BLOCK_REGISTRY.timer,
  BLOCK_REGISTRY.counter,
];

export function getBlockDefinition(type: BlockType): BlockDefinition {
  return BLOCK_REGISTRY[type];
}

const HASHTAG_REGEX = /#([0-9A-Za-z가-힣_-]+)/g;

export function extractTagsFromBlock(block: BlockEntity): string[] {
  const text = getBlockDefinition(block.type).extractSearchText(block);
  const tags = new Set<string>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(HASHTAG_REGEX.source, 'g');
  while ((match = regex.exec(text)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags);
}

export function extractTagsFromBlocks(blocks: BlockEntity[]): string[] {
  const all = new Set<string>();
  blocks.forEach(block => {
    extractTagsFromBlock(block).forEach(tag => all.add(tag));
  });
  return Array.from(all).sort();
}

export function matchesBlockFilter(
  block: BlockEntity,
  filter: {
    types: BlockType[];
    searchQuery: string;
    tag: string | null;
  }
): boolean {
  if (filter.types.length > 0 && !filter.types.includes(block.type)) {
    return false;
  }

  if (filter.tag) {
    const tags = extractTagsFromBlock(block);
    if (!tags.includes(filter.tag.toLowerCase())) {
      return false;
    }
  }

  const query = filter.searchQuery.trim().toLowerCase();
  if (query.length > 0) {
    const text = getBlockDefinition(block.type)
      .extractSearchText(block)
      .toLowerCase();
    const label = getBlockDefinition(block.type).label.toLowerCase();
    if (!text.includes(query) && !label.includes(query)) {
      return false;
    }
  }

  return true;
}

export function getBlockPreviewText(block: BlockEntity): string {
  const raw = getBlockDefinition(block.type).extractSearchText(block).trim();
  if (!raw) return `Empty ${getBlockDefinition(block.type).label}`;
  return raw.length > 60 ? `${raw.slice(0, 60)}...` : raw;
}
