import React, { useState } from 'react';

import LargeButton from '../../components/atoms/LargeButton';
import Modal from '../../components/molecules/Modal';
import useConfig from '../../hooks/useConfig';
import useGoogleDrive, {
  type SyncPreviewState,
} from '../../hooks/useGoogleDrive';
import { ModalPortal } from '../../providers/ModalProvider';
import type { ThemePreset } from '../../store/config/memoConfigState';

export interface SettingModalProps {
  handleStep: Function;
  closeModal: VoidFunction;
}

type ConfirmActionType = 'smart' | 'upload' | 'download' | null;

const ENGINE_LABELS: Record<string, string> = {
  indexeddb: 'IndexedDB',
  localstorage: 'LocalStorage',
  memory: 'Memory',
};

const SettingModal: React.FC<SettingModalProps> = ({
  handleStep,
  closeModal,
}) => {
  const { memoConfig, handleTheme } = useConfig();
  const {
    connect,
    previewSync,
    executeSmartSync,
    upload,
    download,
    connected,
    syncState,
    feedback,
    clearFeedback,
  } = useGoogleDrive();

  const [confirmType, setConfirmType] = useState<ConfirmActionType>(null);
  const [syncPreview, setSyncPreview] = useState<SyncPreviewState | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const handleOpenSmartSync = async () => {
    clearFeedback();
    setIsBusy(true);
    const preview = await previewSync();
    setIsBusy(false);
    if (preview) {
      setSyncPreview(preview);
      setConfirmType('smart');
    }
  };

  const handleConfirmAction = async () => {
    setIsBusy(true);
    if (confirmType === 'smart') {
      await executeSmartSync(syncPreview);
    } else if (confirmType === 'upload') {
      await upload();
    } else if (confirmType === 'download') {
      await download();
    }
    setIsBusy(false);
    setSyncPreview(null);
    setConfirmType(null);
  };

  const handleCancelConfirm = () => {
    setSyncPreview(null);
    setConfirmType(null);
  };

  const lastSyncedLabel = syncState.lastSyncedAt
    ? new Date(syncState.lastSyncedAt).toLocaleString()
    : 'Not synced';

  const summary = syncPreview?.mergeResult.summary;

  return (
    <ModalPortal>
      {confirmType ? (
        <Modal
          header={
            confirmType === 'smart'
              ? 'Smart Sync Preview'
              : confirmType === 'upload'
              ? 'Force Upload'
              : 'Force Download'
          }
          footer={
            <div className="grid grid-cols-2 gap-2 w-full">
              <LargeButton
                onClick={handleCancelConfirm}
                disabled={isBusy}
                className="bg-gray-400!"
              >
                Back
              </LargeButton>
              <LargeButton
                disabled={isBusy}
                className={
                  confirmType === 'download' ? 'bg-memo-e!' : 'bg-memo-m!'
                }
                onClick={handleConfirmAction}
              >
                {isBusy ? 'Syncing...' : 'Proceed'}
              </LargeButton>
            </div>
          }
        >
          {confirmType === 'smart' && syncPreview && summary ? (
            <div className="py-4 px-2 space-y-4">
              <div className="text-center">
                <div className="text-3xl mb-2">🔄</div>
                <p className="text-xs text-gray-500">
                  {syncPreview.remoteExists
                    ? 'Block-level Last-Write-Wins merge preview:'
                    : 'No remote backup yet. Local blocks will be uploaded.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-gray-50 border-l-4 border-memo-m">
                  <div className="font-bold text-gray-500">LOCAL NEW</div>
                  <div className="text-base font-black text-gray-800">
                    +{summary.addedFromLocal}
                  </div>
                </div>
                <div className="p-2.5 bg-gray-50 border-l-4 border-memo-o">
                  <div className="font-bold text-gray-500">DRIVE NEW</div>
                  <div className="text-base font-black text-gray-800">
                    +{summary.addedFromRemote}
                  </div>
                </div>
                <div className="p-2.5 bg-gray-50 border-l-4 border-memo-m2">
                  <div className="font-bold text-gray-500">UPDATED</div>
                  <div className="text-base font-black text-gray-800">
                    ~{summary.localWinsUpdated + summary.remoteWinsUpdated}
                  </div>
                </div>
                <div className="p-2.5 bg-gray-50 border-l-4 border-memo-e">
                  <div className="font-bold text-gray-500">DELETED</div>
                  <div className="text-base font-black text-gray-800">
                    -{summary.localWinsDeleted + summary.remoteWinsDeleted}
                  </div>
                </div>
              </div>

              {syncPreview.mergeResult.upgradedFromLegacy && (
                <div className="p-2.5 text-[11px] bg-amber-50 border-l-4 border-memo-m2 text-amber-800">
                  Legacy v1 backup detected on Google Drive. Syncing will
                  safely upgrade it to v2 without data loss.
                </div>
              )}
              {((summary.logsAddedFromLocal ?? 0) > 0 ||
                (summary.logsAddedFromRemote ?? 0) > 0) && (
                <div className="p-2 text-[11px] bg-gray-50 border-l-4 border-memo-m text-gray-600">
                  Flow Logs: +{summary.logsAddedFromLocal ?? 0} local / +
                  {summary.logsAddedFromRemote ?? 0} drive
                </div>
              )}
            </div>
          ) : (
            <div className="py-8 text-center px-4">
              <div className="text-4xl mb-4">
                {confirmType === 'upload' ? '📤' : '📥'}
              </div>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                {confirmType === 'upload'
                  ? "Do you want to overwrite Google Drive with your current device's notes?\nExisting data stored on the drive will be replaced."
                  : 'Do you want to overwrite your current device notes with Google Drive?\nExisting notes on your device will be replaced.'}
              </p>
            </div>
          )}
        </Modal>
      ) : (
        <Modal
          header="Setting"
          footer={
            <LargeButton onClick={closeModal} className="bg-gray-400!">
              Cancel
            </LargeButton>
          }
        >
          {/* 설정 리스트 컨테이너 */}
          <div className="flex flex-col gap-3 py-2">
            {feedback && (
              <div
                className={`px-3 py-2 text-xs font-medium border-l-4 ${
                  feedback.type === 'error'
                    ? 'bg-red-50 border-memo-e text-red-700'
                    : feedback.type === 'info'
                    ? 'bg-blue-50 border-memo-o text-blue-700'
                    : 'bg-teal-50 border-memo-m text-teal-800'
                }`}
              >
                {feedback.message}
              </div>
            )}

            {/* 주요 액션 버튼 그룹 */}
            <div className="grid grid-cols-1 gap-2">
              {!connected ? (
                <LargeButton
                  className="bg-memo-m!"
                  onClick={connect}
                  disabled={isBusy}
                >
                  Sync with Google
                </LargeButton>
              ) : (
                <>
                  <LargeButton
                    className="bg-memo-m!"
                    onClick={handleOpenSmartSync}
                    disabled={isBusy}
                  >
                    {isBusy ? 'Checking Drive...' : 'Smart Sync (Merge)'}
                  </LargeButton>
                  <div className="grid grid-cols-2 gap-2">
                    <LargeButton
                      className="bg-gray-700! text-xs!"
                      onClick={() => setConfirmType('upload')}
                      disabled={isBusy}
                    >
                      Force Upload
                    </LargeButton>
                    <LargeButton
                      className="bg-memo-e! text-xs!"
                      onClick={() => setConfirmType('download')}
                      disabled={isBusy}
                    >
                      Force Download
                    </LargeButton>
                  </div>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <LargeButton
                  className="bg-memo-o!"
                  onClick={() => handleStep(1)}
                >
                  Import
                </LargeButton>
                <LargeButton
                  className="bg-memo-o!"
                  onClick={() => handleStep(2)}
                >
                  Export
                </LargeButton>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <LargeButton
                  className="bg-memo-m2!"
                  onClick={() => handleStep(4)}
                >
                  Trash
                </LargeButton>
                <LargeButton
                  className="bg-memo-o!"
                  onClick={() => handleStep(5)}
                >
                  Snapshots
                </LargeButton>
              </div>

              <LargeButton
                className="bg-gray-700!"
                onClick={() => handleStep(3)}
              >
                Get Started
              </LargeButton>

              {/* 테마 프리셋 선택 */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(['light', 'dark', 'tetris'] as ThemePreset[]).map(preset => {
                  const active = (memoConfig.theme ?? 'light') === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleTheme(preset)}
                      className={`py-2 text-[11px] font-black uppercase border-2 rounded-tetris transition-colors ${
                        active
                          ? 'border-memo-o bg-memo-o text-white'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 앱 정보 영역: 테트리스 블록 하단에 붙은 작은 정보 텍스트 느낌 */}
            <div className="mt-4 p-4 bg-gray-50 border-l-4 border-gray-300 rounded-sm">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2">
                App Info
              </h4>
              <div className="text-[13px] leading-relaxed text-gray-600 space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-gray-800">Version</span>
                  <span>v2.0.8</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-gray-800">Storage</span>
                  <span>
                    {ENGINE_LABELS[syncState.storageEngine] ??
                      syncState.storageEngine}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-gray-800">Last Sync</span>
                  <span className="text-[11px] text-right truncate">
                    {lastSyncedLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-gray-800">Support</span>
                  <span className="text-[11px]">yunjonglyu@gmail.com</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-gray-800">Privacy</span>
                  <a
                    href="https://yoonjonglyu.github.io/privacy/memo/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:underline"
                  >
                    MemoFlow Privacy Policy
                  </a>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </ModalPortal>
  );
};

export default SettingModal;
