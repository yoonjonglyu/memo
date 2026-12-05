import React from 'react';

import type {
  BlockColor,
  BlockSize,
  ThemePreset,
  TodoItem,
} from '../domain/types';
import style from '../style.module.css';
import MemoBox from './MemoBox';

export interface TodoProps {
  todoItem: Array<TodoItem>;
  addItemHandler: (todo: string) => void;
  checkItemHandler: (idx: number) => void;
  deleteItemHandler: (idx: number) => void;
  clearBlockHandler?: () => void;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  listProps?: React.HTMLAttributes<HTMLUListElement>;
  blockColor?: BlockColor;
  theme?: ThemePreset;
  size?: BlockSize;
  onExpand?: () => void;
}

const Todo: React.FC<TodoProps> = ({
  todoItem,
  addItemHandler,
  checkItemHandler,
  deleteItemHandler,
  clearBlockHandler,
  containerProps,
  inputProps,
  listProps,
  blockColor = 'o',
  theme = 'light',
  size = 'normal',
  onExpand,
}) => {
  const doneCount = todoItem?.filter(item => item.isAvail).length ?? 0;
  const totalCount = todoItem?.length ?? 0;
  const isAllDone = totalCount > 0 && doneCount === totalCount;

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = e => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements[0] as HTMLInputElement | undefined;
    if (input && input.value.trim().length > 0) {
      addItemHandler(input.value);
      input.value = '';
    }
  };

  return (
    <MemoBox
      {...containerProps}
      blockColor={blockColor}
      theme={theme}
      size={size}
      compactPreview={`${doneCount}/${totalCount} done${
        todoItem?.[0]?.todo ? ` • ${todoItem[0].todo}` : ''
      }`}
      onExpand={onExpand}
    >
      <form className={style.todoForm} onSubmit={handleSubmit}>
        <input
          placeholder="Add todo..."
          {...inputProps}
          className={[style.todoinput, inputProps?.className]
            .filter(Boolean)
            .join(' ')}
        />
        <button className={style.todoInputButton} type="submit">
          +
        </button>
      </form>

      <ul
        {...listProps}
        className={[style.todolist, listProps?.className]
          .filter(Boolean)
          .join(' ')}
      >
        {todoItem?.map((item, idx) => (
          <li key={idx}>
            <input
              type="checkbox"
              checked={item.isAvail}
              onChange={() => checkItemHandler(idx)}
            />
            <span
              className={[
                style.todoText,
                item.isAvail ? style.todoDone : undefined,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {item.todo}
            </span>
            <button
              type="button"
              className={style.todoDelectbutton}
              onClick={() => deleteItemHandler(idx)}
            >
              X
            </button>
          </li>
        ))}
      </ul>

      {isAllDone && clearBlockHandler && (
        <button
          type="button"
          className={style.clearBtn}
          onClick={clearBlockHandler}
        >
          Clear Block
        </button>
      )}
    </MemoBox>
  );
};

export default Todo;
