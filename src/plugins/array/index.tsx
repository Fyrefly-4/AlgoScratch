import { useEffect, useState } from 'react';
import type { DSPlugin, PluginRenderProps, HighlightColor } from '../../core/types';
import { ActionForm, ColorPicker, field, numberField, parseScalar, showValue } from '../shared';
import {
  createInitialState,
  parseInput,
  reduce,
  resolveRange,
  type ArrayState,
  type ArrayOp,
} from './model';
function Renderer({ state, dispatch }: PluginRenderProps<ArrayState, ArrayOp>) {
  const [selected, setSelected] = useState<number | null>(null);
  const [jump, setJump] = useState('');
  const [color, setColor] = useState<HighlightColor>('blue');
  const [rangeColor, setRangeColor] = useState<HighlightColor>('green');
  const jumpExists = state.pointers.some((pointer) => pointer.name === jump);
  useEffect(() => {
    if (jump && !jumpExists) setJump('');
  }, [jump, jumpExists]);
  const selectedItem = selected === null ? undefined : state.items[selected];
  const endpoint = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : raw);
  return (
    <>
      <div className="structure-meta">
        <span>ARRAY</span>
        <span>length = {state.items.length}</span>
      </div>
      <div className="array-scroll">
        <div className="array-cells">
          {state.items.map((item, index) => (
            <div className="array-column" key={index}>
              <small>{index}</small>
              <button
                aria-label={`元素 ${index}：${showValue(item.value)}`}
                className={`cell color-${item.color} ${selected === index ? 'chosen' : ''}`}
                onClick={() => {
                  if (jump && jumpExists) dispatch({ type: 'move', name: jump, index });
                  else setSelected(index);
                }}
              >
                {showValue(item.value)}
              </button>
              <div className="pointer-bubbles">
                {state.pointers
                  .filter((p) => p.index === index)
                  .map((p) => (
                    <span className={`color-${p.color}`} key={p.name}>
                      ↑ {p.name}
                    </span>
                  ))}
              </div>
            </div>
          ))}
          {!state.items.length && <p className="hint">空数组 · 导入样例或追加第一个元素</p>}
        </div>
        {state.ranges.map((range, i) => {
          const a = resolveRange(state, range.start);
          const b = resolveRange(state, range.end);
          return (
            <div className="range-track" key={i}>
              <span
                className={`range-fill color-${range.color}`}
                style={{ marginLeft: Math.min(a, b) * 66, width: (Math.abs(b - a) + 1) * 66 - 8 }}
              >
                [{range.start}, {range.end}]
              </span>
            </div>
          );
        })}
      </div>
      {selectedItem && selected !== null && (
        <div className="selection-bar">
          <ActionForm
            key={`${selected}:${showValue(selectedItem.value)}`}
            onSubmit={(data) =>
              dispatch({ type: 'edit', index: selected, value: parseScalar(field(data, 'value')) })
            }
          >
            <label>
              元素 [{selected}]
              <input
                name="value"
                aria-label="编辑元素值"
                defaultValue={JSON.stringify(selectedItem.value)}
              />
            </label>
            <button>保存值</button>
          </ActionForm>
          <ColorPicker
            value={selectedItem.color}
            onChange={(color) => dispatch({ type: 'color', index: selected, color })}
          />
          <button
            onClick={() => {
              dispatch({ type: 'delete', index: selected });
              setSelected(null);
            }}
          >
            删除元素
          </button>
        </div>
      )}
      <ActionForm
        onSubmit={(data) =>
          dispatch({
            type: 'insert',
            index: field(data, 'index') === '' ? state.items.length : numberField(data, 'index'),
            value: parseScalar(field(data, 'value')),
          })
        }
      >
        <input aria-label="新元素" name="value" placeholder="值，如 7 或 a" required />
        <input
          aria-label="插入下标"
          name="index"
          type="number"
          min="0"
          max={state.items.length}
          placeholder="下标（留空追加）"
        />
        <button>追加 / 插入</button>
      </ActionForm>
      <details className="tools" open>
        <summary>
          指针与区间{' '}
          <span>
            {state.pointers.length} 个指针 · {state.ranges.length} 个区间
          </span>
        </summary>
        <ActionForm
          onSubmit={(data) =>
            dispatch({
              type: 'pointer',
              name: field(data, 'name').trim(),
              index: numberField(data, 'index'),
              color,
            })
          }
        >
          <input
            name="name"
            aria-label="指针名称"
            placeholder="指针名称，如 l"
            required
            maxLength={32}
          />
          <input
            name="index"
            aria-label="指针下标"
            type="number"
            min="0"
            max={state.items.length - 1}
            defaultValue="0"
            required
          />
          <ColorPicker value={color} onChange={setColor} label="指针颜色" />
          <button>添加指针</button>
        </ActionForm>
        {state.pointers.map((p) => (
          <div className="pointer-row" key={p.name}>
            <span className={`tag color-${p.color}`}>
              {p.name} → {p.index}
            </span>
            <button
              aria-label={`${p.name} 左移`}
              disabled={p.index === 0}
              onClick={() => dispatch({ type: 'move', name: p.name, index: p.index - 1 })}
            >
              ←
            </button>
            <button
              aria-label={`${p.name} 右移`}
              disabled={p.index === state.items.length - 1}
              onClick={() => dispatch({ type: 'move', name: p.name, index: p.index + 1 })}
            >
              →
            </button>
            <button
              className={jump === p.name ? 'active' : ''}
              onClick={() => setJump(jump === p.name ? '' : p.name)}
            >
              {jump === p.name ? '结束跳转' : '点格跳转'}
            </button>
            <button
              onClick={() => {
                dispatch({ type: 'removePointer', name: p.name });
                if (jump === p.name) setJump('');
              }}
            >
              删除指针
            </button>
          </div>
        ))}
        <ActionForm
          onSubmit={(data) =>
            dispatch({
              type: 'range',
              start: endpoint(field(data, 'start').trim()),
              end: endpoint(field(data, 'end').trim()),
              color: rangeColor,
            })
          }
        >
          <input name="start" aria-label="区间起点" placeholder="起点下标或指针 l" required />
          <input name="end" aria-label="区间终点" placeholder="终点下标或指针 r" required />
          <ColorPicker value={rangeColor} onChange={setRangeColor} label="区间颜色" />
          <button>添加区间</button>
        </ActionForm>
        {state.ranges.map((r, i) => (
          <button
            className="range-remove"
            key={i}
            onClick={() => dispatch({ type: 'removeRange', index: i })}
          >
            [{r.start}, {r.end}] ×
          </button>
        ))}
      </details>
    </>
  );
}
export const arrayPlugin: DSPlugin<ArrayState, ArrayOp> = {
  type: 'array',
  label: '数组',
  description: '双指针与滑动窗口推演',
  inputPlaceholder: '[2, 7, 11, 15]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
