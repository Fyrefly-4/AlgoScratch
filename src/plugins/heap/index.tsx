import { useState } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, assert, field } from '../shared';
import { createInitialState, parseInput, reduce, type HeapState, type HeapOp } from './model';
function Renderer({ state, dispatch }: PluginRenderProps<HeapState, HeapOp>) {
  const [hover, setHover] = useState<number | null>(null);
  const depth = Math.floor(Math.log2(Math.max(1, state.values.length)));
  const width = Math.max(360, 2 ** depth * 76);
  const positions = state.values.map((_, i) => {
    const level = Math.floor(Math.log2(i + 1));
    return { x: ((i - (2 ** level - 1) + 0.5) * width) / 2 ** level, y: 42 + level * 78 };
  });
  const active = (i: number) => hover === i || state.active.includes(i);
  return (
    <>
      <div className="structure-meta">
        <span>HEAP · size = {state.values.length}</span>
        <select
          aria-label="堆模式"
          value={state.mode}
          onChange={(e) => dispatch({ type: 'mode', mode: e.target.value as 'min' | 'max' })}
        >
          <option value="min">小顶堆 (Min Heap)</option>
          <option value="max">大顶堆 (Max Heap)</option>
        </select>
      </div>
      <div className="tree-scroll">
        <svg width={width} height={100 + depth * 78} aria-label="堆树形视图">
          {positions.map(
            (p, i) =>
              i > 0 && (
                <line
                  key={i}
                  className="tree-edge"
                  x1={positions[Math.floor((i - 1) / 2)].x}
                  y1={positions[Math.floor((i - 1) / 2)].y + 24}
                  x2={p.x}
                  y2={p.y - 24}
                />
              ),
          )}
          {positions.map((p, i) => (
            <g
              key={i}
              className={`tree-node ${active(i) ? 'color-amber tree-selected' : 'color-none'}`}
              transform={`translate(${p.x},${p.y})`}
              tabIndex={0}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              aria-label={`堆节点 ${i}: ${state.values[i]}`}
            >
              <title>{state.values[i]}</title>
              <circle r={24} />
              <text textAnchor="middle" dominantBaseline="central">
                {String(state.values[i]).slice(0, 6)}
              </text>
              <text className="tree-pointer" textAnchor="middle" y={40}>
                {i}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="array-scroll">
        <div className="array-cells">
          {state.values.map((v, i) => (
            <div className="array-column" key={i}>
              <small>{i}</small>
              <button
                aria-label={`堆数组 ${i}: ${v}`}
                className={`cell ${active(i) ? 'color-amber chosen' : ''}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                {v}
              </button>
            </div>
          ))}
        </div>
      </div>
      <ActionForm
        onSubmit={(d) => {
          const raw = field(d, 'value');
          assert(raw.trim(), '请输入数字');
          dispatch({ type: 'push', value: Number(raw) });
        }}
      >
        <input
          name="value"
          aria-label="入堆值"
          placeholder="数字"
          type="number"
          step="any"
          required
        />
        <button>Push</button>
        <button
          type="button"
          disabled={!state.values.length}
          onClick={() => dispatch({ type: 'pop' })}
        >
          Pop
        </button>
        <button type="button" onClick={() => dispatch({ type: 'heapify' })}>
          Heapify
        </button>
      </ActionForm>
      <p className="hint">
        数组导入默认建小顶堆；保留原数组可导入 {'{"values":[3,2,1],"heapify":false}'}
        。比较与交换逐步记录，可回放每一步。
      </p>
    </>
  );
}
export const heapPlugin: DSPlugin<HeapState, HeapOp> = {
  type: 'heap',
  label: '堆 / 优先队列',
  description: '大小顶堆与分步交换',
  inputPlaceholder: '[3,2,1,5,6,4]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
