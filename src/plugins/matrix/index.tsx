import { useEffect, useId, useState } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, ColorPicker, field, numberField } from '../shared';
import {
  createInitialState,
  parseInput,
  reduce,
  parseCell,
  samePosition,
  type MatrixState,
  type MatrixOp,
  type Position,
} from './model';
function Renderer({ state, dispatch }: PluginRenderProps<MatrixState, MatrixOp>) {
  const marker = useId();
  const [selected, setSelected] = useState<Position | null>(null);
  const [sources, setSources] = useState(false);
  const cell = selected ? state.cells[selected[0]]?.[selected[1]] : undefined;
  useEffect(() => {
    if (!cell) {
      setSelected(null);
      setSources(false);
    }
  }, [cell]);
  const width = 44 + state.columns * 80;
  const height = 40 + state.cells.length * 60;
  return (
    <>
      <div className="structure-meta">
        <span>
          MATRIX / DP · {state.cells.length} × {state.columns}
        </span>
      </div>
      <div className="structure-scroll">
        <div className="matrix-board" style={{ width, height }}>
          <div
            className="matrix-grid"
            style={{
              gridTemplateColumns: `44px repeat(${state.columns},80px)`,
              gridTemplateRows: `40px repeat(${state.cells.length},60px)`,
            }}
          >
            <span />
            {Array.from({ length: state.columns }, (_, c) => (
              <span className="matrix-heading" key={`c${c}`}>
                {c}
                {state.pointers
                  .filter((p) => p.axis === 'column' && p.index === c)
                  .map((p) => ` · ${p.name}`)
                  .join('')}
              </span>
            ))}
            {state.cells.flatMap((row, r) => [
              <span className="matrix-heading" key={`r${r}`}>
                {r}
                {state.pointers
                  .filter((p) => p.axis === 'row' && p.index === r)
                  .map((p) => ` · ${p.name}`)
                  .join('')}
              </span>,
              ...row.map((v, c) => {
                const rowOn = state.pointers.some((p) => p.axis === 'row' && p.index === r);
                const colOn = state.pointers.some((p) => p.axis === 'column' && p.index === c);
                return (
                  <button
                    key={`${r}:${c}`}
                    aria-label={`单元格 (${r},${c})`}
                    title={String(v.value)}
                    className={`matrix-cell color-${v.color} ${rowOn || colOn ? 'matrix-axis' : ''} ${rowOn && colOn ? 'matrix-cross' : ''} ${selected && samePosition(selected, [r, c]) ? 'chosen' : ''}`}
                    onClick={() => {
                      if (sources && selected && cell && !samePosition(selected, [r, c]))
                        dispatch({ type: 'arrow', from: [r, c], to: selected });
                      else {
                        setSelected([r, c]);
                        setSources(false);
                      }
                    }}
                  >
                    {String(v.value)}
                  </button>
                );
              }),
            ])}
          </div>
          <svg className="matrix-overlay" width={width} height={height} aria-label="状态转移箭头">
            <defs>
              <marker
                id={marker}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M0 0 L10 5 L0 10z" fill="var(--accent)" />
              </marker>
            </defs>
            {state.arrows.map((a) => {
              const x1 = 84 + a.from[1] * 80,
                y1 = 70 + a.from[0] * 60,
                x2 = 84 + a.to[1] * 80,
                y2 = 70 + a.to[0] * 60;
              const length = Math.hypot(x2 - x1, y2 - y1);
              const dx = (x2 - x1) / length,
                dy = (y2 - y1) / length;
              return (
                <line
                  key={`${a.from}:${a.to}`}
                  x1={x1 + dx * 19}
                  y1={y1 + dy * 19}
                  x2={x2 - dx * 21}
                  y2={y2 - dy * 21}
                  stroke="var(--accent)"
                  strokeWidth={2}
                  markerEnd={`url(#${marker})`}
                />
              );
            })}
          </svg>
        </div>
      </div>
      {selected && cell && (
        <div className="tree-editor">
          <div className="selection-bar">
            <strong>({selected.join(', ')})</strong>
            <ColorPicker
              value={cell.color}
              onChange={(color) => dispatch({ type: 'color', at: selected, color })}
            />
            <button onClick={() => setSources(!sources)}>
              {sources ? '完成来源选择' : '点选来源格'}
            </button>
            <button onClick={() => dispatch({ type: 'clearArrows', to: selected })}>
              清除来源箭头
            </button>
          </div>
          <ActionForm
            key={`${selected}:${cell.value}`}
            onSubmit={(d) =>
              dispatch({ type: 'edit', at: selected, value: parseCell(field(d, 'value')) })
            }
          >
            <input
              name="value"
              aria-label="单元格新值"
              defaultValue={JSON.stringify(cell.value)}
              autoFocus
            />
            <button>修改值</button>
          </ActionForm>
          {sources && (
            <p className="hint">目标 ({selected.join(',')})：点击任意来源格添加 / 移除箭头</p>
          )}
        </div>
      )}
      <ActionForm
        onSubmit={(d) => {
          dispatch({
            type: 'create',
            rows: numberField(d, 'rows'),
            columns: numberField(d, 'columns'),
            value: parseCell(field(d, 'value')),
          });
          setSelected(null);
          setSources(false);
        }}
      >
        <input
          type="number"
          min={0}
          max={100}
          name="rows"
          aria-label="矩阵行数"
          placeholder="行数 m"
          required
        />
        <input
          type="number"
          min={0}
          max={100}
          name="columns"
          aria-label="矩阵列数"
          placeholder="列数 n"
          required
        />
        <input name="value" aria-label="矩阵初始值" defaultValue="0" />
        <button>创建矩阵</button>
      </ActionForm>
      <ActionForm
        onSubmit={(d) =>
          dispatch({
            type: 'pointer',
            name: field(d, 'name').trim(),
            axis: field(d, 'axis') as 'row' | 'column',
            index: numberField(d, 'index'),
          })
        }
      >
        <input name="name" aria-label="矩阵指针名称" placeholder="i / j" required maxLength={32} />
        <select name="axis" aria-label="矩阵指针方向">
          <option value="row">行</option>
          <option value="column">列</option>
        </select>
        <input name="index" type="number" min={0} aria-label="矩阵指针下标" required />
        <button>添加 / 移动指针</button>
      </ActionForm>
      <div className="pointer-row">
        {state.pointers.map((p) => (
          <button key={p.name} onClick={() => dispatch({ type: 'removePointer', name: p.name })}>
            {p.name} · {p.axis === 'row' ? '行' : '列'} {p.index} ×
          </button>
        ))}
      </div>
      <p className="hint">初始值支持 0、false、Infinity（以文本保存无穷大）· 行列最多各 100</p>
    </>
  );
}
export const matrixPlugin: DSPlugin<MatrixState, MatrixOp> = {
  type: 'matrix',
  label: '二维矩阵 / DP 表',
  description: '单元格、行列指针与状态转移',
  inputPlaceholder: '[[1,3,1],[1,5,1],[4,2,1]]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
