import React, { useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGear,
  faPenToSquare,
  faClockRotateLeft,
} from '@fortawesome/free-solid-svg-icons';
import { useRecoilValue } from 'recoil';

import { calculateDailyCombo } from '../../domain/combo';
import { FlowLogState } from '../../store/log/flowLogState';
import SyncState, { type SyncStatus } from '../../store/sync/syncState';

export interface MemoHeaderProps {
  handleEdit: VoidFunction;
  handleSetting: VoidFunction;
  handleLog: VoidFunction;
}

const SYNC_BADGE_MAP: Record<
  SyncStatus,
  { dotClass: string; label: string }
> = {
  idle: { dotClass: 'bg-gray-300', label: 'LOCAL' },
  offline: { dotClass: 'bg-gray-400', label: 'OFFLINE' },
  dirty: { dotClass: 'bg-memo-m2 animate-pulse', label: 'LOCAL EDITED' },
  syncing: { dotClass: 'bg-memo-o animate-pulse', label: 'SYNCING' },
  synced: { dotClass: 'bg-memo-m', label: 'SYNCED' },
  error: { dotClass: 'bg-memo-e', label: 'SYNC ERR' },
};

const MemoHeader: React.FC<MemoHeaderProps> = ({
  handleEdit,
  handleSetting,
  handleLog,
}) => {
  const syncState = useRecoilValue(SyncState);
  const flowLogs = useRecoilValue(FlowLogState);
  const badge = SYNC_BADGE_MAP[syncState.status];

  const comboStats = useMemo(
    () => calculateDailyCombo(flowLogs),
    [flowLogs]
  );

  return (
    <div className="flex justify-between items-center w-full px-6 py-4">
      {/* 테트리스 블록 느낌의 타이틀 + 로컬 퍼스트/콤보 인디케이터 */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="text-2xl font-black tracking-tighter text-gray-800">
          MEMO<span className="text-memo-m">.</span>
        </h1>
        <span
          title={`Storage: ${syncState.storageEngine}`}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black tracking-wider text-gray-500 bg-gray-100 border border-gray-200 rounded-tetris"
        >
          <span className={`w-2 h-2 rounded-none ${badge.dotClass}`} />
          {badge.label}
        </span>

        {comboStats.bestComboToday > 0 && (
          <button
            type="button"
            onClick={handleLog}
            title={`Today's Score: ${comboStats.scoreToday} (${comboStats.rank})`}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black tracking-wider bg-orange-50 text-memo-m2 border border-memo-m2 rounded-tetris hover:opacity-85"
          >
            ⚡ x{comboStats.activeCombo || comboStats.bestComboToday}{' '}
            {comboStats.activeCombo > 0 ? 'COMBO' : 'BEST'}
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleLog}
          className="w-10 h-10 flex items-center justify-center bg-white border-2 border-memo-m2 text-memo-m2 hover:bg-memo-m2 hover:text-white transition-colors rounded-tetris shadow-sm"
          aria-label="log"
        >
          <FontAwesomeIcon icon={faClockRotateLeft} />
        </button>
        <button
          onClick={handleEdit}
          className="w-10 h-10 flex items-center justify-center bg-white border-2 border-memo-m text-memo-m hover:bg-memo-m hover:text-white transition-colors rounded-tetris shadow-sm"
          aria-label="edit"
        >
          <FontAwesomeIcon icon={faPenToSquare} />
        </button>
        <button
          onClick={handleSetting}
          className="w-10 h-10 flex items-center justify-center bg-white border-2 border-memo-o text-memo-o hover:bg-memo-o hover:text-white transition-colors rounded-tetris shadow-sm"
          aria-label="setting"
        >
          <FontAwesomeIcon icon={faGear} />
        </button>
      </div>
    </div>
  );
};

export default MemoHeader;
