import { describe, expect, it } from 'vitest';
import { parseInput, reduce, resolveRange, type ArrayOp } from './model';
describe('array parser', () => {
  it.each([' [2, 7, 11, 15] ', '["a","b","c"]', '[]', '[-2,0,1.5]'])('accepts %s', (raw) =>
    expect(parseInput(raw).items.length).toBe(JSON.parse(raw).length),
  );
  it.each(['', 'bad', '{}', '[null]', '[true]', '[[1]]', '[1e999]'])(
    'rejects %s in Chinese',
    (raw) => expect(() => parseInput(raw)).toThrow(/[\u4e00-\u9fff]/),
  );
});
describe('array reducer', () => {
  it('inserts, edits, colors and deletes without mutating input', () => {
    const state = parseInput('[2,7]');
    const before = JSON.stringify(state);
    let next = reduce(state, { type: 'insert', index: 1, value: 3 }, 'nums').nextState;
    next = reduce(next, { type: 'edit', index: 0, value: 'x' }, 'nums').nextState;
    next = reduce(next, { type: 'color', index: 0, color: 'red' }, 'nums').nextState;
    next = reduce(next, { type: 'delete', index: 2 }, 'nums').nextState;
    expect(next.items).toEqual([
      { value: 'x', color: 'red' },
      { value: 3, color: 'none' },
    ]);
    expect(JSON.stringify(state)).toBe(before);
  });
  it('moves pointers and resolves live ranges, cleans removed bindings', () => {
    let state = parseInput('[1,2,3]');
    const ops: ArrayOp[] = [
      { type: 'pointer', name: 'l', index: 0, color: 'blue' },
      { type: 'pointer', name: 'r', index: 2, color: 'red' },
      { type: 'range', start: 'l', end: 'r', color: 'green' },
      { type: 'move', name: 'l', index: 1 },
    ];
    for (const op of ops) state = reduce(state, op, 'nums').nextState;
    expect(resolveRange(state, state.ranges[0].start)).toBe(1);
    state = reduce(state, { type: 'removePointer', name: 'l' }, 'nums').nextState;
    expect(state.ranges).toEqual([]);
  });
  it('keeps pointers and fixed ranges in bounds after insert/delete and clears empty array annotations', () => {
    let s = parseInput('[1]');
    s = reduce(s, { type: 'pointer', name: 'i', index: 0, color: 'blue' }, 'a').nextState;
    s = reduce(s, { type: 'range', start: 0, end: 0, color: 'green' }, 'a').nextState;
    s = reduce(s, { type: 'insert', index: 0, value: 2 }, 'a').nextState;
    expect(s.pointers[0].index).toBe(1);
    expect(s.ranges[0].end).toBe(1);
    s = reduce(s, { type: 'delete', index: 1 }, 'a').nextState;
    expect(s.pointers[0].index).toBe(0);
    s = reduce(s, { type: 'delete', index: 0 }, 'a').nextState;
    expect(s.pointers).toEqual([]);
    expect(s.ranges).toEqual([]);
  });
  it('rejects invalid operations and duplicate pointer names', () => {
    let s = parseInput('[1]');
    expect(() => reduce(s, { type: 'delete', index: 1 }, 'a')).toThrow('下标');
    s = reduce(s, { type: 'pointer', name: 'i', index: 0, color: 'blue' }, 'a').nextState;
    expect(() => reduce(s, { type: 'pointer', name: 'i', index: 0, color: 'blue' }, 'a')).toThrow(
      '已存在',
    );
    expect(() =>
      reduce(s, { type: 'range', start: 'missing', end: 0, color: 'blue' }, 'a'),
    ).toThrow();
  });
});
