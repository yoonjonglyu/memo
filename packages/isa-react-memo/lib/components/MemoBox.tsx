import React from 'react';

import type { BlockColor, BlockSize, ThemePreset } from '../domain/types';
import style from '../style.module.css';

export interface MemoBoxProps extends React.HTMLAttributes<HTMLDivElement> {
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  compactPreview?: string;
  onExpand?: () => void;
}

const COLOR_CLASS_MAP: Record<BlockColor, string> = {
  m: style.colorM,
  o: style.colorO,
  m2: style.colorM2,
  e: style.colorE,
};

const MemoBox: React.FC<MemoBoxProps> = ({
  blockColor = 'm',
  theme = 'light',
  size = 'normal',
  compactPreview,
  onExpand,
  className,
  children,
  ...props
}) => {
  const colorClass = COLOR_CLASS_MAP[blockColor] ?? style.colorM;

  if (size === 'compact') {
    return (
      <div
        {...props}
        data-theme={theme}
        role={onExpand ? 'button' : props.role}
        tabIndex={onExpand ? 0 : props.tabIndex}
        onClick={e => {
          props.onClick?.(e);
          onExpand?.();
        }}
        onKeyDown={e => {
          props.onKeyDown?.(e);
          if (onExpand && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onExpand();
          }
        }}
        className={[style.memobox, colorClass, style.compactBox, className]
          .filter(Boolean)
          .join(' ')}
      >
        <span className={style.compactText}>{compactPreview || 'Empty block'}</span>
        {onExpand && <span className={style.compactHint}>Expand</span>}
      </div>
    );
  }

  return (
    <div
      {...props}
      data-theme={theme}
      className={[style.memobox, colorClass, className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
};

export default MemoBox;
