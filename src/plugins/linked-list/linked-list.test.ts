import { describe, expect, it } from 'vitest';
import { parseInput, reduce, validateList } from './model';
describe('linked-list', () => {
  it('parses arrays, whitespace, negative values and empty input', () => {
    expect(parseInput(' [1,2,3,4,5] ').nodes.map((n) => n.next)).toEqual([
      'n1',
      'n2',
      'n3',
      'n4',
      null,
    ]);
    expect(parseInput('[-1,"a"]').nodes[0].value).toBe(-1);
    expect(parseInput('[]').head).toBeNull();
    for (const raw of ['', 'bad', '{}', '[null]', '[true]'])
      expect(() => parseInput(raw)).toThrow(/[\u4e00-\u9fff]/);
  });
  it('reconnects across nodes, self-loops, cycles and null without traversing forever', () => {
    const original = parseInput('[1,2,3]');
    let s = reduce(original, { type: 'connect', id: 'n2', target: 'n0' }, 'list').nextState;
    s = reduce(s, { type: 'pointer', name: 'slow', id: 'n0' }, '').nextState;
    s = reduce(s, { type: 'pointer', name: 'fast', id: 'n1' }, '').nextState;
    for (let i = 0; i < 4; i++) s = reduce(s, { type: 'advance', name: 'slow' }, '').nextState;
    expect(s.pointers[0].id).toBe('n1');
    expect(s.pointers[1].id).toBe('n1');
    s = reduce(s, { type: 'connect', id: 'n0', target: 'n0' }, '').nextState;
    expect(() => validateList(s)).not.toThrow();
    s = reduce(s, { type: 'connect', id: 'n0', target: null }, '').nextState;
    expect(s.nodes[0].next).toBeNull();
    expect(original).toEqual(parseInput('[1,2,3]'));
  });
  it('toggles dummy and edits, colors, deletes detached nodes and repairs references', () => {
    let s = parseInput('[1,2]');
    s = reduce(s, { type: 'dummy' }, '').nextState;
    expect(s.nodes.find((n) => n.id === s.dummy)?.next).toBe('n0');
    s = reduce(s, { type: 'dummy' }, '').nextState;
    expect(s.nodes).toHaveLength(2);
    s = reduce(s, { type: 'add', value: 8 }, '').nextState;
    expect(s.nodes.at(-1)?.next).toBeNull();
    s = reduce(s, { type: 'edit', id: 'n1', value: 9 }, '').nextState;
    s = reduce(s, { type: 'color', id: 'n1', color: 'green' }, '').nextState;
    expect(s.nodes[1]).toMatchObject({ value: 9, color: 'green' });
    s = reduce(s, { type: 'pointer', name: 'curr', id: 'n1' }, '').nextState;
    s = reduce(s, { type: 'delete', id: 'n1' }, '').nextState;
    expect(s.nodes[0].next).toBeNull();
    expect(s.pointers[0].id).toBeNull();
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    expect(() => reduce(s, { type: 'connect', id: 'n0', target: 'missing' }, '')).toThrow();
    expect(() => validateList({ ...s, nextId: 0 })).toThrow();
  });
});
