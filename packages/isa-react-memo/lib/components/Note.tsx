import React from 'react';

import type {
  BlockColor,
  BlockSize,
  NoteItem,
  ThemePreset,
} from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface NoteProps {
  value: Array<NoteItem>;
  onChangeItem: (idx: number, nextValue: string) => void;
  addItemHandler?: (idx: number) => void;
  deleteItemHandler?: (idx: number) => void;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const Note: React.FC<NoteProps> = ({
  value,
  onChangeItem,
  addItemHandler,
  deleteItemHandler,
  containerProps,
  blockColor = 'm2',
  theme = 'light',
  size = 'normal',
  onExpand,
}) => {
  const [title, ...article] = value;

  return (
    <MemoBox
      {...containerProps}
      blockColor={blockColor}
      theme={theme}
      size={size}
      compactPreview={title?.value?.trim() || 'Empty Note'}
      onExpand={onExpand}
    >
      <input
        type="text"
        value={title?.value ?? ''}
        placeholder="Note title..."
        onChange={e => onChangeItem(0, e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && addItemHandler) {
            e.preventDefault();
            addItemHandler(1);
          }
        }}
        className={style.noteTitle}
      />

      <ol className={style.noteList}>
        {article.map((item, idx) => (
          <li key={`${item.idx}-${idx}`} className={style.noteRow}>
            <input
              type="text"
              value={item.value}
              placeholder="Write a line..."
              onChange={e => onChangeItem(idx + 1, e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && addItemHandler) {
                  e.preventDefault();
                  addItemHandler(idx + 2);
                }
              }}
              className={style.noteInput}
            />
            {addItemHandler && (
              <button
                type="button"
                className={style.pillBtn}
                onClick={() => addItemHandler(idx + 2)}
              >
                +
              </button>
            )}
            {deleteItemHandler && (
              <button
                type="button"
                className={style.todoDelectbutton}
                onClick={() => deleteItemHandler(idx + 1)}
              >
                X
              </button>
            )}
          </li>
        ))}
      </ol>
    </MemoBox>
  );
};

export default Note;
