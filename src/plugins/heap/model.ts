import type { MultiStepReduceResult, ReduceResult } from '../../core/types';
import { assert, isRecord, readJSON } from '../shared';
export interface HeapState {
  values: number[];
  mode: 'min' | 'max';
  active: number[];
}
export type HeapOp =
  | { type: 'validate' | 'pop' | 'heapify' }
  | { type: 'push'; value: number }
  | { type: 'mode'; mode: 'min' | 'max' };
export const createInitialState = (): HeapState => ({ values: [], mode: 'min', active: [] });
export function validateHeap(s: HeapState) {
  assert(
    Array.isArray(s.values) && s.values.every((v) => typeof v === 'number' && Number.isFinite(v)),
    '堆只支持有限数字',
  );
  assert(s.mode === 'min' || s.mode === 'max', '堆模式无效');
  assert(
    Array.isArray(s.active) &&
      s.active.every((i) => Number.isInteger(i) && i >= 0 && i < s.values.length),
    '堆高亮下标无效',
  );
}
export function parseInput(raw: string): HeapState {
  const data = readJSON(raw);
  const values = isRecord(data) ? data.values : data;
  const mode = isRecord(data) ? (data.mode ?? 'min') : 'min';
  assert(
    Array.isArray(values) && values.every((v) => typeof v === 'number' && Number.isFinite(v)),
    '堆请输入数字数组，或 {"values":[3,2,1],"heapify":false,"mode":"min"}',
  );
  assert(mode === 'min' || mode === 'max', '堆模式应为 min 或 max');
  if (isRecord(data))
    assert(data.heapify === undefined || typeof data.heapify === 'boolean', 'heapify 必须为布尔值');
  const s: HeapState = { values, mode, active: [] };
  return isRecord(data) && data.heapify === false
    ? s
    : reduce(s, { type: 'heapify' }, '').steps.at(-1)!.nextState;
}
export function reduce(
  state: HeapState,
  op: HeapOp,
  title: string,
): MultiStepReduceResult<HeapState> {
  validateHeap(state);
  const s = structuredClone(state);
  const steps: ReduceResult<HeapState>[] = [];
  const record = (log: string, active: number[] = []) => {
    s.active = active;
    steps.push({ nextState: structuredClone(s), log: `[${title}] ${log}` });
  };
  const better = (a: number, b: number) =>
    s.mode === 'min' ? s.values[a] < s.values[b] : s.values[a] > s.values[b];
  const swap = (a: number, b: number) => {
    [s.values[a], s.values[b]] = [s.values[b], s.values[a]];
    record(`交换下标 ${a} ↔ ${b}`, [a, b]);
  };
  const down = (start: number) => {
    let i = start;
    while (i * 2 + 1 < s.values.length) {
      let best = i * 2 + 1;
      if (best + 1 < s.values.length) {
        record(`比较子节点 ${best} 与 ${best + 1}`, [best, best + 1]);
        if (better(best + 1, best)) best++;
      }
      record(`比较父子 ${i} 与 ${best}`, [i, best]);
      if (!better(best, i)) break;
      swap(i, best);
      i = best;
    }
  };
  const heapify = () => {
    for (let i = Math.floor(s.values.length / 2) - 1; i >= 0; i--) down(i);
    record(`完成 ${s.mode === 'min' ? '小' : '大'}顶堆 heapify`);
  };
  switch (op.type) {
    case 'validate':
      return { steps: [] };
    case 'mode':
      assert(op.mode === 'min' || op.mode === 'max', '堆模式无效');
      s.mode = op.mode;
      record('切换堆模式');
      heapify();
      break;
    case 'heapify':
      heapify();
      break;
    case 'push': {
      assert(typeof op.value === 'number' && Number.isFinite(op.value), '请输入有限数字');
      if (s.values.some((_, i) => i > 0 && better(i, Math.floor((i - 1) / 2)))) heapify();
      s.values.push(op.value);
      let i = s.values.length - 1;
      record(`插入末尾 ${op.value}`, [i]);
      while (i > 0) {
        const p = Math.floor((i - 1) / 2);
        record(`比较父子 ${p} 与 ${i}`, [p, i]);
        if (!better(i, p)) break;
        swap(i, p);
        i = p;
      }
      break;
    }
    case 'pop':
      assert(s.values.length, '堆为空，无法 Pop');
      if (s.values.some((_, i) => i > 0 && better(i, Math.floor((i - 1) / 2)))) heapify();
      if (s.values.length > 1) swap(0, s.values.length - 1);
      {
        const removed = s.values.pop();
        record(`移除末尾（原堆顶）${removed}`);
      }
      down(0);
      break;
    default:
      throw new Error('不支持的堆操作');
  }
  return { steps };
}
