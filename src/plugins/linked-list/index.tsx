import { useEffect, useId, useState } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, ColorPicker, field, parseScalar, showValue } from '../shared';
import { createInitialState, parseInput, reduce, type ListState, type ListOp } from './model';

function Renderer({ state, dispatch }: PluginRenderProps<ListState, ListOp>) {
  const marker = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const node = state.nodes.find((n) => n.id === selected);
  const source = state.nodes.find((n) => n.id === connecting);
  useEffect(() => {
    if (!source) setConnecting(null);
    if (!node) setSelected(null);
  }, [source, node]);
  const nodes = [...state.nodes].sort((a, b) =>
    a.id === state.dummy ? -1 : b.id === state.dummy ? 1 : 0,
  );
  const height =
    180 +
    nodes.length * 12 +
    Math.max(0, ...nodes.map((n) => state.pointers.filter((p) => p.id === n.id).length)) * 18;
  const y = 70 + nodes.length * 12;
  return (
    <>
      <div className="structure-meta">
        <span>LINKED LIST · nodes = {nodes.length}</span>
        <button onClick={() => dispatch({ type: 'dummy' })}>
          {state.dummy ? '关闭' : '开启'} dummy
        </button>
      </div>
      <div className="tree-scroll">
        <svg width={Math.max(360, nodes.length * 140 + 70)} height={height} aria-label="链表画布">
          <defs>
            <marker
              id={marker}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--edge)" />
            </marker>
          </defs>
          {nodes.map((n, i) => {
            const x = 30 + i * 140;
            const target = nodes.findIndex((t) => t.id === n.next);
            const end = 30 + target * 140;
            const direct = target === i + 1;
            const select = () => {
              if (source) {
                dispatch({ type: 'connect', id: source.id, target: n.id });
                setConnecting(null);
              }
              setSelected(n.id);
            };
            return (
              <g key={n.id}>
                {target >= 0 ? (
                  <path
                    className="tree-edge"
                    fill="none"
                    markerEnd={`url(#${marker})`}
                    d={
                      direct
                        ? `M ${x + 90} ${y} L ${end - 4} ${y}`
                        : `M ${x + 70} ${y - 22} C ${x + 100} ${25 + i * 10}, ${end + 20} ${25 + i * 10}, ${end + 30} ${y - 24}`
                    }
                  />
                ) : (
                  <>
                    <path
                      className="tree-edge"
                      markerEnd={`url(#${marker})`}
                      d={`M ${x + 90} ${y} h 15`}
                    />
                    <text x={x + 107} y={y + 4} className="svg-label">
                      null
                    </text>
                  </>
                )}
                <g
                  className={`tree-node list-node color-${n.color} ${selected === n.id ? 'tree-selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`节点 ${n.value} (${n.id})`}
                  onClick={select}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      select();
                    }
                  }}
                >
                  <title>{String(n.value)}</title>
                  <rect x={x} y={y - 22} width={90} height={44} rx={6} />
                  <line className="tree-edge" x1={x + 60} x2={x + 60} y1={y - 22} y2={y + 22} />
                  <text x={x + 30} y={y + 5} textAnchor="middle">
                    {String(n.value).slice(0, 6)}
                  </text>
                  <text x={x + 75} y={y + 5} textAnchor="middle">
                    •
                  </text>
                  <text x={x + 45} y={y + 40} textAnchor="middle">
                    {n.id === state.dummy ? 'dummy' : n.id === state.head ? 'head' : n.id}
                  </text>
                  {state.pointers
                    .filter((p) => p.id === n.id)
                    .map((p, j) => (
                      <text
                        key={p.name}
                        className="tree-pointer"
                        x={x + 45}
                        y={y + 60 + j * 18}
                        textAnchor="middle"
                      >
                        {p.name}
                      </text>
                    ))}
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      {source && (
        <div className="selection-bar">
          点选目标节点（可成环）
          <button
            onClick={() => {
              dispatch({ type: 'connect', id: source.id, target: null });
              setConnecting(null);
            }}
          >
            指向 null
          </button>
          <button onClick={() => setConnecting(null)}>取消</button>
        </div>
      )}
      {node && (
        <div className="tree-editor">
          <div className="selection-bar">
            <strong>
              {node.id} · {showValue(node.value)}
            </strong>
            <button onClick={() => setConnecting(node.id)}>改指向</button>
            <ColorPicker
              value={node.color}
              onChange={(color) => dispatch({ type: 'color', id: node.id, color })}
            />
            <button onClick={() => dispatch({ type: 'delete', id: node.id })}>删除节点</button>
          </div>
          <ActionForm
            key={`${node.id}:${node.value}`}
            onSubmit={(d) =>
              dispatch({ type: 'edit', id: node.id, value: parseScalar(field(d, 'value')) })
            }
          >
            <input name="value" aria-label="节点新值" defaultValue={JSON.stringify(node.value)} />
            <button>修改值</button>
          </ActionForm>
        </div>
      )}
      <ActionForm
        onSubmit={(d) => dispatch({ type: 'add', value: parseScalar(field(d, 'value')) })}
      >
        <input name="value" aria-label="游离节点值" placeholder="游离节点值" required />
        <button>新建游离节点</button>
      </ActionForm>
      <ActionForm
        onSubmit={(d) =>
          dispatch({
            type: 'pointer',
            name: field(d, 'name').trim(),
            id: field(d, 'target') || null,
          })
        }
      >
        <input
          name="name"
          aria-label="链表指针名称"
          placeholder="prev / curr / slow / fast"
          maxLength={32}
          required
        />
        <select name="target" aria-label="链表指针目标">
          <option value="">null</option>
          {nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.id}: {n.value}
            </option>
          ))}
        </select>
        <button>添加 / 移动指针</button>
      </ActionForm>
      <div className="pointer-row">
        {state.pointers.map((p) => (
          <span key={p.name} className="pointer-row">
            <span>
              {p.name} → {p.id ?? 'null'}
            </span>
            <button
              disabled={p.id === null}
              onClick={() => dispatch({ type: 'advance', name: p.name })}
            >
              沿 next 前进一步
            </button>
            <button
              aria-label={`删除指针 ${p.name}`}
              onClick={() => dispatch({ type: 'removePointer', name: p.name })}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <p className="hint">点击节点编辑 · 改指向后点选目标 · 删除节点会将入边和指针置 null</p>
    </>
  );
}
export const linkedListPlugin: DSPlugin<ListState, ListOp> = {
  type: 'linked-list',
  label: '链表',
  description: '可重连链表与快慢指针',
  inputPlaceholder: '[1,2,3,4,5]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
