import React, { useEffect, useState } from 'react';

import LargeButton from '../../components/atoms/LargeButton';
import Modal from '../../components/molecules/Modal';
import type { BlockEntity } from '../../domain/block';
import {
  getBlockDefinition,
  getBlockPreviewText,
} from '../../domain/blockRegistry';
import useMemo from '../../hooks/useMemo';

export interface SettingTrashProps {
  handleStep: Function;
}

const SettingTrash: React.FC<SettingTrashProps> = ({ handleStep }) => {
  const {
    getTrashBlocks,
    handleRestoreBlock,
    hardDeleteTrashBlock,
    emptyTrash,
  } = useMemo();
  const [trashItems, setTrashItems] = useState<BlockEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadTrash = async () => {
    setIsLoading(true);
    const items = await getTrashBlocks();
    setTrashItems(items);
    setIsLoading(false);
  };

  useEffect(() => {
    loadTrash();
  }, []);

  const handleRestore = async (block: BlockEntity) => {
    await handleRestoreBlock(block.id, { clearExpired: true });
    await loadTrash();
  };

  const handleHardDelete = async (id: string) => {
    await hardDeleteTrashBlock(id);
    await loadTrash();
  };

  const handleEmpty = async () => {
    await emptyTrash();
    await loadTrash();
  };

  return (
    <Modal
      header="Trash (30d)"
      footer={
        <div className="grid grid-cols-2 gap-2 w-full">
          <LargeButton
            onClick={() => handleStep(0)}
            className="bg-gray-400!"
          >
            Back
          </LargeButton>
          <LargeButton
            onClick={handleEmpty}
            disabled={trashItems.length === 0}
            className="bg-memo-e!"
          >
            Empty Trash
          </LargeButton>
        </div>
      }
    >
      <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
        {isLoading ? (
          <p className="text-xs text-gray-400 text-center py-6">
            Loading trash...
          </p>
        ) : trashItems.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">
            Trash is empty. Deleted blocks stay recoverable for 30 days.
          </p>
        ) : (
          trashItems.map(block => {
            const def = getBlockDefinition(block.type);
            const deletedLabel = block.deletedAt
              ? new Date(block.deletedAt).toLocaleDateString()
              : '';
            return (
              <div
                key={block.id}
                className={`p-2.5 bg-gray-50 border-l-4 ${def.borderClass} flex items-center justify-between gap-2`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-gray-400">
                    <span>{def.label}</span>
                    {deletedLabel && <span>• {deletedLabel}</span>}
                  </div>
                  <p className="text-xs text-gray-700 truncate">
                    {getBlockPreviewText(block)}
                  </p>
                </div>

                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRestore(block)}
                    className="px-2 py-1 text-[10px] font-black uppercase bg-memo-m text-white hover:opacity-90"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHardDelete(block.id)}
                    className="px-2 py-1 text-[10px] font-black uppercase bg-gray-200 text-gray-700 hover:bg-memo-e hover:text-white"
                  >
                    Purge
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
};

export default SettingTrash;
