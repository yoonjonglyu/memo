import { atom } from 'recoil';

export type ThemePreset = 'light' | 'dark' | 'tetris';

export interface MemoConfigStateProps {
  sort: 'latest' | 'oldest';
  theme?: ThemePreset;
}

const MemoConfigState = atom<MemoConfigStateProps>({
  key: 'memoconfig',
  default: {
    sort: 'oldest',
    theme: 'light',
  },
});

export default MemoConfigState;
