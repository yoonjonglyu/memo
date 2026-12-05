import React from 'react';

import Counter, { CounterProps } from './components/Counter';
import Draft, { DraftProps } from './components/Draft';
import Memo, { MemoProps } from './components/Memo';
import Note, { NoteProps } from './components/Note';
import Timer, { TimerProps } from './components/Timer';
import Todo, { TodoProps } from './components/Todo';

export interface ReactMemoProps extends MemoProps {
  type: 'memo';
}
export interface ReactTodoProps extends TodoProps {
  type: 'todo';
}
export interface ReactNoteProps extends NoteProps {
  type: 'note';
}
export interface ReactDraftProps extends DraftProps {
  type: 'draft';
}
export interface ReactTimerProps extends TimerProps {
  type: 'timer';
}
export interface ReactCounterProps extends CounterProps {
  type: 'counter';
}

export type IsaReactMemoProps =
  | ReactMemoProps
  | ReactTodoProps
  | ReactNoteProps
  | ReactDraftProps
  | ReactTimerProps
  | ReactCounterProps;

const IsaReactMemo: React.FC<IsaReactMemoProps> = props => {
  switch (props.type) {
    case 'memo': {
      const { type: _type, ...rest } = props;
      return <Memo {...rest} />;
    }
    case 'todo': {
      const { type: _type, ...rest } = props;
      return <Todo {...rest} />;
    }
    case 'note': {
      const { type: _type, ...rest } = props;
      return <Note {...rest} />;
    }
    case 'draft': {
      const { type: _type, ...rest } = props;
      return <Draft {...rest} />;
    }
    case 'timer': {
      const { type: _type, ...rest } = props;
      return <Timer {...rest} />;
    }
    case 'counter': {
      const { type: _type, ...rest } = props;
      return <Counter {...rest} />;
    }
  }
};

export default IsaReactMemo;
