import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, isColor, isRecord, isScalar, readJSON, type Scalar } from '../shared';
export interface HashState {
  mode: 'map' | 'set';
  entries: { key: Scalar; value: Scalar; color: HighlightColor }[];
  recent: Scalar | null;
}
export type HashOp =
  | { type: 'validate' }
  | { type: 'mode'; mode: 'map' | 'set' }
  | { type: 'set'; key: Scalar; value: Scalar }
  | { type: 'delete'; key: Scalar }
  | { type: 'clear' }
  | { type: 'increment'; key: Scalar; delta: 1 | -1; deleteZero: boolean }
  | { type: 'color'; key: Scalar; color: HighlightColor };
export const createInitialState = (): HashState => ({ mode: 'map', entries: [], recent: null });
export function parseInput(raw: string): HashState {
  const data = readJSON(raw);
  if (Array.isArray(data)) {
    assert(data.every(isScalar), '集合仅支持数字或字符串');
    return {
      mode: 'set',
      entries: [...new Set(data)].map((key) => ({ key, value: key, color: 'none' })),
      recent: null,
    };
  }
  assert(
    isRecord(data) && Object.values(data).every(isScalar),
    'Map 请输入值为数字或字符串的 JSON 对象，Set 请输入数组',
  );
  return {
    ...createInitialState(),
    entries: Object.entries(data).map(([key, value]) => ({
      key,
      value: value as Scalar,
      color: 'none',
    })),
  };
}
export function reduce(state: HashState, op: HashOp, title: string): ReduceResult<HashState> {
  assert(
    ['map', 'set'].includes(state.mode) &&
      Array.isArray(state.entries) &&
      state.entries.every(
        (e) =>
          e &&
          isScalar(e.key) &&
          isScalar(e.value) &&
          isColor(e.color) &&
          (state.mode === 'set' || typeof e.key === 'string'),
      ) &&
      (state.recent === null || isScalar(state.recent)),
    '哈希表状态格式无效',
  );
  assert(
    new Set(state.entries.map((e) => e.key)).size === state.entries.length,
    '哈希表包含重复键',
  );
  const next = structuredClone(state);
  let log = '';
  const key = 'key' in op ? (next.mode === 'map' ? String(op.key) : op.key) : '';
  const entry = next.entries.find((e) => e.key === key);
  switch (op.type) {
    case 'validate':
      break;
    case 'mode':
      assert(['map', 'set'].includes(op.mode), '模式无效');
      next.mode = op.mode;
      next.entries = [];
      next.recent = null;
      log = `切换 ${op.mode} 并清空（可撤销）`;
      break;
    case 'set':
      assert(isScalar(op.key) && isScalar(op.value), '键和值必须是数字或字符串');
      if (entry) entry.value = next.mode === 'set' ? key : op.value;
      else next.entries.push({ key, value: next.mode === 'set' ? key : op.value, color: 'none' });
      next.recent = key;
      log = `${next.mode === 'map' ? 'Set' : 'Add'} ${JSON.stringify(key)}${next.mode === 'map' ? ` = ${JSON.stringify(op.value)}` : ''}`;
      break;
    case 'delete':
      assert(entry, '键不存在');
      next.entries = next.entries.filter((e) => e.key !== key);
      next.recent = null;
      log = `Delete ${JSON.stringify(key)}`;
      break;
    case 'clear':
      next.entries = [];
      next.recent = null;
      log = 'Clear 清空';
      break;
    case 'increment':
      assert(
        next.mode === 'map' && entry && typeof entry.value === 'number',
        '仅 Map 的数值条目支持频次操作',
      );
      assert(op.delta === 1 || op.delta === -1, '频次变化必须为 +1 或 -1');
      entry.value += op.delta;
      assert(Number.isFinite(entry.value), '数值超出范围');
      if (entry.value === 0 && op.deleteZero) {
        next.entries = next.entries.filter((e) => e.key !== key);
        next.recent = null;
      } else next.recent = key;
      log = `${JSON.stringify(key)} ${op.delta === 1 ? '+1' : '-1'}${entry.value === 0 && op.deleteZero ? ' 并删除零频次条目' : ''}`;
      break;
    case 'color':
      assert(entry, '键不存在');
      assert(isColor(op.color), '颜色无效');
      entry.color = op.color;
      log = `标注 ${JSON.stringify(key)}`;
      break;
    default:
      throw new Error('不支持的哈希表操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
