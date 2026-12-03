import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, checkIndex, checkName, isColor, isScalar, readJSON, type Scalar } from '../shared';
export interface ArrayState {
  items: { value: Scalar; color: HighlightColor }[];
  pointers: { name: string; index: number; color: HighlightColor }[];
  ranges: { start: number | string; end: number | string; color: HighlightColor }[];
}
export type ArrayOp =
  | { type: 'validate' }
  | { type: 'insert'; index: number; value: Scalar }
  | { type: 'edit'; index: number; value: Scalar }
  | { type: 'delete'; index: number }
  | { type: 'color'; index: number; color: HighlightColor }
  | { type: 'pointer'; name: string; index: number; color: HighlightColor }
  | { type: 'move'; name: string; index: number }
  | { type: 'removePointer'; name: string }
  | { type: 'range'; start: number | string; end: number | string; color: HighlightColor }
  | { type: 'removeRange'; index: number };
export const createInitialState = (): ArrayState => ({ items: [], pointers: [], ranges: [] });
export function parseInput(raw: string): ArrayState {
  const values = readJSON(raw);
  assert(
    Array.isArray(values) && values.every(isScalar),
    '数组只支持数字或字符串，例如 [2,7,11,15]',
  );
  return { ...createInitialState(), items: values.map((value) => ({ value, color: 'none' })) };
}
export const resolveRange = (state: ArrayState, point: number | string) =>
  typeof point === 'number' ? point : (state.pointers.find((p) => p.name === point)?.index ?? -1);
function validate(state: ArrayState) {
  assert(
    Array.isArray(state.items) &&
      state.items.every((i) => i && isScalar(i.value) && isColor(i.color)),
    '数组元素格式无效',
  );
  assert(
    Array.isArray(state.pointers) &&
      state.pointers.every(
        (p) =>
          p &&
          typeof p.name === 'string' &&
          p.name.trim() &&
          Number.isInteger(p.index) &&
          p.index >= 0 &&
          p.index < state.items.length &&
          isColor(p.color),
      ),
    '数组指针格式无效',
  );
  assert(new Set(state.pointers.map((p) => p.name)).size === state.pointers.length, '指针名称重复');
  assert(
    Array.isArray(state.ranges) &&
      state.ranges.every(
        (r) =>
          r &&
          isColor(r.color) &&
          [r.start, r.end].every((point) => {
            const index = resolveRange(state, point);
            return Number.isInteger(index) && index >= 0 && index < state.items.length;
          }),
      ),
    '数组区间格式无效',
  );
}
export function reduce(state: ArrayState, op: ArrayOp, title: string): ReduceResult<ArrayState> {
  validate(state);
  const next = structuredClone(state);
  let log = '';
  switch (op.type) {
    case 'validate':
      break;
    case 'insert': {
      checkIndex(op.index, next.items.length, true);
      assert(isScalar(op.value), '元素必须是数字或字符串');
      next.items.splice(op.index, 0, { value: op.value, color: 'none' });
      next.pointers.forEach((p) => {
        if (p.index >= op.index) p.index++;
      });
      next.ranges.forEach((r) => {
        if (typeof r.start === 'number' && r.start >= op.index) r.start++;
        if (typeof r.end === 'number' && r.end >= op.index) r.end++;
      });
      log = `插入 [${op.index}] = ${op.value}`;
      break;
    }
    case 'edit':
      checkIndex(op.index, next.items.length);
      assert(isScalar(op.value), '元素必须是数字或字符串');
      next.items[op.index].value = op.value;
      log = `修改 [${op.index}] = ${op.value}`;
      break;
    case 'delete': {
      checkIndex(op.index, next.items.length);
      next.items.splice(op.index, 1);
      if (!next.items.length) {
        next.pointers = [];
        next.ranges = [];
      } else {
        next.pointers.forEach((p) => {
          p.index = Math.min(
            p.index >= op.index ? Math.max(0, p.index - 1) : p.index,
            next.items.length - 1,
          );
        });
        next.ranges.forEach((r) => {
          for (const key of ['start', 'end'] as const) {
            const value = r[key];
            if (typeof value === 'number')
              r[key] = Math.min(
                value >= op.index ? Math.max(0, value - 1) : value,
                next.items.length - 1,
              );
          }
        });
      }
      log = `删除 [${op.index}]`;
      break;
    }
    case 'color':
      checkIndex(op.index, next.items.length);
      assert(isColor(op.color), '颜色无效');
      next.items[op.index].color = op.color;
      log = `标注 [${op.index}] 为 ${op.color}`;
      break;
    case 'pointer':
      checkName(op.name);
      checkIndex(op.index, next.items.length);
      assert(isColor(op.color), '颜色无效');
      assert(!next.pointers.some((p) => p.name === op.name), '指针名称已存在');
      next.pointers.push({ name: op.name, index: op.index, color: op.color });
      log = `添加指针 ${op.name} → ${op.index}`;
      break;
    case 'move': {
      checkIndex(op.index, next.items.length);
      const p = next.pointers.find((p) => p.name === op.name);
      assert(p, '指针不存在');
      p.index = op.index;
      log = `移动指针 ${op.name} → ${op.index}`;
      break;
    }
    case 'removePointer':
      next.pointers = next.pointers.filter((p) => p.name !== op.name);
      next.ranges = next.ranges.filter((r) => r.start !== op.name && r.end !== op.name);
      log = `移除指针 ${op.name} 及其绑定区间`;
      break;
    case 'range':
      checkIndex(resolveRange(next, op.start), next.items.length);
      checkIndex(resolveRange(next, op.end), next.items.length);
      assert(isColor(op.color), '颜色无效');
      next.ranges.push({ start: op.start, end: op.end, color: op.color });
      log = `添加区间 [${op.start}, ${op.end}]`;
      break;
    case 'removeRange':
      checkIndex(op.index, next.ranges.length);
      next.ranges.splice(op.index, 1);
      log = '移除区间';
      break;
    default:
      throw new Error('不支持的数组操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
