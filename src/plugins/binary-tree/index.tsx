import { useState } from 'react';
import type { DSPlugin, PluginRenderProps, HighlightColor } from '../../core/types';
import { ActionForm, ColorPicker, field, parseScalar, showValue } from '../shared';
import {
  createInitialState,
  parseInput,
  reduce,
  layoutTree,
  type TreeState,
  type TreeOp,
} from './model';
function Renderer({ state, dispatch }: PluginRenderProps<TreeState, TreeOp>) {
  const [selected, setSelected] = useState<string | null>(null);
  const [jump, setJump] = useState('');
  const [pointerColor, setPointerColor] = useState<HighlightColor>('blue');
  const node = state.nodes.find((n) => n.id === selected);
  const layout = layoutTree(state);
  return (
    <>
      <div className="structure-meta">
        <span>BINARY TREE · 层序建树</span>
        <span>nodes = {state.nodes.length}</span>
      </div>
      {!state.root ? (
        <>
          <p className="hint">空树 · 导入 LeetCode 层序数组或添加根节点</p>
          <ActionForm
            onSubmit={(data) =>
              dispatch({ type: 'root', value: parseScalar(field(data, 'value')) })
            }
          >
            <input name="value" aria-label="根节点值" placeholder="根节点值" required />
            <button>添加根节点</button>
          </ActionForm>
        </>
      ) : (
        <div className="tree-scroll">
          <svg width={layout.width} height={layout.height} role="group" aria-label="二叉树画布">
            {state.nodes.flatMap((n) =>
              [n.left, n.right]
                .filter((id): id is string => id !== null)
                .map((child) => {
                  const from = layout.positions.get(n.id)!;
                  const to = layout.positions.get(child)!;
                  return (
                    <line
                      key={`${n.id}-${child}`}
                      x1={from.x}
                      y1={from.y + 23}
                      x2={to.x}
                      y2={to.y - 23}
                      className="tree-edge"
                    />
                  );
                }),
            )}
            {state.nodes.map((n) => {
              const pos = layout.positions.get(n.id)!;
              const pointers = state.pointers.filter((p) => p.nodeId === n.id);
              const select = () => {
                if (jump) {
                  const p = state.pointers.find((p) => p.name === jump);
                  if (p) dispatch({ type: 'pointer', name: jump, id: n.id, color: p.color });
                  setJump('');
                }
                setSelected(n.id);
              };
              return (
                <g
                  key={n.id}
                  transform={`translate(${pos.x},${pos.y})`}
                  className={`tree-node color-${n.color} ${selected === n.id ? 'tree-selected' : ''}`}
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
                  <title>
                    {String(n.value) +
                      (pointers.length ? ` · ${pointers.map((p) => p.name).join(', ')}` : '')}
                  </title>
                  <circle r="24" />
                  <text textAnchor="middle" dominantBaseline="central">
                    {showValue(n.value).length > 6
                      ? showValue(n.value).slice(0, 5) + '…'
                      : showValue(n.value)}
                  </text>
                  {pointers.map((p, i) => (
                    <text
                      key={p.name}
                      textAnchor="middle"
                      y={40 + i * 15}
                      className={`tree-pointer color-${p.color}`}
                    >
                      {p.name.length > 10 ? p.name.slice(0, 9) + '…' : p.name}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      )}
      {node && (
        <div className="tree-editor">
          <div className="selection-bar">
            <strong>节点 {showValue(node.value)}</strong>
            <ColorPicker
              value={node.color}
              onChange={(color) => dispatch({ type: 'color', id: node.id, color })}
            />
            <button
              onClick={() => {
                dispatch({ type: 'delete', id: node.id });
                setSelected(null);
              }}
            >
              删除子树
            </button>
          </div>
          <ActionForm
            key={`${node.id}:${node.value}`}
            onSubmit={(data) =>
              dispatch({ type: 'edit', id: node.id, value: parseScalar(field(data, 'value')) })
            }
          >
            <input name="value" aria-label="节点新值" defaultValue={JSON.stringify(node.value)} />
            <button>修改值</button>
          </ActionForm>
          <ActionForm
            onSubmit={(data) =>
              dispatch({
                type: 'add',
                id: node.id,
                side: field(data, 'side') as 'left' | 'right',
                value: parseScalar(field(data, 'value')),
              })
            }
          >
            <input name="value" aria-label="子节点值" placeholder="子节点值" required />
            <select aria-label="子节点方向" name="side">
              <option value="left" disabled={!!node.left}>
                左子节点{node.left ? '（已有）' : ''}
              </option>
              <option value="right" disabled={!!node.right}>
                右子节点{node.right ? '（已有）' : ''}
              </option>
            </select>
            <button disabled={!!node.left && !!node.right}>添加子节点</button>
          </ActionForm>
          <ActionForm
            onSubmit={(data) =>
              dispatch({
                type: 'pointer',
                name: field(data, 'name').trim(),
                id: node.id,
                color: pointerColor,
              })
            }
          >
            <input
              name="name"
              aria-label="树指针名称"
              placeholder="curr / p / q"
              required
              maxLength={32}
            />
            <ColorPicker value={pointerColor} onChange={setPointerColor} label="树指针颜色" />
            <button>添加 / 移动指针</button>
          </ActionForm>
        </div>
      )}
      <div className="pointer-row">
        {state.pointers.map((p) => (
          <span className="pointer-row" key={p.name}>
            <button
              className={`color-${p.color}`}
              onClick={() => setJump(jump === p.name ? '' : p.name)}
            >
              {jump === p.name ? '点选目标节点…' : `${p.name} · 移动`}
            </button>
            <button
              aria-label={`删除指针 ${p.name}`}
              onClick={() => {
                dispatch({ type: 'removePointer', name: p.name });
                if (jump === p.name) setJump('');
              }}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      {state.root && (
        <p className="hint">点击节点编辑 · 点击指针后选择目标节点 · 深树可在画布内滚动</p>
      )}
    </>
  );
}
export const binaryTreePlugin: DSPlugin<TreeState, TreeOp> = {
  type: 'binary-tree',
  label: '二叉树',
  description: 'LeetCode 层序树与节点指针',
  inputPlaceholder: '[3,9,20,null,null,15,7]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
