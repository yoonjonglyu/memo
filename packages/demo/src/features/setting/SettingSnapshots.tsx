import React, { useEffect, useState } from 'react';
import { useRecoilState } from 'recoil';

import LargeButton from '../../components/atoms/LargeButton';
import Modal from '../../components/molecules/Modal';
import useMemo from '../../hooks/useMemo';
import type {
  LocalSnapshot,
  SnapshotReason,
} from '../../services/snapshotService';
import { FlowLogState } from '../../store/log/flowLogState';

export interface SettingSnapshotsProps {
  handleStep: Function;
}

const REASON_LABELS: Record<SnapshotReason, string> = {
  'auto-sync': 'Before Sync',
  'auto-download': 'Before Download',
  'auto-import': 'Before Import',
  'auto-rollback': 'Pre-Rollback',
  manual: 'Manual',
};

const SettingSnapshots: React.FC<SettingSnapshotsProps> = ({ handleStep }) => {
  const {
    getSnapshots,
    createManualSnapshot,
    restoreSnapshot,
    removeSnapshot,
  } = useMemo();
  const [flowLogs, setFlowLogs] = useRecoilState(FlowLogState);
  const [snapshots, setSnapshots] = useState<LocalSnapshot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSnapshots = async () => {
    setIsLoading(true);
    const items = await getSnapshots();
    setSnapshots(items);
    setIsLoading(false);
  };

  useEffect(() => {
    loadSnapshots();
  }, []);

  const handleSaveManual = async () => {
    await createManualSnapshot(flowLogs);
    setStatusMsg('Snapshot saved locally.');
    await loadSnapshots();
  };

  const handleRollback = async (id: string) => {
    const ok = await restoreSnapshot(id, flowLogs, restoredLogs => {
      setFlowLogs(restoredLogs);
    });
    if (ok) {
      setStatusMsg('Rolled back to selected snapshot.');
      await loadSnapshots();
    }
  };

  const handleDelete = async (id: string) => {
    await removeSnapshot(id);
    await loadSnapshots();
  };

  return (
    <Modal
      header="Snapshots"
      footer={
        <div className="grid grid-cols-2 gap-2 w-full">
          <LargeButton
            onClick={() => handleStep(0)}
            className="bg-gray-400!"
          >
            Back
          </LargeButton>
          <LargeButton onClick={handleSaveManual} className="bg-memo-m!">
            + Save Now
          </LargeButton>
        </div>
      }
    >
      <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
        {statusMsg && (
          <div className="p-2 text-[11px] font-medium bg-teal-50 border-l-4 border-memo-m text-teal-800">
            {statusMsg}
          </div>
        )}

        {isLoading ? (
          <p className="text-xs text-gray-400 text-center py-6">
            Loading snapshots...
          </p>
        ) : snapshots.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">
            No snapshots yet. MemoFlow automatically saves up to 5 rollback
            snapshots before Sync, Download, or Import.
          </p>
        ) : (
          snapshots.map(snap => (
            <div
              key={snap.id}
              className="p-2.5 bg-gray-50 border-l-4 border-memo-o flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-gray-500">
                  <span>{REASON_LABELS[snap.reason] ?? snap.reason}</span>
                  <span>• {snap.blockCount} blocks</span>
                </div>
                <p className="text-[11px] text-gray-400 truncate">
                  {new Date(snap.createdAt).toLocaleString()}
                </p>
              </div>

              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRollback(snap.id)}
                  className="px-2 py-1 text-[10px] font-black uppercase bg-memo-o text-white hover:opacity-90"
                >
                  Rollback
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(snap.id)}
                  className="px-2 py-1 text-[10px] font-black uppercase bg-gray-200 text-gray-700 hover:bg-memo-e hover:text-white"
                >
                  Del
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
};

export default SettingSnapshots;
