import { atom, selector } from 'recoil';

import type { BlockEntity } from '../../domain/block';
import { toActiveBlocks } from '../../domain/migration';
import MemoConfigState from '../config/memoConfigState';

export type MemoListStateProps = BlockEntity;

export interface MemoStateProps {
  list: Array<BlockEntity>;
  date: number | null;
}

const MemoState = atom<MemoStateProps>({
  key: 'memo',
  default: { list: [], date: null },
});

export const MemoListState = selector<Array<BlockEntity>>({
  key: 'memolist',
  get: ({ get }) => {
    const { sort } = get(MemoConfigState);
    const memo = get(MemoState);
    const active = toActiveBlocks(memo.list);

    return sort === 'oldest' ? active : active.slice().reverse();
  },

  set: ({ get, set }, newValue) => {
    if (!Array.isArray(newValue)) return;
    const { sort } = get(MemoConfigState);
    const state = [...newValue];
    const sortedToSave = sort === 'oldest' ? state : state.reverse();

    set(MemoState, prev => ({
      ...prev,
      list: sortedToSave,
      date: performance.now(),
    }));
  },
});

export default MemoState;
