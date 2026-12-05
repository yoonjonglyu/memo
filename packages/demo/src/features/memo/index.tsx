import React, { useEffect } from 'react';
import { useRecoilState, useRecoilValue } from 'recoil';

import Logo from '../../../assets/icon.png';
import BoardLayout from '../../components/layouts/BoardLayout';
import UndoToast from '../../components/molecules/UndoToast';
import {
  getBlockDefinition,
  matchesBlockFilter,
} from '../../domain/blockRegistry';
import useMemo from '../../hooks/useMemo';
import MemoFilterState from '../../store/memo/memoFilterState';
import UndoToastState from '../../store/toast/undoToastState';

import MemoItem from './MemoItem';
import MemoModal from './MemoModal';

export interface MemoFeatureProps {
  isEdit: boolean;
  isLog: boolean;
}

const MemoFeature: React.FC<MemoFeatureProps> = ({ isEdit, isLog }) => {
  const {
    memoList,
    initMemo,
    sweepExpiredBlocks,
    handleMoveBlock,
    handleRestoreBlock,
  } = useMemo();
  const filter = useRecoilValue(MemoFilterState);
  const [undoToast, setUndoToast] = useRecoilState(UndoToastState);

  useEffect(() => {
    initMemo();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      sweepExpiredBlocks();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [sweepExpiredBlocks]);

  const filteredList = memoList.filter(item =>
    matchesBlockFilter(item, filter)
  );
  const pinnedBlocks = filteredList.filter(item => Boolean(item.pinned));
  const boardBlocks = filteredList.filter(item => !item.pinned);

  const pinnedIds = pinnedBlocks.map(b => b.id);
  const boardIds = boardBlocks.map(b => b.id);

  const hasActiveFilter =
    filter.types.length > 0 ||
    filter.searchQuery.trim().length > 0 ||
    filter.tag !== null;

  return (
    <>
      {pinnedBlocks.length > 0 && (
        <section className="mb-8 p-4 bg-white/70 border-2 border-dashed border-memo-m rounded-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-black uppercase tracking-widest text-memo-m">
              HOLD SLOT ({pinnedBlocks.length})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 grid-flow-dense gap-6 items-start">
            {pinnedBlocks.map((item, idx) => (
              <div
                key={item.id ?? item.idx}
                className={`w-full ${
                  item.size === 'wide' ? 'sm:col-span-2' : ''
                }`}
              >
                <MemoItem
                  blockId={item.id}
                  index={idx}
                  type={item.type}
                  props={item.props}
                  isEdit={isEdit}
                  blockColor={getBlockDefinition(item.type).color}
                  pinned={true}
                  expiresAt={item.expiresAt ?? null}
                  size={item.size ?? 'normal'}
                  canMovePrev={idx > 0}
                  canMoveNext={idx < pinnedBlocks.length - 1}
                  onMove={dir => handleMoveBlock(item.id, dir, pinnedIds)}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {boardBlocks.length > 0 ? (
        <BoardLayout>
          {boardBlocks.map((item, idx) => (
            <div
              key={item.id ?? item.idx}
              className={`w-full ${
                item.size === 'wide' ? 'sm:col-span-2' : ''
              }`}
            >
              <MemoItem
                blockId={item.id}
                index={idx}
                type={item.type}
                props={item.props}
                isEdit={isEdit}
                blockColor={getBlockDefinition(item.type).color}
                pinned={false}
                expiresAt={item.expiresAt ?? null}
                size={item.size ?? 'normal'}
                canMovePrev={idx > 0}
                canMoveNext={idx < boardBlocks.length - 1}
                onMove={dir => handleMoveBlock(item.id, dir, boardIds)}
              />
            </div>
          ))}
        </BoardLayout>
      ) : pinnedBlocks.length === 0 ? (
        <EmptyMemo isFiltered={hasActiveFilter} />
      ) : null}

      {!isLog && <MemoModal />}

      {undoToast && (
        <UndoToast
          message={undoToast.message}
          onUndo={() => {
            handleRestoreBlock(undoToast.blockId, {
              clearExpired: undoToast.clearExpired,
            });
            setUndoToast(null);
          }}
          onDismiss={() => setUndoToast(null)}
        />
      )}
    </>
  );
};

export default MemoFeature;

const EmptyMemo: React.FC<{ isFiltered?: boolean }> = ({ isFiltered }) => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-6">
    <div className="mb-6 opacity-20">
      <img
        src={Logo}
        alt="MemoFlow Logo"
        className="w-24 h-24 grayscale"
      />
    </div>
    <h3 className="text-xl font-bold text-gray-800 mb-2">
      {isFiltered ? 'No matching blocks' : 'Let your thoughts flow'}
    </h3>
    <p className="text-gray-500 leading-relaxed mb-8">
      {isFiltered ? (
        'Try clearing your search query or type filter.'
      ) : (
        <>
          Your board is empty.
          <br />
          Tap the button below to create your first record.
        </>
      )}
    </p>
    {!isFiltered && (
      <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
        <div className="p-4 border-2 border-dashed border-gray-200 rounded-2xl text-sm text-gray-400">
          📝 Quick Memo
        </div>
        <div className="p-4 border-2 border-dashed border-gray-200 rounded-2xl text-sm text-gray-400">
          ✅ To-Do List
        </div>
      </div>
    )}
  </div>
);
