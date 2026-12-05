import React from 'react';

import type { BlockColor, BlockSize, ThemePreset } from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface MemoProps {
  value: string;
  onChange: React.ChangeEventHandler<HTMLTextAreaElement>;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  textAreaProps?: React.TextareaHTMLAttributes<HTMLTextAreaElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const Memo: React.FC<MemoProps> = ({
  value,
  onChange,
  containerProps,
  textAreaProps,
  blockColor = 'm',
  theme = 'light',
  size = 'normal',
  onExpand,
}) => {
  return (
    <MemoBox
      {...containerProps}
      blockColor={blockColor}
      theme={theme}
      size={size}
      compactPreview={value.trim() || 'Empty Memo'}
      onExpand={onExpand}
    >
      <textarea
        placeholder="type Memo..."
        {...textAreaProps}
        className={[style.textarea, textAreaProps?.className]
          .filter(Boolean)
          .join(' ')}
        value={value}
        onChange={onChange}
      />
    </MemoBox>
  );
};

export default Memo;
