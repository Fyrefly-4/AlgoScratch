import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, isColor, isRecord, readJSON } from '../shared';
export const MAX_GRAPH_EDGES = 500;
function checkEdgeCount(edges: unknown): void {
  assert(Array.isArray(edges), '图边列表格式无效');
  assert(edges.length <= MAX_GRAPH_EDGES, `每张图最多 ${MAX_GRAPH_EDGES} 条边`);
}
export interface GraphNode {
  id: number;
  x: number;
  y: number;
  color: HighlightColor;
  badge: string;
}
export interface GraphEdge {
  id: number;
  from: number;
  to: number;
  weight: number | null;
  color: HighlightColor;
}
export interface GraphState {
  nodes: GraphNode[];
  edges: GraphEdge[];
  directed: boolean;
  nextNode: number;
  nextEdge: number;
}
export type GraphOp =
  | { type: 'validate' | 'addNode' | 'layout' }
  | { type: 'directed'; value: boolean }
  | { type: 'deleteNode'; id: number }
  | { type: 'move'; id: number; x: number; y: number }
  | { type: 'nodeColor'; id: number; color: HighlightColor }
  | { type: 'badge'; id: number; text: string }
  | { type: 'addEdge'; from: number; to: number; weight: number | null }
  | { type: 'deleteEdge'; id: number }
  | { type: 'weight'; id: number; weight: number | null }
  | { type: 'edgeColor'; id: number; color: HighlightColor };
export const createInitialState = (): GraphState => ({
  nodes: [],
  edges: [],
  directed: false,
  nextNode: 0,
  nextEdge: 0,
});
const validWeight = (w: unknown) => w === null || (typeof w === 'number' && Number.isFinite(w));
export function layoutNodes(nodes: GraphNode[]) {
  nodes.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2;
    n.x = nodes.length === 1 ? 320 : 320 + 245 * Math.cos(angle);
    n.y = nodes.length === 1 ? 210 : 210 + 155 * Math.sin(angle);
  });
}
export function parseInput(raw: string): GraphState {
  const data = readJSON(raw);
  const edges = isRecord(data) ? data.edges : data;
  checkEdgeCount(edges);
  assert(
    Array.isArray(edges) &&
      edges.every(
        (e) =>
          Array.isArray(e) &&
          (e.length === 2 || e.length === 3) &&
          e.slice(0, 2).every((v) => Number.isSafeInteger(v) && v >= 0) &&
          (e.length === 2 || (typeof e[2] === 'number' && Number.isFinite(e[2]))),
      ),
    '图请输入 [起点,终点] 或 [起点,终点,权值] 的边列表，节点编号为非负整数',
  );
  const minimum = edges.reduce((n, e) => Math.max(n, e[0] + 1, e[1] + 1), 0);
  const n = isRecord(data) ? (data.n ?? minimum) : minimum;
  assert(
    typeof n === 'number' && Number.isInteger(n) && n >= minimum && n >= 0 && n <= 100,
    '节点数 n 应为 0 至 100 的整数，且包含所有边端点',
  );
  const directed = isRecord(data) ? (data.directed ?? false) : false;
  assert(typeof directed === 'boolean', 'directed 必须为布尔值');
  const s: GraphState = {
    nodes: Array.from({ length: n }, (_, id) => ({ id, x: 0, y: 0, color: 'none', badge: '' })),
    edges: edges.map((e, id) => ({
      id,
      from: e[0],
      to: e[1],
      weight: e[2] ?? null,
      color: 'none',
    })),
    directed,
    nextNode: n,
    nextEdge: edges.length,
  };
  layoutNodes(s.nodes);
  validateGraph(s);
  return s;
}
export function validateGraph(s: GraphState) {
  checkEdgeCount(s.edges);
  assert(
    Array.isArray(s.nodes) &&
      s.nodes.length <= 100 &&
      s.nodes.every(
        (n) =>
          n &&
          Number.isSafeInteger(n.id) &&
          n.id >= 0 &&
          Number.isFinite(n.x) &&
          n.x >= 30 &&
          n.x <= 610 &&
          Number.isFinite(n.y) &&
          n.y >= 40 &&
          n.y <= 380 &&
          isColor(n.color) &&
          typeof n.badge === 'string' &&
          n.badge.length <= 40,
      ),
    '图节点格式或位置无效（最多 100 个节点）',
  );
  const ids = new Set(s.nodes.map((n) => n.id));
  assert(
    ids.size === s.nodes.length &&
      Number.isSafeInteger(s.nextNode) &&
      s.nextNode >= 0 &&
      s.nodes.every((n) => n.id < s.nextNode),
    '图节点序号无效',
  );
  assert(
    typeof s.directed === 'boolean' &&
      Array.isArray(s.edges) &&
      s.edges.every(
        (e) =>
          e &&
          Number.isSafeInteger(e.id) &&
          e.id >= 0 &&
          ids.has(e.from) &&
          ids.has(e.to) &&
          validWeight(e.weight) &&
          isColor(e.color),
      ),
    '图边格式或端点无效',
  );
  assert(
    new Set(s.edges.map((e) => e.id)).size === s.edges.length &&
      Number.isSafeInteger(s.nextEdge) &&
      s.nextEdge >= 0 &&
      s.edges.every((e) => e.id < s.nextEdge),
    '图边序号无效',
  );
}
export function reduce(state: GraphState, op: GraphOp, title: string): ReduceResult<GraphState> {
  validateGraph(state);
  const s = structuredClone(state);
  let log = '';
  const node = 'id' in op ? s.nodes.find((n) => n.id === op.id) : undefined;
  const edge = 'id' in op ? s.edges.find((e) => e.id === op.id) : undefined;
  switch (op.type) {
    case 'validate':
      break;
    case 'addNode':
      assert(s.nodes.length < 100, '最多 100 个节点');
      {
        const id = s.nextNode++;
        s.nodes.push({
          id,
          x: 70 + (id % 8) * 70,
          y: 80 + (Math.floor(id / 8) % 5) * 60,
          color: 'none',
          badge: '',
        });
        log = `新增节点 ${id}`;
      }
      break;
    case 'layout':
      layoutNodes(s.nodes);
      log = '重新环形布局';
      break;
    case 'directed':
      assert(typeof op.value === 'boolean', '方向无效');
      s.directed = op.value;
      log = `切换${op.value ? '有向' : '无向'}图`;
      break;
    case 'deleteNode':
      assert(node, '节点不存在');
      s.nodes = s.nodes.filter((n) => n.id !== op.id);
      s.edges = s.edges.filter((e) => e.from !== op.id && e.to !== op.id);
      log = `删除节点 ${op.id} 及关联边`;
      break;
    case 'move':
      assert(node && Number.isFinite(op.x) && Number.isFinite(op.y), '节点或坐标无效');
      node.x = Math.max(30, Math.min(610, op.x));
      node.y = Math.max(40, Math.min(380, op.y));
      log = `移动节点 ${op.id}`;
      break;
    case 'nodeColor':
      assert(node && isColor(op.color), '节点或颜色无效');
      node.color = op.color;
      log = `标注节点 ${op.id}`;
      break;
    case 'badge':
      assert(node && typeof op.text === 'string' && op.text.length <= 40, '角标最多 40 个字符');
      node.badge = op.text;
      log = `节点 ${op.id} 角标：${op.text}`;
      break;
    case 'addEdge':
      assert(s.edges.length < MAX_GRAPH_EDGES, `每张图最多 ${MAX_GRAPH_EDGES} 条边`);
      assert(
        s.nodes.some((n) => n.id === op.from) &&
          s.nodes.some((n) => n.id === op.to) &&
          validWeight(op.weight),
        '边端点或权值无效',
      );
      s.edges.push({
        id: s.nextEdge++,
        from: op.from,
        to: op.to,
        weight: op.weight,
        color: 'none',
      });
      log = `新增边 ${op.from} → ${op.to}`;
      break;
    case 'deleteEdge':
      assert(edge, '边不存在');
      s.edges = s.edges.filter((e) => e.id !== op.id);
      log = `删除边 ${op.id}`;
      break;
    case 'weight':
      assert(edge && validWeight(op.weight), '边或权值无效');
      edge.weight = op.weight;
      log = `边 ${op.id} 权值 = ${op.weight ?? '无权'}`;
      break;
    case 'edgeColor':
      assert(edge && isColor(op.color), '边或颜色无效');
      edge.color = op.color;
      log = `标注边 ${op.id}`;
      break;
    default:
      throw new Error('不支持的图操作');
  }
  return { nextState: s, log: `[${title}] ${log}` };
}
