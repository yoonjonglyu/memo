import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faCheckDouble,
  faClock,
  faRotate,
  faThumbtack,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';

import Counter from '../../components/organisms/Counter';
import Draft from '../../components/organisms/Draft';
import Memo from '../../components/organisms/Memo';
import Note, { NoteValueProps } from '../../components/organisms/Note';
import Timer from '../../components/organisms/Timer';
import Todo, { TodoValueProps } from '../../components/organisms/Todo';
import type {
  BlockColor,
  BlockEntity,
  BlockSize,
  BlockType,
  CounterProps,
  TimerProps,
} from '../../domain/block';
import {
  getBlockDefinition,
  getBlockPreviewText,
} from '../../domain/blockRegistry';
import useMemo from '../../hooks/useMemo';

export interface MemoItemProps {
  blockId?: string;
  index: number;
  type: BlockType;
  props: BlockEntity['props'];
  isEdit: boolean;
  blockColor?: BlockColor | string;
  pinned?: boolean;
  expiresAt?: number | null;
  size?: BlockSize;
  canMovePrev?: boolean;
  canMoveNext?: boolean;
  onMove?: (direction: 'prev' | 'next') => void;
}

function formatRemainingTtl(expiresAt: number): string {
  const diffMs = Math.max(0, expiresAt - Date.now());
  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours <= 24) return `${hours}h`;
  const days = Math.ceil(hours / 24);
  return `${days}d`;
}

function getEndOfTodayTimestamp(): number {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).getTime();
}

function getCompactSummary(type: BlockType, props: BlockEntity['props']): string {
  if (type === 'todo' && Array.isArray(props)) {
    const items = props as TodoValueProps[];
    const done = items.filter(i => i.isAvail).length;
    return `${done}/${items.length} done${
      items[0]?.todo ? ` • ${items[0].todo}` : ''
    }`;
  }
  if (type === 'timer' && props && typeof props === 'object' && !Array.isArray(props)) {
    const t = props as TimerProps;
    const mins = Math.ceil(t.remainingSec / 60);
    return `${t.label} (${mins}m • ${t.status})`;
  }
  if (type === 'counter' && props && typeof props === 'object' && !Array.isArray(props)) {
    const c = props as CounterProps;
    return `${c.label}: ${c.count}${c.target ? ` / ${c.target}` : ''}`;
  }
  return getBlockPreviewText({
    id: 'preview',
    idx: 'preview',
    type,
    props,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    order: 0,
  } as BlockEntity);
}

const MemoItem: React.FC<MemoItemProps> = ({
  blockId,
  index,
  type,
  props,
  isEdit,
  blockColor,
  pinned = false,
  expiresAt = null,
  size = 'normal',
  canMovePrev = false,
  canMoveNext = false,
  onMove,
}) => {
  const {
    handleMemo,
    handleDeleteMemo,
    handleClearBlock,
    handleTogglePin,
    handleSetExpiration,
    handleRotateBlock,
    handleUpdateTimer,
    handleTimerComplete,
    handleUpdateCounter,
    handleAddTodo,
    handleCheckTodo,
    handleDeleteTodo,
    handleNote,
    handleAddNoteItem,
    handleDeleteNoteItem,
  } = useMemo();

  const [showTtlMenu, setShowTtlMenu] = useState(false);

  const targetKey = blockId ?? index;
  const resolvedColor = (blockColor ?? getBlockDefinition(type).color) as BlockColor;

  const borderColors: Record<BlockColor, string> = {
    m: 'border-memo-m',
    o: 'border-memo-o',
    m2: 'border-memo-m2',
    e: 'border-memo-e',
  };

  const isTodoClearable =
    type === 'todo' &&
    Array.isArray(props) &&
    props.length > 0 &&
    (props as TodoValueProps[]).every(item => item.isAvail);

  const applyTtl = (nextExpiresAt: number | null) => {
    handleSetExpiration(targetKey, nextExpiresAt);
    setShowTtlMenu(false);
  };

  return (
    <div
      className={`
      relative w-full group transition-all duration-300
      ${isEdit ? 'opacity-85 scale-95' : 'opacity-100'}
    `}
    >
      {/* 상단 테트리스 메타 액션 바 (HOLD / ROTATE / TTL / CLEAR) */}
      <div className="flex items-center justify-between px-1 mb-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            {getBlockDefinition(type).label}
          </span>
          {size !== 'normal' && (
            <span className="px-1 py-0.5 text-[9px] font-black uppercase bg-gray-200 text-gray-600 rounded-tetris">
              {size === 'wide' ? '2x1' : '1-LINE'}
            </span>
          )}
          {expiresAt && (
            <span className="px-1.5 py-0.5 text-[9px] font-black bg-amber-100 text-amber-800 rounded-tetris">
              TTL {formatRemainingTtl(expiresAt)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 relative">
          {isTodoClearable && (
            <button
              type="button"
              aria-label="clear-block"
              onClick={() => handleClearBlock(targetKey)}
              className="px-2 py-0.5 text-[10px] font-black uppercase bg-memo-o text-white rounded-tetris shadow-sm hover:opacity-90 flex items-center gap-1"
              title="Clear completed Todo block"
            >
              <FontAwesomeIcon icon={faCheckDouble} />
              Clear
            </button>
          )}

          <button
            type="button"
            aria-label="rotate-block"
            onClick={() => handleRotateBlock(targetKey)}
            className={`w-6 h-6 flex items-center justify-center text-[10px] border rounded-tetris transition-colors ${
              size !== 'normal'
                ? 'border-memo-o text-memo-o bg-indigo-50'
                : 'border-gray-200 text-gray-400 hover:text-gray-700 bg-white'
            }`}
            title={`Rotate block (${size}: Normal → Wide → Compact)`}
          >
            <FontAwesomeIcon icon={faRotate} />
          </button>

          <button
            type="button"
            aria-label="ttl-menu"
            onClick={() => setShowTtlMenu(prev => !prev)}
            className={`w-6 h-6 flex items-center justify-center text-[10px] border rounded-tetris transition-colors ${
              expiresAt
                ? 'border-memo-m2 text-memo-m2 bg-orange-50'
                : 'border-gray-200 text-gray-400 hover:text-gray-700 bg-white'
            }`}
            title="Auto-expire timer"
          >
            <FontAwesomeIcon icon={faClock} />
          </button>

          <button
            type="button"
            aria-label="pin-block"
            onClick={() => handleTogglePin(targetKey)}
            className={`w-6 h-6 flex items-center justify-center text-[10px] border rounded-tetris transition-colors ${
              pinned
                ? 'border-memo-m bg-memo-m text-white'
                : 'border-gray-200 text-gray-400 hover:text-gray-700 bg-white'
            }`}
            title={pinned ? 'Release from HOLD' : 'HOLD block on top'}
          >
            <FontAwesomeIcon icon={faThumbtack} />
          </button>

          {showTtlMenu && (
            <div className="absolute right-0 top-7 z-20 bg-white border-2 border-gray-800 shadow-lg p-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => applyTtl(null)}
                className="px-1.5 py-0.5 text-[10px] font-bold hover:bg-gray-100"
              >
                ∞
              </button>
              <button
                type="button"
                onClick={() => applyTtl(getEndOfTodayTimestamp())}
                className="px-1.5 py-0.5 text-[10px] font-bold hover:bg-gray-100"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => applyTtl(Date.now() + 24 * 60 * 60 * 1000)}
                className="px-1.5 py-0.5 text-[10px] font-bold hover:bg-gray-100"
              >
                24h
              </button>
              <button
                type="button"
                onClick={() => applyTtl(Date.now() + 7 * 24 * 60 * 60 * 1000)}
                className="px-1.5 py-0.5 text-[10px] font-bold hover:bg-gray-100"
              >
                7d
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 테트리스 블록 컨테이너 */}
      {size === 'compact' ? (
        <div
          onClick={() => handleRotateBlock(targetKey, 'normal')}
          role="button"
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleRotateBlock(targetKey, 'normal');
            }
          }}
          className={`
            cursor-pointer bg-white border-l-8 ${borderColors[resolvedColor]}
            border-y border-r border-gray-200 px-3 py-2.5
            shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]
            hover:-translate-y-0.5 transition-all flex items-center justify-between gap-2
          `}
          title="Click to expand block"
        >
          <span className="text-xs font-medium text-gray-700 truncate">
            {getCompactSummary(type, props)}
          </span>
          <span className="text-[9px] font-black uppercase text-gray-400 shrink-0">
            Expand
          </span>
        </div>
      ) : (
        <div
          className={`
          bg-white border-l-8 ${borderColors[resolvedColor]} 
          p-1 min-h-30 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] 
          hover:shadow-[4px_4px_2px_2px_rgba(0,0,0,0.15)] rounded-sm
        `}
        >
          {type === 'memo' && (
            <Memo
              value={props as string}
              onChange={e => handleMemo(targetKey, e.target.value)}
            />
          )}
          {type === 'todo' && (
            <Todo
              todoItem={props as Array<TodoValueProps>}
              addItemHandler={todo => handleAddTodo(targetKey, todo)}
              checkItemHandler={idx => handleCheckTodo(targetKey, idx)}
              deleteItemHandler={idx => handleDeleteTodo(targetKey, idx)}
              blockColor={resolvedColor}
            />
          )}
          {type === 'note' && (
            <Note
              value={props as Array<NoteValueProps>}
              setValue={(cdx: number, value: NoteValueProps) =>
                handleNote(targetKey, cdx, value)
              }
              func={{
                Enter: (idx: number) => handleAddNoteItem(targetKey, idx, 'p'),
              }}
              addItemHandler={idx => {
                handleAddNoteItem(targetKey, idx, 'p');
              }}
              deleteItemHandler={idx => handleDeleteNoteItem(targetKey, idx)}
              blockColor={resolvedColor}
            />
          )}
          {type === 'draft' && (
            <Draft
              value={props as string}
              onChange={e => handleMemo(targetKey, e.target.value)}
            />
          )}
          {type === 'timer' && (
            <Timer
              value={props as TimerProps}
              onChange={next => handleUpdateTimer(targetKey, next)}
              onComplete={() =>
                handleTimerComplete((props as TimerProps).label)
              }
              blockColor={resolvedColor}
            />
          )}
          {type === 'counter' && (
            <Counter
              value={props as CounterProps}
              onChange={next => handleUpdateCounter(targetKey, next)}
              blockColor={resolvedColor}
            />
          )}
        </div>
      )}

      {/* 편집 모드 액션: 순서 이동 + 삭제 버튼 */}
      {isEdit && (
        <div className="absolute -bottom-2 -right-2 flex items-center gap-1">
          {onMove && (
            <>
              <button
                type="button"
                aria-label="move-prev"
                disabled={!canMovePrev}
                onClick={() => onMove('prev')}
                className="w-8 h-8 bg-white text-gray-700 border-2 border-gray-800 shadow-md flex items-center justify-center hover:bg-gray-100 disabled:opacity-30"
              >
                <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
              </button>
              <button
                type="button"
                aria-label="move-next"
                disabled={!canMoveNext}
                onClick={() => onMove('next')}
                className="w-8 h-8 bg-white text-gray-700 border-2 border-gray-800 shadow-md flex items-center justify-center hover:bg-gray-100 disabled:opacity-30"
              >
                <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="delete-item"
            onClick={() => handleDeleteMemo(targetKey)}
            className="w-10 h-10 bg-memo-e text-white border-2 border-gray-800 shadow-md rounded-none flex items-center justify-center hover:bg-red-600 transition-colors"
          >
            <FontAwesomeIcon icon={faTrashCan} />
          </button>
        </div>
      )}
    </div>
  );
};

export default MemoItem;
