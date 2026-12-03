import { describe, it, expect } from 'vitest';
import { parseInput, parseLinearValue, reduce } from './model';
describe('linear parser', () => {
  it.each(['[]', ' [-1,2,"a"] ', '[[0,73],[1,74]]'])('accepts %s', (raw) =>
    expect(parseInput(raw).items.length).toBe(JSON.parse(raw).length),
  );
  it.each(['', 'bad', '{}', '[null]', '[[1]]', '[[1,2,3]]'])('rejects %s', (raw) =>
    expect(() => parseInput(raw)).toThrow(/[\u4e00-\u9fff]/),
  );
  it('parses manual tuples', () => {
    expect(parseLinearValue('0:73')).toEqual([0, 73]);
    expect(parseLinearValue('[-1,74]')).toEqual([-1, 74]);
    expect(() => parseLinearValue('a:b:c')).toThrow();
  });
});
describe('linear reducer', () => {
  it('implements LIFO and highlights latest insertion immutably', () => {
    const initial = parseInput('[1,2]');
    const before = JSON.stringify(initial);
    let s = reduce(initial, { type: 'pushBack', value: [0, 73] }, 's').nextState;
    expect(s.recent).toBe(2);
    s = reduce(s, { type: 'popBack' }, 's').nextState;
    expect(s.items.map((i) => i.value)).toEqual([1, 2]);
    expect(JSON.stringify(initial)).toBe(before);
  });
  it('implements FIFO', () => {
    let s = reduce(parseInput('[1,2]'), { type: 'mode', mode: 'queue' }, 'q').nextState;
    s = reduce(s, { type: 'pushBack', value: 3 }, 'q').nextState;
    s = reduce(s, { type: 'popFront' }, 'q').nextState;
    expect(s.items.map((i) => i.value)).toEqual([2, 3]);
    expect(() => reduce(s, { type: 'popBack' }, 'q')).toThrow();
  });
  it('implements all deque ends, marking and clear', () => {
    let s = reduce(parseInput('[2]'), { type: 'mode', mode: 'deque' }, 'q').nextState;
    s = reduce(s, { type: 'pushFront', value: 1 }, 'q').nextState;
    s = reduce(s, { type: 'pushBack', value: 3 }, 'q').nextState;
    s = reduce(s, { type: 'color', index: 1, color: 'amber' }, 'q').nextState;
    s = reduce(s, { type: 'popFront' }, 'q').nextState;
    s = reduce(s, { type: 'popBack' }, 'q').nextState;
    expect(s.items).toEqual([{ value: 2, color: 'amber' }]);
    s = reduce(s, { type: 'clear' }, 'q').nextState;
    expect(s.items).toEqual([]);
    expect(() => reduce(s, { type: 'popFront' }, 'q')).toThrow('为空');
  });
});
