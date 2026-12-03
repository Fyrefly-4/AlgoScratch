import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, checkName, isColor, isScalar, readJSON, type Scalar } from '../shared';
export interface TreeNode {
  id: string;
  value: Scalar;
  left: string | null;
  right: string | null;
  color: HighlightColor;
}
export interface TreeState {
  root: string | null;
  nodes: TreeNode[];
  pointers: { name: string; nodeId: string; color: HighlightColor }[];
  nextId: number;
}
export type TreeOp =
  | { type: 'validate' }
  | { type: 'root'; value: Scalar }
  | { type: 'edit'; id: string; value: Scalar }
  | { type: 'add'; id: string; side: 'left' | 'right'; value: Scalar }
  | { type: 'delete'; id: string }
  | { type: 'color'; id: string; color: HighlightColor }
  | { type: 'pointer'; name: string; id: string; color: HighlightColor }
  | { type: 'removePointer'; name: string };
export const createInitialState = (): TreeState => ({
  root: null,
  nodes: [],
  pointers: [],
  nextId: 0,
});
const newNode = (state: TreeState, value: Scalar): TreeNode => {
  const node: TreeNode = {
    id: `n${state.nextId++}`,
    value,
    left: null,
    right: null,
    color: 'none',
  };
  state.nodes.push(node);
  return node;
};
export function parseInput(raw: string): TreeState {
  const values = readJSON(raw);
  assert(
    Array.isArray(values) && values.every((v) => v === null || isScalar(v)),
    '二叉树请输入数字、字符串和 null 组成的层序数组',
  );
  const state = createInitialState();
  if (!values.length) return state;
  if (values[0] === null) {
    assert(
      values.every((v) => v === null),
      '根节点为空时不能包含非空子节点',
    );
    return state;
  }
  const root = newNode(state, values[0]);
  state.root = root.id;
  const queue = [root];
  let cursor = 1;
  // LeetCode consumes two slots for each NON-null parent, never heap indices.
  for (let head = 0; head < queue.length && cursor < values.length; head++) {
    for (const side of ['left', 'right'] as const) {
      if (cursor >= values.length) break;
      const value = values[cursor++];
      if (value !== null) {
        const child = newNode(state, value);
        queue[head][side] = child.id;
        queue.push(child);
      }
    }
  }
  assert(
    values.slice(cursor).every((v) => v === null),
    '层序数组中存在没有父节点的非空节点',
  );
  return state;
}
export function validateTree(state: TreeState) {
  assert(
    Array.isArray(state.nodes) &&
      state.nodes.every(
        (n) =>
          n &&
          typeof n.id === 'string' &&
          isScalar(n.value) &&
          isColor(n.color) &&
          (n.left === null || typeof n.left === 'string') &&
          (n.right === null || typeof n.right === 'string'),
      ),
    '树节点格式无效',
  );
  const nodes = new Map(state.nodes.map((n) => [n.id, n]));
  assert(nodes.size === state.nodes.length, '树节点 ID 重复');
  assert(
    Number.isInteger(state.nextId) &&
      state.nextId >= 0 &&
      state.nodes.every((n) => /^n\d+$/.test(n.id) && Number(n.id.slice(1)) < state.nextId),
    '树节点序号无效',
  );
  const seen = new Set<string>();
  const pending = state.root === null ? [] : [state.root];
  while (pending.length) {
    const id = pending.pop()!;
    assert(!seen.has(id), '二叉树不能包含环或重复子节点');
    seen.add(id);
    const node = nodes.get(id);
    assert(node, '树引用了不存在的节点');
    if (node.left !== null) pending.push(node.left);
    if (node.right !== null) pending.push(node.right);
  }
  assert(seen.size === nodes.size, '树包含游离节点');
  assert(
    Array.isArray(state.pointers) &&
      state.pointers.every(
        (p) =>
          p &&
          typeof p.name === 'string' &&
          p.name.trim() &&
          nodes.has(p.nodeId) &&
          isColor(p.color),
      ) &&
      new Set(state.pointers.map((p) => p.name)).size === state.pointers.length,
    '树指针格式无效',
  );
}
export function reduce(state: TreeState, op: TreeOp, title: string): ReduceResult<TreeState> {
  validateTree(state);
  const next = structuredClone(state);
  let log = '';
  const node = 'id' in op ? next.nodes.find((n) => n.id === op.id) : undefined;
  switch (op.type) {
    case 'validate':
      break;
    case 'root':
      assert(!next.root, '根节点已存在');
      assert(isScalar(op.value), '节点值必须是数字或字符串');
      next.root = newNode(next, op.value).id;
      log = `添加根节点 ${op.value}`;
      break;
    case 'edit':
      assert(node, '节点不存在');
      assert(isScalar(op.value), '节点值必须是数字或字符串');
      node.value = op.value;
      log = `修改节点 ${op.id} = ${op.value}`;
      break;
    case 'add':
      assert(node, '父节点不存在');
      assert(op.side === 'left' || op.side === 'right', '子节点方向无效');
      assert(node[op.side] === null, '该位置已有子节点');
      assert(isScalar(op.value), '节点值必须是数字或字符串');
      node[op.side] = newNode(next, op.value).id;
      log = `为 ${node.value} 添加${op.side === 'left' ? '左' : '右'}子节点 ${op.value}`;
      break;
    case 'delete': {
      assert(node, '节点不存在');
      const nodes = new Map(next.nodes.map((n) => [n.id, n]));
      const removed = new Set<string>();
      const pending = [node.id];
      while (pending.length) {
        const id = pending.pop()!;
        removed.add(id);
        const n = nodes.get(id)!;
        if (n.left) pending.push(n.left);
        if (n.right) pending.push(n.right);
      }
      next.nodes = next.nodes.filter((n) => !removed.has(n.id));
      next.nodes.forEach((n) => {
        if (n.left && removed.has(n.left)) n.left = null;
        if (n.right && removed.has(n.right)) n.right = null;
      });
      if (next.root && removed.has(next.root)) next.root = null;
      next.pointers = next.pointers.filter((p) => !removed.has(p.nodeId));
      log = `删除节点 ${node.value} 及子树（${removed.size} 个节点）`;
      break;
    }
    case 'color':
      assert(node, '节点不存在');
      assert(isColor(op.color), '颜色无效');
      node.color = op.color;
      log = `标注节点 ${node.value}`;
      break;
    case 'pointer': {
      assert(node, '目标节点不存在');
      checkName(op.name);
      assert(isColor(op.color), '颜色无效');
      const p = next.pointers.find((p) => p.name === op.name);
      if (p) {
        p.nodeId = op.id;
        p.color = op.color;
      } else next.pointers.push({ name: op.name, nodeId: op.id, color: op.color });
      log = `指针 ${op.name} → ${node.value}`;
      break;
    }
    case 'removePointer':
      next.pointers = next.pointers.filter((p) => p.name !== op.name);
      log = `删除指针 ${op.name}`;
      break;
    default:
      throw new Error('不支持的二叉树操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
// Iterative inorder layout gives each node its own column, even for deep trees.
export function layoutTree(state: TreeState) {
  const positions = new Map<string, { x: number; y: number }>();
  const nodes = new Map(state.nodes.map((n) => [n.id, n]));
  const pointerCounts = new Map<string, number>();
  for (const pointer of state.pointers) {
    pointerCounts.set(pointer.nodeId, (pointerCounts.get(pointer.nodeId) ?? 0) + 1);
  }
  const maxLabels = Math.max(0, ...pointerCounts.values());
  const rowHeight = Math.max(105, 75 + maxLabels * 15);
  const stack: { id: string; depth: number; visit: boolean }[] = state.root
    ? [{ id: state.root, depth: 0, visit: false }]
    : [];
  let column = 0,
    maxDepth = 0;
  while (stack.length) {
    const task = stack.pop()!;
    const node = nodes.get(task.id)!;
    if (task.visit) {
      positions.set(node.id, { x: 55 + column++ * 90, y: 45 + task.depth * rowHeight });
      maxDepth = Math.max(maxDepth, task.depth);
      continue;
    }
    if (node.right) stack.push({ id: node.right, depth: task.depth + 1, visit: false });
    stack.push({ ...task, visit: true });
    if (node.left) stack.push({ id: node.left, depth: task.depth + 1, visit: false });
  }
  return {
    positions,
    width: Math.max(300, state.nodes.length * 90 + 20),
    height: Math.max(160, maxDepth * rowHeight + 110 + maxLabels * 15),
  };
}
