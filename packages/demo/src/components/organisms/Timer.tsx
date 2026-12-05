import React, { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBell,
  faBellSlash,
  faPause,
  faPlay,
  faRotateLeft,
} from '@fortawesome/free-solid-svg-icons';

import type { BlockColor, TimerProps } from '../../domain/block';
import {
  notifyTimerComplete,
  playTimerDoneChime,
  requestTimerNotificationPermission,
  unlockTimerAudio,
} from '../../services/notificationService';
import MemoBox from '../atoms/MemoBox';

export interface TimerCardProps {
  value: TimerProps;
  onChange: (next: TimerProps) => void;
  onComplete?: () => void;
  blockColor?: BlockColor;
}

const PRESETS_MIN = [5, 10, 25];

function formatSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeDisplayRemaining(value: TimerProps, now: number): number {
  if (value.status !== 'running' || !value.lastStartedAt) {
    return value.remainingSec;
  }
  const elapsedSec = Math.floor((now - value.lastStartedAt) / 1000);
  return Math.max(0, value.remainingSec - elapsedSec);
}

const Timer: React.FC<TimerCardProps> = ({
  value,
  onChange,
  onComplete,
  blockColor = 'm2',
}) => {
  const [now, setNow] = useState(() => Date.now());
  const completionNotifiedRef = useRef(false);
  const soundEnabled = value.soundEnabled !== false;

  useEffect(() => {
    if (value.status === 'running') {
      completionNotifiedRef.current = false;
    }
  }, [value.status, value.lastStartedAt]);

  useEffect(() => {
    if (value.status !== 'running') return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [value.status, value.lastStartedAt]);

  const displayRemaining = computeDisplayRemaining(value, now);

  useEffect(() => {
    if (value.status === 'running' && displayRemaining <= 0) {
      if (!completionNotifiedRef.current) {
        completionNotifiedRef.current = true;
        if (soundEnabled) {
          playTimerDoneChime();
        }
        notifyTimerComplete(value.label);
        onComplete?.();
      }
      onChange({
        ...value,
        remainingSec: 0,
        status: 'done',
        lastStartedAt: null,
      });
    }
  }, [displayRemaining, value, soundEnabled, onChange, onComplete]);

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

    unlockTimerAudio();
    requestTimerNotificationPermission();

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

  const handleReset = () => {
    completionNotifiedRef.current = false;
    onChange({
      ...value,
      remainingSec: value.durationSec,
      status: 'idle',
      lastStartedAt: null,
    });
  };

  const handlePreset = (mins: number) => {
    const durationSec = mins * 60;
    completionNotifiedRef.current = false;
    onChange({
      ...value,
      durationSec,
      remainingSec: durationSec,
      status: 'idle',
      lastStartedAt: null,
    });
  };

  return (
    <MemoBox blockColor={blockColor}>
      <div className="flex flex-col gap-3 p-1">
        <input
          type="text"
          value={value.label}
          onChange={e => onChange({ ...value, label: e.target.value })}
          placeholder="Focus label..."
          className="text-xs font-black uppercase tracking-wider text-gray-600 bg-transparent border-b border-gray-100 pb-1 focus:border-memo-m2"
        />

        <div className="flex items-baseline justify-between">
          <span
            className={`text-3xl font-black tracking-tight tabular-nums ${
              value.status === 'done' ? 'text-memo-e' : 'text-gray-800'
            }`}
          >
            {formatSeconds(displayRemaining)}
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            {value.status}
          </span>
        </div>

        <div className="w-full h-1.5 bg-gray-100 overflow-hidden">
          <div
            className="h-full bg-memo-m2 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {PRESETS_MIN.map(mins => (
              <button
                key={mins}
                type="button"
                onClick={() => handlePreset(mins)}
                className={`px-2 py-1 text-[10px] font-bold border ${
                  value.durationSec === mins * 60
                    ? 'border-memo-m2 text-memo-m2 bg-orange-50'
                    : 'border-gray-200 text-gray-500 hover:border-gray-400'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="toggle-timer-alert"
              onClick={() =>
                onChange({ ...value, soundEnabled: !soundEnabled })
              }
              title={soundEnabled ? 'Sound alert ON' : 'Sound alert muted'}
              className={`w-8 h-8 flex items-center justify-center text-xs border ${
                soundEnabled
                  ? 'border-memo-m2 text-memo-m2 bg-white'
                  : 'border-gray-200 text-gray-400 bg-gray-100'
              }`}
            >
              <FontAwesomeIcon icon={soundEnabled ? faBell : faBellSlash} />
            </button>
            <button
              type="button"
              aria-label="toggle-timer"
              onClick={handleToggle}
              className="w-8 h-8 flex items-center justify-center bg-memo-m2 text-white text-xs shadow-sm hover:opacity-90"
            >
              <FontAwesomeIcon
                icon={value.status === 'running' ? faPause : faPlay}
              />
            </button>
            <button
              type="button"
              aria-label="reset-timer"
              onClick={handleReset}
              className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-600 text-xs hover:bg-gray-200"
            >
              <FontAwesomeIcon icon={faRotateLeft} />
            </button>
          </div>
        </div>
      </div>
    </MemoBox>
  );
};

export default Timer;
