import React from 'react';

import type {
  BlockColor,
  BlockSize,
  CounterValue,
  ThemePreset,
} from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface CounterProps {
  value: CounterValue;
  onChange: (next: CounterValue) => void;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const Counter: React.FC<CounterProps> = ({
  value,
  onChange,
  containerProps,
  blockColor = 'm',
  theme = 'light',
  size = 'normal',
  onExpand,
}) => {
  const step = value.step || 1;
  const target = value.target;
  const progress =
    target && target > 0
      ? Math.min(100, Math.max(0, (value.count / target) * 100))
      : null;

  return (
    <MemoBox
      {...containerProps}
      blockColor={blockColor}
      theme={theme}
      size={size}
      compactPreview={`${value.label}: ${value.count}${
        target !== undefined ? ` / ${target}` : ''
      }`}
      onExpand={onExpand}
    >
      <input
        type="text"
        value={value.label}
        onChange={e => onChange({ ...value, label: e.target.value })}
        placeholder="Counter label..."
        className={style.labelInput}
      />

      <div className={style.metricRow}>
        <button
          type="button"
          className={style.pillBtn}
          onClick={() =>
            onChange({ ...value, count: Math.max(0, value.count - step) })
          }
        >
          -
        </button>

        <div>
          <span className={style.bigNumber}>{value.count}</span>
          {target !== undefined && (
            <span className={style.statusTag}> / {target}</span>
          )}
        </div>

        <button
          type="button"
          className={style.primaryBtnTeal}
          onClick={() => onChange({ ...value, count: value.count + step })}
        >
          +
        </button>
      </div>

      {progress !== null && (
        <div className={style.progressTrack}>
          <div
            className={style.progressBarM}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className={style.controlsRow}>
        <span className={style.statusTag}>Step: {step}</span>
        <button
          type="button"
          className={style.pillBtn}
          onClick={() => onChange({ ...value, count: 0 })}
        >
          Reset
        </button>
      </div>
    </MemoBox>
  );
};

export default Counter;
