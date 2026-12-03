import { describe, it, expect } from 'vitest';
import { parseInput, reduce } from './model';
describe('hashmap parser', () => {
  it.each(['{}', ' {"a":1,"b":-2} ', '{"__proto__":3}'])('parses map %s', (raw) =>
    expect(parseInput(raw).mode).toBe('map'),
  );
  it('deduplicates sets while preserving number/string distinction', () => {
    expect(parseInput('[1,1,"1",-2]').entries.map((e) => e.key)).toEqual([1, '1', -2]);
    expect(parseInput('[]').entries).toEqual([]);
  });
  it.each(['', 'x', 'null', '[null]', '{"a":{}}', '[true]'])('rejects %s', (raw) =>
    expect(() => parseInput(raw)).toThrow(/[\u4e00-\u9fff]/),
  );
});
describe('hashmap reducer', () => {
  it('adds, updates, highlights and removes entries without mutating input', () => {
    const initial = parseInput('{"a":1}');
    const before = JSON.stringify(initial);
    let s = reduce(initial, { type: 'set', key: 'a', value: 2 }, 'freq').nextState;
    s = reduce(s, { type: 'set', key: '__proto__', value: 9 }, 'freq').nextState;
    expect(s.recent).toBe('__proto__');
    expect(s.entries).toHaveLength(2);
    s = reduce(s, { type: 'delete', key: 'a' }, 'freq').nextState;
    expect(s.entries[0].key).toBe('__proto__');
    expect(JSON.stringify(initial)).toBe(before);
  });
  it('can keep zero or remove zero, and increments numbers only', () => {
    const initial = parseInput('{"a":1,"b":"x"}');
    const kept = reduce(
      initial,
      { type: 'increment', key: 'a', delta: -1, deleteZero: false },
      'f',
    ).nextState;
    expect(kept.entries[0].value).toBe(0);
    expect(
      reduce(kept, { type: 'increment', key: 'a', delta: 1, deleteZero: false }, 'f').nextState
        .entries[0].value,
    ).toBe(1);
    expect(
      reduce(initial, { type: 'increment', key: 'a', delta: -1, deleteZero: true }, 'f').nextState
        .entries,
    ).toHaveLength(1);
    expect(() =>
      reduce(initial, { type: 'increment', key: 'b', delta: 1, deleteZero: false }, 'f'),
    ).toThrow();
  });
  it('adds unique set values, marks colors and clears', () => {
    let s = parseInput('[1]');
    s = reduce(s, { type: 'set', key: 1, value: 0 }, 's').nextState;
    expect(s.entries).toHaveLength(1);
    s = reduce(s, { type: 'color', key: 1, color: 'purple' }, 's').nextState;
    expect(s.entries[0].color).toBe('purple');
    s = reduce(s, { type: 'clear' }, 's').nextState;
    expect(s.entries).toEqual([]);
  });
});
