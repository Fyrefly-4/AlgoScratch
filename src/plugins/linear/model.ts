import type { HighlightColor, ReduceResult } from '../../core/types';
import {
  assert,
  checkIndex,
  isColor,
  isScalar,
  parseScalar,
  readJSON,
  type Scalar,
} from '../shared';
export type LinearValue = Scalar | [Scalar, Scalar];
export type LinearMode = 'stack' | 'queue' | 'deque';
export interface LinearState {
  mode: LinearMode;
  items: { value: LinearValue; color: HighlightColor }[];
  recent: number | null;
}
export type LinearOp =
  | { type: 'validate' }
  | { type: 'mode'; mode: LinearMode }
  | { type: 'pushFront' | 'pushBack'; value: LinearValue }
  | { type: 'popFront' | 'popBack' | 'clear' }
  | { type: 'color'; index: number; color: HighlightColor };
const validValue = (v: unknown): v is LinearValue =>
  isScalar(v) || (Array.isArray(v) && v.length === 2 && v.every(isScalar));
export const createInitialState = (): LinearState => ({ mode: 'stack', items: [], recent: null });
export function parseInput(raw: string): LinearState {
  const values = readJSON(raw);
  assert(
    Array.isArray(values) && values.every(validValue),
    '请输入简单值数组或二元组数组，例如 [[0,73],[1,74]]',
  );
  return { ...createInitialState(), items: values.map((value) => ({ value, color: 'none' })) };
}
export function parseLinearValue(raw: string): LinearValue {
  if (raw.trim().startsWith('[')) {
    const value = readJSON(raw);
    assert(validValue(value), '二元组必须恰好包含两个数字或字符串');
    return value;
  }
  if (raw.includes(':') && !raw.trim().startsWith('"')) {
    const parts = raw.split(':');
    assert(parts.length === 2, '二元组格式为 idx:val');
    return [parseScalar(parts[0]), parseScalar(parts[1])];
  }
  return parseScalar(raw);
}
export function reduce(state: LinearState, op: LinearOp, title: string): ReduceResult<LinearState> {
  assert(
    ['stack', 'queue', 'deque'].includes(state.mode) &&
      Array.isArray(state.items) &&
      state.items.every((i) => i && validValue(i.value) && isColor(i.color)) &&
      (state.recent === null ||
        (Number.isInteger(state.recent) && state.recent >= 0 && state.recent < state.items.length)),
    '线性结构状态格式无效',
  );
  const next = structuredClone(state);
  let log = '';
  switch (op.type) {
    case 'validate':
      break;
    case 'mode':
      assert(['stack', 'queue', 'deque'].includes(op.mode), '模式无效');
      next.mode = op.mode;
      log = `切换 ${op.mode}`;
      break;
    case 'pushFront':
    case 'pushBack': {
      assert(validValue(op.value), '只支持简单值或二元组');
      assert(op.type === 'pushBack' || next.mode === 'deque', '当前模式不支持头部插入');
      const item = { value: op.value, color: 'none' as const };
      if (op.type === 'pushFront') next.items.unshift(item);
      else next.items.push(item);
      next.recent = op.type === 'pushFront' ? 0 : next.items.length - 1;
      log = `${next.mode === 'queue' ? 'Enqueue' : op.type} ${JSON.stringify(op.value)}`;
      break;
    }
    case 'popFront':
    case 'popBack': {
      assert(next.items.length, '结构为空，无法弹出');
      assert(
        next.mode === 'deque' ||
          (next.mode === 'queue' ? op.type === 'popFront' : op.type === 'popBack'),
        '当前模式不支持该端弹出',
      );
      const item = op.type === 'popFront' ? next.items.shift() : next.items.pop();
      next.recent = null;
      log = `${next.mode === 'queue' ? 'Dequeue' : op.type} ${JSON.stringify(item?.value)}`;
      break;
    }
    case 'clear':
      next.items = [];
      next.recent = null;
      log = 'Clear 清空';
      break;
    case 'color':
      checkIndex(op.index, next.items.length);
      assert(isColor(op.color), '颜色无效');
      next.items[op.index].color = op.color;
      log = `标注元素 ${op.index}`;
      break;
    default:
      throw new Error('不支持的线性结构操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
