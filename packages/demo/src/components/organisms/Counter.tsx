import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMinus,
  faPlus,
  faRotateLeft,
} from '@fortawesome/free-solid-svg-icons';

import type { BlockColor, CounterProps } from '../../domain/block';
import MemoBox from '../atoms/MemoBox';

export interface CounterCardProps {
  value: CounterProps;
  onChange: (next: CounterProps) => void;
  blockColor?: BlockColor;
}

const Counter: React.FC<CounterCardProps> = ({
  value,
  onChange,
  blockColor = 'm',
}) => {
  const step = value.step || 1;
  const target = value.target;
  const progress =
    target && target > 0
      ? Math.min(100, Math.max(0, (value.count / target) * 100))
      : null;

  return (
    <MemoBox blockColor={blockColor}>
      <div className="flex flex-col gap-3 p-1">
        <input
          type="text"
          value={value.label}
          onChange={e => onChange({ ...value, label: e.target.value })}
          placeholder="Counter label..."
          className="text-xs font-black uppercase tracking-wider text-gray-600 bg-transparent border-b border-gray-100 pb-1 focus:border-memo-m"
        />

        <div className="flex items-center justify-between gap-2 py-1">
          <button
            type="button"
            aria-label="decrement-counter"
            onClick={() =>
              onChange({ ...value, count: Math.max(0, value.count - step) })
            }
            className="w-9 h-9 flex items-center justify-center border-2 border-gray-200 text-gray-600 hover:border-gray-400 active:translate-y-0.5"
          >
            <FontAwesomeIcon icon={faMinus} />
          </button>

          <div className="text-center">
            <span className="text-3xl font-black text-gray-800 tabular-nums">
              {value.count}
            </span>
            {target !== undefined && (
              <span className="text-xs font-bold text-gray-400 ml-1">
                / {target}
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label="increment-counter"
            onClick={() => onChange({ ...value, count: value.count + step })}
            className="w-9 h-9 flex items-center justify-center bg-memo-m text-white shadow-sm hover:opacity-90 active:translate-y-0.5"
          >
            <FontAwesomeIcon icon={faPlus} />
          </button>
        </div>

        {progress !== null && (
          <div className="w-full h-1.5 bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-memo-m transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] text-gray-400">
          <label className="flex items-center gap-1 font-bold uppercase">
            Target
            <input
              type="number"
              min={1}
              value={target ?? ''}
              placeholder="∞"
              onChange={e => {
                const parsed = parseInt(e.target.value, 10);
                onChange({
                  ...value,
                  target:
                    Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
                });
              }}
              className="w-12 px-1 py-0.5 border border-gray-200 text-gray-700 text-center"
            />
          </label>
          <button
            type="button"
            aria-label="reset-counter"
            onClick={() => onChange({ ...value, count: 0 })}
            className="flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-600 font-bold uppercase hover:bg-gray-200"
          >
            <FontAwesomeIcon icon={faRotateLeft} />
            Reset
          </button>
        </div>
      </div>
    </MemoBox>
  );
};

export default Counter;
