import { isNull, isString } from 'isa-util';
import { useSetRecoilState } from 'recoil';

import { parseBackupPayload } from '../domain/migration';
import { getBlockRepository } from '../repositories';
import MemoConfigState from '../store/config/memoConfigState';
import SyncState from '../store/sync/syncState';

import useLog from './useLog';
import useMemo from './useMemo';

interface ImportCallbacks {
  onSuccess?: (count: number) => void;
  onError?: (message: string) => void;
}

function useImport() {
  const { initMemo } = useMemo();
  const { addActivityLog } = useLog();
  const setMemoConfig = useSetRecoilState(MemoConfigState);
  const setSyncState = useSetRecoilState(SyncState);

  const importJSON = (callbacks?: ImportCallbacks) => {
    const reader = new FileReader();
    const input = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', '.json');

    input.onchange = e => {
      const target = e.target as HTMLInputElement;
      if (isNull(target.files) || target.files.length === 0) return;
      reader.readAsText(target.files[0]);

      reader.onloadend = async () => {
        if (!isString(reader.result)) return;

        try {
          const raw = JSON.parse(reader.result);
          const parsed = parseBackupPayload(raw);
          const repo = await getBlockRepository();
          await repo.replaceAllBlocks(parsed.blocks);

          if (parsed.config) {
            await repo.setConfig(parsed.config);
            setMemoConfig(parsed.config);
          }

          await initMemo();
          setSyncState(prev => ({
            ...prev,
            status:
              typeof navigator !== 'undefined' && navigator.onLine === false
                ? 'offline'
                : 'dirty',
          }));

          const activeCount = parsed.blocks.filter(
            b => b.deletedAt === null
          ).length;
          addActivityLog(
            `Imported ${activeCount} blocks (v${parsed.schemaVersion})`,
            'sync',
            'system',
            'm'
          );
          callbacks?.onSuccess?.(activeCount);
        } catch (err) {
          console.error('Invalid JSON file', err);
          callbacks?.onError?.('Invalid backup JSON file.');
        }
      };
    };

    input.click();
  };

  return { importJSON };
}

export default useImport;
