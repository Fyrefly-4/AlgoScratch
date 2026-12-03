import { useState, type ReactNode } from 'react';
import { colors, colorNames } from '../core/colors';
import type { HighlightColor } from '../core/types';
export type Scalar = string | number;
export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export const isScalar = (v: unknown): v is Scalar =>
  typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export const isColor = (v: unknown): v is HighlightColor => colors.includes(v as HighlightColor);
export function readJSON(raw: string): unknown {
  assert(raw.trim(), '请输入 JSON 样例');
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('JSON 格式错误，请检查括号、逗号和引号');
  }
}
export function parseScalar(raw: string): Scalar {
  const value = raw.trim();
  assert(value.length, '请输入数字或字符串');
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return value;
  }
  assert(isScalar(parsed), '只支持有限数字或字符串');
  return parsed;
}
export function checkIndex(index: number, length: number, allowEnd = false) {
  assert(
    Number.isInteger(index) && index >= 0 && index < length + (allowEnd ? 1 : 0),
    '下标超出范围',
  );
}
export function checkName(name: string) {
  assert(name.trim().length > 0 && name.length <= 32, '名称不能为空且最多 32 个字符');
}
export const showValue = (value: unknown) =>
  typeof value === 'string' ? value : JSON.stringify(value);
export function ColorPicker({
  value,
  onChange,
  label = '标注颜色',
}: {
  value: HighlightColor;
  onChange: (color: HighlightColor) => void;
  label?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as HighlightColor)}
    >
      {colors.map((color) => (
        <option key={color} value={color}>
          {colorNames[color]}
        </option>
      ))}
    </select>
  );
}
export function ActionForm({
  children,
  onSubmit,
  className = '',
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => void;
  className?: string;
}) {
  const [error, setError] = useState('');
  return (
    <form
      className={`action-form ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        try {
          onSubmit(new FormData(event.currentTarget));
          setError('');
        } catch (e) {
          setError(e instanceof Error ? e.message : '输入无效');
        }
      }}
    >
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
export const field = (data: FormData, name: string) => String(data.get(name) ?? '');
export const numberField = (data: FormData, name: string) => {
  const raw = field(data, name);
  assert(raw.trim(), '请填写下标');
  const n = Number(raw);
  assert(Number.isInteger(n), '下标必须是整数');
  return n;
};
