import { useState } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, ColorPicker, field, showValue } from '../shared';
import {
  createInitialState,
  parseInput,
  parseLinearValue,
  reduce,
  type LinearState,
  type LinearOp,
  type LinearMode,
} from './model';
function Renderer({ state, dispatch }: PluginRenderProps<LinearState, LinearOp>) {
  const [selected, setSelected] = useState<number | null>(null);
  const [end, setEnd] = useState<'pushFront' | 'pushBack'>('pushBack');
  return (
    <>
      <div className="structure-meta">
        <select
          aria-label="线性结构模式"
          value={state.mode}
          onChange={(e) => dispatch({ type: 'mode', mode: e.target.value as LinearMode })}
        >
          <option value="stack">Stack 栈</option>
          <option value="queue">Queue 队列</option>
          <option value="deque">Deque 双端队列</option>
        </select>
        <span>size = {state.items.length}</span>
      </div>
      <div className="structure-scroll">
        <div className="linear-cells">
          {state.items.map((item, index) => (
            <div className="linear-column" key={index}>
              <span className="end-marker">
                {state.mode === 'stack'
                  ? index === state.items.length - 1
                    ? 'TOP'
                    : ''
                  : [index === 0 ? 'FRONT' : '', index === state.items.length - 1 ? 'BACK' : '']
                      .filter(Boolean)
                      .join(' / ')}
              </span>
              <button
                aria-label={`线性元素 ${index}`}
                className={`cell color-${item.color} ${state.recent === index ? 'recent' : ''} ${selected === index ? 'chosen' : ''}`}
                onClick={() => setSelected(index)}
              >
                {Array.isArray(item.value)
                  ? `${showValue(item.value[0])}:${showValue(item.value[1])}`
                  : showValue(item.value)}
              </button>
              <small>{index}</small>
            </div>
          ))}
          {!state.items.length && (
            <p className="hint">
              空{state.mode === 'stack' ? '栈' : '队列'} · 添加一个值或 idx:val 二元组
            </p>
          )}
        </div>
      </div>
      {selected !== null && state.items[selected] && (
        <div className="selection-bar">
          <span>元素 {selected}</span>
          <ColorPicker
            value={state.items[selected].color}
            onChange={(color) => dispatch({ type: 'color', index: selected, color })}
          />
        </div>
      )}
      <ActionForm
        onSubmit={(data) =>
          dispatch({
            type: state.mode === 'deque' ? end : 'pushBack',
            value: parseLinearValue(field(data, 'value')),
          })
        }
      >
        <input
          name="value"
          aria-label="入栈或入队值"
          placeholder="值或 idx:val，如 0:73"
          required
        />
        {state.mode === 'deque' && (
          <select
            aria-label="插入方向"
            value={end}
            onChange={(e) => setEnd(e.target.value as typeof end)}
          >
            <option value="pushFront">Push Front</option>
            <option value="pushBack">Push Back</option>
          </select>
        )}
        <button className="primary">
          {state.mode === 'stack'
            ? 'Push'
            : state.mode === 'queue'
              ? 'Enqueue'
              : end === 'pushFront'
                ? 'Push Front'
                : 'Push Back'}
        </button>
      </ActionForm>
      <div className="row operation-row">
        {state.mode !== 'stack' && (
          <button disabled={!state.items.length} onClick={() => dispatch({ type: 'popFront' })}>
            {state.mode === 'queue' ? 'Dequeue' : 'Pop Front'}
          </button>
        )}
        {state.mode !== 'queue' && (
          <button disabled={!state.items.length} onClick={() => dispatch({ type: 'popBack' })}>
            {state.mode === 'stack' ? 'Pop' : 'Pop Back'}
          </button>
        )}
        <button disabled={!state.items.length} onClick={() => dispatch({ type: 'clear' })}>
          Clear
        </button>
      </div>
      <p className="hint">
        {state.mode === 'stack'
          ? '后进先出 · 右侧为栈顶'
          : state.mode === 'queue'
            ? '先进先出 · 左侧出，右侧入'
            : '两端均可入队和出队'}{' '}
        · 蓝色边框标记最近入队元素
      </p>
    </>
  );
}
export const linearPlugin: DSPlugin<LinearState, LinearOp> = {
  type: 'linear',
  label: '栈 / 队列',
  description: '栈、队列与双端队列',
  inputPlaceholder: '[1, 2, 3] 或 [[0,73],[1,74]]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
