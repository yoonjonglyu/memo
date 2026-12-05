import { atom } from 'recoil';

export interface UndoToastItem {
  id: string;
  blockId: string;
  message: string;
  clearExpired?: boolean;
}

const UndoToastState = atom<UndoToastItem | null>({
  key: 'undoToastState',
  default: null,
});

export default UndoToastState;
