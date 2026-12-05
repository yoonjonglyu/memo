import React, { useEffect } from 'react';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

const UndoToast: React.FC<UndoToastProps> = ({
  message,
  onUndo,
  onDismiss,
  durationMs = 5000,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [onDismiss, durationMs, message]);

  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-4 py-2.5 bg-gray-900 text-white border-l-4 border-memo-m2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)] rounded-tetris"
    >
      <span className="text-xs font-bold tracking-wide">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="px-2.5 py-1 text-[11px] font-black uppercase bg-memo-m2 text-white hover:opacity-90"
      >
        Undo
      </button>
      <button
        type="button"
        aria-label="dismiss-toast"
        onClick={onDismiss}
        className="text-xs text-gray-400 hover:text-white"
      >
        ✕
      </button>
    </div>
  );
};

export default UndoToast;
