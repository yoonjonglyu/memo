import React from 'react';

export interface BoardLayoutProps {
  children: React.ReactNode;
}

const BoardLayout: React.FC<BoardLayoutProps> = ({ children }) => {
  return (
    <div
      role="region"
      aria-label="memo-board"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 grid-flow-dense gap-6 items-start w-full pb-20"
    >
      {children}
    </div>
  );
};

export default BoardLayout;
