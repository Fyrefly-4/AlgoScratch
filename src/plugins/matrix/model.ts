import type { HighlightColor, ReduceResult } from '../../core/types';
import { assert, checkIndex, checkName, isColor, isScalar, readJSON } from '../shared';
// Infinity is a symbolic string so workspace JSON round-trips without becoming null.
export type CellValue = string | number | boolean | null;
export type Position = [number, number];
export interface MatrixState {
  cells: { value: CellValue; color: HighlightColor }[][];
  columns: number;
  pointers: { name: string; axis: 'row' | 'column'; index: number }[];
  arrows: { from: Position; to: Position }[];
}
export type MatrixOp =
  | { type: 'validate' }
  | { type: 'create'; rows: number; columns: number; value: CellValue }
  | { type: 'edit'; at: Position; value: CellValue }
  | { type: 'color'; at: Position; color: HighlightColor }
  | { type: 'pointer'; name: string; axis: 'row' | 'column'; index: number }
  | { type: 'removePointer'; name: string }
  | { type: 'arrow'; from: Position; to: Position }
  | { type: 'clearArrows'; to: Position };
const isValue = (v: unknown): v is CellValue => v === null || typeof v === 'boolean' || isScalar(v);
export function parseCell(raw: string): CellValue {
  assert(raw.trim(), '请输入单元格值');
  if (raw.trim() === 'Infinity' || raw.trim() === '-Infinity') return raw.trim();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return raw.trim();
  }
  assert(isValue(value), '单元格仅支持数字、字符串、布尔值或 null');
  return value;
}
export const createInitialState = (): MatrixState => ({
  cells: [],
  columns: 0,
  pointers: [],
  arrows: [],
});
export function parseInput(raw: string): MatrixState {
  const rows = readJSON(raw);
  assert(
    Array.isArray(rows) && rows.every((r) => Array.isArray(r) && r.every(isValue)),
    '矩阵请输入二维数组',
  );
  const columns = rows[0]?.length ?? 0;
  assert(
    rows.every((r) => r.length === columns),
    '矩阵每行列数必须相同',
  );
  const s = {
    ...createInitialState(),
    columns,
    cells: rows.map((row) => row.map((value: CellValue) => ({ value, color: 'none' as const }))),
  };
  validateMatrix(s);
  return s;
}
function position(s: MatrixState, p: Position) {
  assert(Array.isArray(p) && p.length === 2, '单元格坐标无效');
  checkIndex(p[0], s.cells.length);
  checkIndex(p[1], s.columns);
}
export const samePosition = (a: Position, b: Position) => a[0] === b[0] && a[1] === b[1];
export function validateMatrix(s: MatrixState) {
  assert(
    Number.isInteger(s.columns) &&
      s.columns >= 0 &&
      s.columns <= 100 &&
      Array.isArray(s.cells) &&
      s.cells.length <= 100 &&
      s.cells.every(
        (r) =>
          Array.isArray(r) &&
          r.length === s.columns &&
          r.every((c) => c && isValue(c.value) && isColor(c.color)),
      ),
    '矩阵格式无效（最多 100 × 100）',
  );
  assert(
    Array.isArray(s.pointers) &&
      s.pointers.every(
        (p) =>
          p &&
          typeof p.name === 'string' &&
          p.name.trim() &&
          p.name.length <= 32 &&
          (p.axis === 'row' || p.axis === 'column') &&
          Number.isInteger(p.index) &&
          p.index >= 0 &&
          p.index < (p.axis === 'row' ? s.cells.length : s.columns),
      ) &&
      new Set(s.pointers.map((p) => p.name)).size === s.pointers.length,
    '矩阵指针无效',
  );
  assert(Array.isArray(s.arrows), '状态转移箭头无效');
  s.arrows.forEach((a) => {
    assert(a, '状态转移箭头无效');
    position(s, a.from);
    position(s, a.to);
    assert(!samePosition(a.from, a.to), '来源和目标不能相同');
  });
  assert(
    new Set(s.arrows.map((a) => JSON.stringify(a))).size === s.arrows.length,
    '状态转移箭头重复',
  );
}
export function reduce(state: MatrixState, op: MatrixOp, title: string): ReduceResult<MatrixState> {
  validateMatrix(state);
  let next = structuredClone(state);
  let log = '';
  switch (op.type) {
    case 'validate':
      break;
    case 'create':
      assert(
        Number.isInteger(op.rows) &&
          op.rows >= 0 &&
          op.rows <= 100 &&
          Number.isInteger(op.columns) &&
          op.columns >= 0 &&
          op.columns <= 100,
        '行列数应为 0 至 100 的整数',
      );
      assert(isValue(op.value), '初始值无效，请用 Infinity 文本表示无穷大');
      next = {
        ...createInitialState(),
        columns: op.columns,
        cells: Array.from({ length: op.rows }, () =>
          Array.from({ length: op.columns }, () => ({ value: op.value, color: 'none' })),
        ),
      };
      log = `创建 ${op.rows} × ${op.columns} 矩阵`;
      break;
    case 'edit':
      position(next, op.at);
      assert(isValue(op.value), '单元格值无效');
      next.cells[op.at[0]][op.at[1]].value = op.value;
      log = `修改 (${op.at}) = ${op.value}`;
      break;
    case 'color':
      position(next, op.at);
      assert(isColor(op.color), '颜色无效');
      next.cells[op.at[0]][op.at[1]].color = op.color;
      log = `标注 (${op.at})`;
      break;
    case 'pointer': {
      checkName(op.name);
      assert(op.axis === 'row' || op.axis === 'column', '指针方向无效');
      checkIndex(op.index, op.axis === 'row' ? next.cells.length : next.columns);
      next.pointers = next.pointers.filter((p) => p.name !== op.name);
      next.pointers.push({ name: op.name, axis: op.axis, index: op.index });
      log = `指针 ${op.name} → ${op.axis === 'row' ? '行' : '列'} ${op.index}`;
      break;
    }
    case 'removePointer':
      next.pointers = next.pointers.filter((p) => p.name !== op.name);
      log = `删除指针 ${op.name}`;
      break;
    case 'arrow': {
      position(next, op.from);
      position(next, op.to);
      assert(!samePosition(op.from, op.to), '来源和目标不能相同');
      const exists = next.arrows.some(
        (a) => samePosition(a.from, op.from) && samePosition(a.to, op.to),
      );
      if (exists)
        next.arrows = next.arrows.filter(
          (a) => !(samePosition(a.from, op.from) && samePosition(a.to, op.to)),
        );
      else next.arrows.push({ from: [...op.from], to: [...op.to] });
      log = `${exists ? '移除' : '添加'}转移 (${op.from}) → (${op.to})`;
      break;
    }
    case 'clearArrows':
      position(next, op.to);
      next.arrows = next.arrows.filter((a) => !samePosition(a.to, op.to));
      log = `清除 (${op.to}) 的来源箭头`;
      break;
    default:
      throw new Error('不支持的矩阵操作');
  }
  return { nextState: next, log: `[${title}] ${log}` };
}
