import { atom } from 'recoil';

import type { BlockType } from '../../domain/block';

export interface MemoFilterStateProps {
  types: BlockType[];
  searchQuery: string;
  tag: string | null;
}

const MemoFilterState = atom<MemoFilterStateProps>({
  key: 'memoFilterState',
  default: {
    types: [],
    searchQuery: '',
    tag: null,
  },
});

export default MemoFilterState;
