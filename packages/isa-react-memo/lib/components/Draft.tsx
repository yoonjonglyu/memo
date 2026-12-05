import React from 'react';

import type { BlockColor, BlockSize, ThemePreset } from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface DraftProps {
  value: string;
  onChange: React.ChangeEventHandler<HTMLTextAreaElement>;
  placeholder?: string;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  textAreaProps?: React.TextareaHTMLAttributes<HTMLTextAreaElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const Draft: React.FC<DraftProps> = ({
  value,
  onChange,
  placeholder,
  containerProps,
  textAreaProps,
  blockColor = 'e',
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
      compactPreview={value.trim() || 'Empty Draft'}
      onExpand={onExpand}
    >
      <textarea
        placeholder={placeholder || 'type Draft...'}
        {...textAreaProps}
        className={[
          style.textarea,
          style.draftArea,
          textAreaProps?.className,
        ]
          .filter(Boolean)
          .join(' ')}
        value={value}
        onChange={onChange}
      />
      <div className={style.charCount}>{value.length} char</div>
    </MemoBox>
  );
};

export default Draft;
