import { describe, it, expect } from 'vitest';
import { parseInput, reduce, layoutTree, validateTree } from './model';
describe('LeetCode tree parser', () => {
  it('assigns children only to non-null parents: [1,null,2,3]', () => {
    const s = parseInput('[1,null,2,3]');
    const root = s.nodes.find((n) => n.id === s.root)!;
    expect(root.left).toBeNull();
    const two = s.nodes.find((n) => n.id === root.right)!;
    expect(two.value).toBe(2);
    expect(s.nodes.find((n) => n.id === two.left)?.value).toBe(3);
    expect(two.right).toBeNull();
  });
  it('parses the standard tree', () => {
    const s = parseInput('[3,9,20,null,null,15,7]');
    expect(s.nodes.map((n) => n.value)).toEqual([3, 9, 20, 15, 7]);
    const twenty = s.nodes.find((n) => n.value === 20)!;
    expect(s.nodes.find((n) => n.id === twenty.left)?.value).toBe(15);
    expect(s.nodes.find((n) => n.id === twenty.right)?.value).toBe(7);
  });
  it.each(['[]', ' [null] ', '[null,null]'])('accepts empty %s', (raw) =>
    expect(parseInput(raw).root).toBeNull(),
  );
  it('accepts negative and string values', () =>
    expect(parseInput('[-1,"a",2]').nodes.map((n) => n.value)).toEqual([-1, 'a', 2]));
  it.each(['', 'bad', '{}', '[true]', '[1,null,null,2]', '[null,1]'])('rejects %s', (raw) =>
    expect(() => parseInput(raw)).toThrow(/[\u4e00-\u9fff]/),
  );
});
describe('tree reducer and layout', () => {
  it('reserves vertical space for multiple pointer labels', () => {
    let state = parseInput('[1,2]');
    for (let i = 0; i < 8; i++) {
      state = reduce(
        state,
        { type: 'pointer', id: 'n0', name: `p${i}`, color: 'blue' },
        't',
      ).nextState;
    }
    const { positions } = layoutTree(state);
    expect(positions.get('n1')!.y - positions.get('n0')!.y).toBeGreaterThan(40 + 7 * 15 + 24);
  });
  it('edits, adds children and marks immutably', () => {
    const initial = parseInput('[1]');
    const before = JSON.stringify(initial);
    let s = reduce(initial, { type: 'add', id: 'n0', side: 'left', value: 2 }, 'root').nextState;
    s = reduce(s, { type: 'edit', id: 'n1', value: 3 }, 'root').nextState;
    s = reduce(s, { type: 'color', id: 'n1', color: 'green' }, 'root').nextState;
    expect(s.nodes[1]).toMatchObject({ value: 3, color: 'green' });
    expect(JSON.stringify(initial)).toBe(before);
    expect(() => reduce(s, { type: 'add', id: 'n0', side: 'left', value: 4 }, 'root')).toThrow(
      '已有',
    );
  });
  it('moves/removes pointers and deletes descendants and stale references', () => {
    let s = parseInput('[1,null,2,3]');
    s = reduce(s, { type: 'pointer', id: 'n0', name: 'curr', color: 'blue' }, 't').nextState;
    s = reduce(s, { type: 'pointer', id: 'n2', name: 'curr', color: 'red' }, 't').nextState;
    expect(s.pointers).toHaveLength(1);
    s = reduce(s, { type: 'delete', id: 'n1' }, 't').nextState;
    expect(s.nodes).toHaveLength(1);
    expect(s.nodes[0].right).toBeNull();
    expect(s.pointers).toEqual([]);
    s = reduce(s, { type: 'delete', id: 'n0' }, 't').nextState;
    expect(s.root).toBeNull();
    s = reduce(s, { type: 'root', value: 9 }, 't').nextState;
    expect(s.nodes[0].value).toBe(9);
  });
  it('lays out a deep tree without overlapping nodes or recursive stack growth', () => {
    const values: (number | null)[] = [0];
    for (let i = 1; i < 500; i++) values.push(null, i);
    const s = parseInput(JSON.stringify(values));
    const layout = layoutTree(s);
    expect(new Set([...layout.positions.values()].map((p) => `${p.x},${p.y}`)).size).toBe(500);
    expect(layout.height).toBeGreaterThan(50000);
  });
  it('rejects cycles, missing child links and invalid pointers in imported state', () => {
    const s = parseInput('[1,2]');
    s.nodes[1].left = 'n0';
    expect(() => validateTree(s)).toThrow('环');
    s.nodes[1].left = 'missing';
    expect(() => validateTree(s)).toThrow('不存在');
  });
});
