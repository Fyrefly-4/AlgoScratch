import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, ColorPicker, field, numberField } from '../shared';
import {
  createInitialState,
  parseInput,
  reduce,
  MAX_GRAPH_EDGES,
  type GraphState,
  type GraphOp,
} from './model';
import { groupEdgeLanes } from './layout';
function Renderer({ state, dispatch }: PluginRenderProps<GraphState, GraphOp>) {
  const marker = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ id: number; x: number; y: number } | null>(null);
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const point = (e: PointerEvent) => {
    const p = svg.current!.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(svg.current!.getScreenCTM()!.inverse());
  };
  const moved = (e: PointerEvent) => {
    const p = point(e),
      d = drag.current!;
    return {
      id: d.id,
      x: Math.max(30, Math.min(610, p.x - d.offsetX)),
      y: Math.max(40, Math.min(380, p.y - d.offsetY)),
    };
  };
  const nodes = state.nodes.map((n) => (preview?.id === n.id ? { ...n, ...preview } : n));
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const lanes = useMemo(() => groupEdgeLanes(state.edges), [state.edges]);
  // Nested loops have separate hit paths and labels. Expand the scrollable canvas
  // as well so loops remain reachable when their node is near a canvas edge.
  const loopCounts = new Map<number, number>();
  const loops = new Map<number, { path: string; x: number; y: number }>();
  let left = 0,
    top = 0,
    right = 640;
  for (const e of state.edges) {
    if (e.from !== e.to) continue;
    const n = nodesById.get(e.from)!;
    const index = loopCounts.get(n.id) ?? 0;
    loopCounts.set(n.id, index + 1);
    const radius = 65 + index * 20,
      rise = 68 + index * 40;
    loops.set(e.id, {
      path: `M ${n.x - 16} ${n.y - 18} C ${n.x - radius} ${n.y - rise},${n.x + radius} ${n.y - rise},${n.x + 16} ${n.y - 18}`,
      x: n.x,
      y: n.y - 4.5 - rise * 0.75,
    });
    left = Math.min(left, n.x - radius - 12);
    right = Math.max(right, n.x + radius + 12);
    top = Math.min(top, n.y - rise - 16);
  }
  const node = state.nodes.find((n) => n.id === selected),
    edge = state.edges.find((e) => e.id === selectedEdge);
  return (
    <>
      <div className="structure-meta">
        <span>
          GRAPH · {state.nodes.length} 节点 / {state.edges.length} 边
        </span>
        <label>
          <input
            type="checkbox"
            checked={state.directed}
            onChange={(e) => dispatch({ type: 'directed', value: e.target.checked })}
          />
          有向图
        </label>
      </div>
      <div className="tree-scroll">
        <svg
          ref={svg}
          className="graph-canvas"
          viewBox={`${left} ${top} ${right - left} ${420 - top}`}
          width={right - left}
          height={420 - top}
          aria-label="图画布"
          onPointerMove={(e) => {
            if (drag.current) setPreview(moved(e));
          }}
          onPointerUp={(e) => {
            if (!drag.current) return;
            const p = moved(e),
              d = drag.current;
            drag.current = null;
            setPreview(null);
            if (Math.hypot(p.x - d.startX, p.y - d.startY) > 0.5) dispatch({ type: 'move', ...p });
          }}
          onPointerCancel={() => {
            drag.current = null;
            setPreview(null);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
            setPreview(null);
          }}
        >
          <defs>
            <marker
              id={marker}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0 L10 5 L0 10z" fill="context-stroke" />
            </marker>
          </defs>
          {state.edges.map((e) => {
            const a = nodesById.get(e.from)!,
              b = nodesById.get(e.to)!;
            const lane = lanes.get(e.id)!;
            const length = Math.hypot(b.x - a.x, b.y - a.y) || 1,
              dx = (b.x - a.x) / length,
              dy = (b.y - a.y) / length;
            const direction = e.from <= e.to ? 1 : -1,
              bend = lane * 42 * direction;
            const cx = (a.x + b.x) / 2 - dy * bend,
              cy = (a.y + b.y) / 2 + dx * bend;
            const loop = loops.get(e.id);
            const path =
              loop?.path ??
              `M ${a.x + dx * 25} ${a.y + dy * 25} Q ${cx} ${cy} ${b.x - dx * 28} ${b.y - dy * 28}`;
            const x = loop?.x ?? (a.x + b.x) / 4 + cx / 2,
              y = loop?.y ?? (a.y + b.y) / 4 + cy / 2;
            return (
              <g
                key={e.id}
                className={`graph-edge color-${e.color} ${selectedEdge === e.id ? 'graph-edge-selected' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`边 ${e.id}: ${e.from} 到 ${e.to}`}
                onClick={() => setSelectedEdge(e.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setSelectedEdge(e.id);
                }}
              >
                <path d={path} fill="none" stroke="transparent" strokeWidth={16} />
                <path
                  className="graph-line"
                  d={path}
                  fill="none"
                  markerEnd={state.directed ? `url(#${marker})` : undefined}
                />
                {e.weight !== null && (
                  <text x={x} y={y} textAnchor="middle" className="graph-weight">
                    {e.weight}
                  </text>
                )}
              </g>
            );
          })}
          {nodes.map((n) => (
            <g
              key={n.id}
              className={`tree-node color-${n.color} ${selected === n.id ? 'tree-selected' : ''}`}
              transform={`translate(${n.x},${n.y})`}
              tabIndex={0}
              role="button"
              aria-label={`图节点 ${n.id}`}
              onClick={() => setSelected(n.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setSelected(n.id);
              }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const p = point(e);
                drag.current = {
                  id: n.id,
                  startX: n.x,
                  startY: n.y,
                  offsetX: p.x - n.x,
                  offsetY: p.y - n.y,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
                setSelected(n.id);
              }}
            >
              <circle r={24} />
              <text textAnchor="middle" dominantBaseline="central">
                {n.id}
              </text>
              {n.badge && (
                <text className="graph-badge" y={39} textAnchor="middle">
                  <title>{n.badge}</title>
                  {n.badge.length > 18 ? n.badge.slice(0, 17) + '…' : n.badge}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="pointer-row">
        <button onClick={() => dispatch({ type: 'addNode' })}>新增节点</button>
        <button onClick={() => dispatch({ type: 'layout' })}>重新布局</button>
      </div>
      {node && (
        <div className="tree-editor">
          <div className="selection-bar">
            <strong>节点 {node.id}</strong>
            <ColorPicker
              value={node.color}
              onChange={(color) => dispatch({ type: 'nodeColor', id: node.id, color })}
            />
            <button onClick={() => dispatch({ type: 'deleteNode', id: node.id })}>删除节点</button>
          </div>
          <ActionForm
            key={`${node.id}:${node.badge}`}
            onSubmit={(d) => dispatch({ type: 'badge', id: node.id, text: field(d, 'badge') })}
          >
            <input
              name="badge"
              aria-label="节点角标"
              placeholder="dist=3 / inDeg=0"
              maxLength={40}
              defaultValue={node.badge}
            />
            <button>设置角标</button>
          </ActionForm>
        </div>
      )}
      <ActionForm
        onSubmit={(d) =>
          dispatch({
            type: 'addEdge',
            from: numberField(d, 'from'),
            to: numberField(d, 'to'),
            weight: field(d, 'weight').trim() ? Number(field(d, 'weight')) : null,
          })
        }
      >
        <select name="from" aria-label="边起点">
          {state.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.id}
            </option>
          ))}
        </select>
        <span>→</span>
        <select name="to" aria-label="边终点">
          {state.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.id}
            </option>
          ))}
        </select>
        <input
          name="weight"
          type="number"
          step="any"
          aria-label="新边权值"
          placeholder="权值（可空）"
        />
        <button disabled={!state.nodes.length || state.edges.length >= MAX_GRAPH_EDGES}>
          新增边
        </button>
      </ActionForm>
      <div className="pointer-row">
        <select
          aria-label="选择边"
          value={edge?.id ?? ''}
          onChange={(e) => setSelectedEdge(e.target.value === '' ? null : Number(e.target.value))}
        >
          <option value="">选择边以编辑</option>
          {state.edges.map((e) => (
            <option key={e.id} value={e.id}>
              #{e.id}: {e.from} → {e.to}
              {e.weight === null ? '' : ` (${e.weight})`}
            </option>
          ))}
        </select>
      </div>
      {edge && (
        <div className="tree-editor">
          <div className="selection-bar">
            <strong>
              边 #{edge.id}: {edge.from} → {edge.to}
            </strong>
            <ColorPicker
              label="边高亮颜色"
              value={edge.color}
              onChange={(color) => dispatch({ type: 'edgeColor', id: edge.id, color })}
            />
            <button onClick={() => dispatch({ type: 'deleteEdge', id: edge.id })}>删除边</button>
          </div>
          <ActionForm
            key={`${edge.id}:${edge.weight}`}
            onSubmit={(d) =>
              dispatch({
                type: 'weight',
                id: edge.id,
                weight: field(d, 'weight').trim() ? Number(field(d, 'weight')) : null,
              })
            }
          >
            <input
              name="weight"
              type="number"
              step="any"
              aria-label="边新权值"
              defaultValue={edge.weight ?? ''}
            />
            <button>修改权值</button>
          </ActionForm>
        </div>
      )}
      <p className="hint">
        每张图最多 {MAX_GRAPH_EDGES} 条边。 拖拽节点调整位置，松开记录一步。包含孤立节点可导入{' '}
        {'{"n":5,"edges":[[0,1],[1,2]],"directed":true}'}。
      </p>
    </>
  );
}
export const graphPlugin: DSPlugin<GraphState, GraphOp> = {
  type: 'graph',
  label: '图',
  description: '带权图、节点拖拽与遍历标记',
  inputPlaceholder: '[[0,1,4],[1,2,2],[0,2,5]]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
