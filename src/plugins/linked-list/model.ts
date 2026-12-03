import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, checkName, isColor, isScalar, readJSON, type Scalar } from '../shared';

export interface ListNode {
  id: string;
  value: Scalar;
  next: string | null;
  color: HighlightColor;
}
export interface ListState {
  nodes: ListNode[];
  head: string | null;
  dummy: string | null;
  nextId: number;
  pointers: { name: string; id: string | null }[];
}
export type ListOp =
  | { type: 'validate' | 'dummy' }
  | { type: 'add'; value: Scalar }
  | { type: 'edit'; id: string; value: Scalar }
  | { type: 'delete'; id: string }
  | { type: 'color'; id: string; color: HighlightColor }
  | { type: 'connect'; id: string; target: string | null }
  | { type: 'pointer'; name: string; id: string | null }
  | { type: 'advance' | 'removePointer'; name: string };
export const createInitialState = (): ListState => ({
  nodes: [],
  head: null,
  dummy: null,
  nextId: 0,
  pointers: [],
});
function add(state: ListState, value: Scalar) {
  const node: ListNode = { id: `n${state.nextId++}`, value, next: null, color: 'none' };
  state.nodes.push(node);
  return node;
}
export function parseInput(raw: string): ListState {
  const values = readJSON(raw);
  assert(Array.isArray(values) && values.every(isScalar), '链表请输入数字或字符串数组');
  const state = createInitialState();
  values.forEach((v) => add(state, v));
  state.nodes.forEach((n, i) => {
    n.next = state.nodes[i + 1]?.id ?? null;
  });
  state.head = state.nodes[0]?.id ?? null;
  return state;
}
export function validateList(state: ListState) {
  assert(
    Array.isArray(state.nodes) &&
      state.nodes.every(
        (n) => n && typeof n.id === 'string' && isScalar(n.value) && isColor(n.color),
      ),
    '链表节点格式无效',
  );
  const ids = new Set(state.nodes.map((n) => n.id));
  const ref = (id: unknown) => id === null || (typeof id === 'string' && ids.has(id));
  assert(
    ids.size === state.nodes.length &&
      state.nodes.every((n) => ref(n.next)) &&
      ref(state.head) &&
      ref(state.dummy),
    '链表引用无效或节点重复',
  );
  assert(
    Number.isInteger(state.nextId) &&
      state.nextId >= 0 &&
      state.nodes.every((n) => /^n\d+$/.test(n.id) && Number(n.id.slice(1)) < state.nextId),
    '链表节点序号无效',
  );
  assert(
    Array.isArray(state.pointers) &&
      state.pointers.every(
        (p) => p && typeof p.name === 'string' && p.name.trim() && p.name.length <= 32 && ref(p.id),
      ) &&
      new Set(state.pointers.map((p) => p.name)).size === state.pointers.length,
    '链表指针无效',
  );
}
export function reduce(state: ListState, op: ListOp, title: string): ReduceResult<ListState> {
  validateList(state);
  const next = structuredClone(state);
  const node = 'id' in op ? next.nodes.find((n) => n.id === op.id) : undefined;
  const ref = (id: string | null) =>
    assert(id === null || next.nodes.some((n) => n.id === id), '目标节点不存在');
  const remove = (id: string) => {
    next.nodes = next.nodes.filter((n) => n.id !== id);
    next.nodes.forEach((n) => {
      if (n.next === id) n.next = null;
    });
    next.pointers.forEach((p) => {
      if (p.id === id) p.id = null;
    });
    if (next.head === id) next.head = null;
    if (next.dummy === id) next.dummy = null;
  };
  let log = '';
  switch (op.type) {
    case 'validate':
      break;
    case 'dummy':
      if (next.dummy) remove(next.dummy);
      else {
        const n = add(next, 'dummy');
        n.next = next.head;
        next.dummy = n.id;
      }
      log = '切换 dummy 虚拟头节点';
      break;
    case 'add':
      assert(isScalar(op.value), '节点值必须是数字或字符串');
      add(next, op.value);
      log = `新建游离节点 ${op.value}`;
      break;
    case 'edit':
      assert(node && isScalar(op.value), '节点或值无效');
      node.value = op.value;
      log = `修改 ${node.id} = ${op.value}`;
      break;
    case 'delete':
      assert(node, '节点不存在');
      remove(node.id);
      log = `删除 ${node.id}，入边及指针置 null`;
      break;
    case 'color':
      assert(node && isColor(op.color), '节点或颜色无效');
      node.color = op.color;
      log = `标注 ${node.id}`;
      break;
    case 'connect':
      assert(node, '节点不存在');
      ref(op.target);
      node.next = op.target;
      log = `${node.id}.next → ${op.target ?? 'null'}`;
      break;
    case 'pointer': {
      checkName(op.name);
      ref(op.id);
      const p = next.pointers.find((p) => p.name === op.name);
      if (p) p.id = op.id;
      else next.pointers.push({ name: op.name, id: op.id });
      log = `${op.name} → ${op.id ?? 'null'}`;
      break;
    }
    case 'advance': {
      const p = next.pointers.find((p) => p.name === op.name);
      assert(p, '指针不存在');
      p.id = next.nodes.find((n) => n.id === p.id)?.next ?? null;
      log = `${op.name} 沿 next → ${p.id ?? 'null'}`;
      break;
    }
    case 'removePointer':
      next.pointers = next.pointers.filter((p) => p.name !== op.name);
      log = `删除指针 ${op.name}`;
      break;
    default:
      throw new Error('不支持的链表操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
