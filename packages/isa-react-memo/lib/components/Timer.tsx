import React, { useEffect, useRef, useState } from 'react';

import type {
  BlockColor,
  BlockSize,
  ThemePreset,
  TimerValue,
} from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface TimerProps {
  value: TimerValue;
  onChange: (next: TimerValue) => void;
  onComplete?: () => void;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const PRESETS_MIN = [5, 10, 25];

function formatSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeDisplayRemaining(value: TimerValue, now: number): number {
  if (value.status !== 'running' || !value.lastStartedAt) {
    return value.remainingSec;
  }
  const elapsedSec = Math.floor((now - value.lastStartedAt) / 1000);
  return Math.max(0, value.remainingSec - elapsedSec);
}

const Timer: React.FC<TimerProps> = ({
  value,
  onChange,
  onComplete,
  containerProps,
  blockColor = 'm2',
  theme = 'light',
  size = 'normal',
  onExpand,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const completionNotifiedRef = useRef(false);

  useEffect(() => {
    if (value.status === 'running') {
      completionNotifiedRef.current = false;
    }
  }, [value.status, value.lastStartedAt]);

  useEffect(() => {
    if (value.status !== 'running') return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [value.status, value.lastStartedAt]);

  const displayRemaining = computeDisplayRemaining(value, now);

  useEffect(() => {
    if (value.status === 'running' && displayRemaining <= 0) {
      if (!completionNotifiedRef.current) {
        completionNotifiedRef.current = true;
        onComplete?.();
      }
      onChange({
        ...value,
        remainingSec: 0,
        status: 'done',
        lastStartedAt: null,
      });
    }
  }, [displayRemaining, value, onChange, onComplete]);

  const progress =
    value.durationSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((value.durationSec - displayRemaining) / value.durationSec) * 100
          )
        )
      : 0;

  const handleToggle = () => {
    if (value.status === 'running') {
      const remaining = computeDisplayRemaining(value, Date.now());
      onChange({
        ...value,
        remainingSec: remaining,
        status: remaining <= 0 ? 'done' : 'paused',
        lastStartedAt: null,
      });
      return;
    }

    const baseRemaining =
      value.status === 'done' || value.remainingSec <= 0
        ? value.durationSec
        : value.remainingSec;
    onChange({
      ...value,
      remainingSec: baseRemaining,
      status: 'running',
      lastStartedAt: Date.now(),
    });
  };

  return (
    <MemoBox
      {...containerProps}
      blockColor={blockColor}
      theme={theme}
      size={size}
      compactPreview={`${value.label} (${formatSeconds(displayRemaining)} • ${
        value.status
      })`}
      onExpand={onExpand}
    >
      <input
        type="text"
        value={value.label}
        onChange={e => onChange({ ...value, label: e.target.value })}
        placeholder="Focus label..."
        className={style.labelInput}
      />

      <div className={style.metricRow}>
        <span className={style.bigNumber}>{formatSeconds(displayRemaining)}</span>
        <span className={style.statusTag}>{value.status}</span>
      </div>

      <div className={style.progressTrack}>
        <div
          className={style.progressBarM2}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className={style.controlsRow}>
        <div className={style.btnGroup}>
          {PRESETS_MIN.map(mins => (
            <button
              key={mins}
              type="button"
              className={style.pillBtn}
              onClick={() => {
                const durationSec = mins * 60;
                completionNotifiedRef.current = false;
                onChange({
                  ...value,
                  durationSec,
                  remainingSec: durationSec,
                  status: 'idle',
                  lastStartedAt: null,
                });
              }}
            >
              {mins}m
            </button>
          ))}
        </div>
        <div className={style.btnGroup}>
          <button type="button" className={style.primaryBtn} onClick={handleToggle}>
            {value.status === 'running' ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            className={style.pillBtn}
            onClick={() => {
              completionNotifiedRef.current = false;
              onChange({
                ...value,
                remainingSec: value.durationSec,
                status: 'idle',
                lastStartedAt: null,
              });
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </MemoBox>
  );
};

export default Timer;
