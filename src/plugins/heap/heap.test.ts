import { describe, expect, it } from 'vitest';
import '../register';
import { createWorkspaceStore } from '../../core/store';
import { parseInput, reduce, type HeapState, type HeapOp } from './model';
const apply = (s: HeapState, op: HeapOp) => reduce(s, op, 'heap').steps.at(-1)!.nextState;
function ordered(s: HeapState) {
  s.values.forEach((v, i) => {
    if (i)
      expect(
        s.mode === 'min'
          ? v >= s.values[Math.floor((i - 1) / 2)]
          : v <= s.values[Math.floor((i - 1) / 2)],
      ).toBe(true);
  });
}
describe('heap', () => {
  it('validates imports and supports raw arrays with deferred heapify', () => {
    ordered(parseInput('[3,2,1,5,6,4]'));
    expect(parseInput(' [] ').values).toEqual([]);
    expect(parseInput('{"values":[3,2,1],"heapify":false}').values).toEqual([3, 2, 1]);
    for (const raw of ['', 'bad', '[null]', '["a"]', '[1e400]', '{"values":[],"mode":"bad"}'])
      expect(() => parseInput(raw)).toThrow();
  });
  it.each(['min', 'max'] as const)(
    '%s heapify, push and repeated pop preserve heap order and snapshots',
    (mode) => {
      let s = parseInput('{"values":[3,-2,1,5,6,4,4],"heapify":false}');
      s = apply(s, { type: 'mode', mode });
      ordered(s);
      for (const value of [-9, 20, 0, 4]) {
        const original = structuredClone(s);
        const result = reduce(s, { type: 'push', value }, 'heap');
        expect(s).toEqual(original);
        expect(result.steps[0].log).toContain('插入末尾');
        expect(new Set(result.steps.map((x) => x.nextState)).size).toBe(result.steps.length);
        s = result.steps.at(-1)!.nextState;
        ordered(s);
      }
      const output: number[] = [];
      while (s.values.length) {
        output.push(s.values[0]);
        s = apply(s, { type: 'pop' });
        ordered(s);
      }
      expect(output).toEqual([...output].sort((a, b) => (mode === 'min' ? a - b : b - a)));
      expect(() => apply(s, { type: 'pop' })).toThrow('堆为空');
      expect(() => apply(s, { type: 'push', value: Infinity })).toThrow();
      expect(apply(s, { type: 'heapify' }).values).toEqual([]);
    },
  );
  it('records exact insertion/comparison/swap sequence, then expands and branches in the existing store', () => {
    const s = parseInput('[2,3,4]');
    const steps = reduce(s, { type: 'push', value: 1 }, 'h').steps;
    expect(steps.map((x) => x.nextState.values)).toEqual([
      [2, 3, 4, 1],
      [2, 3, 4, 1],
      [2, 1, 4, 3],
      [2, 1, 4, 3],
      [1, 2, 4, 3],
    ]);
    const store = createWorkspaceStore();
    store.getState().addPanel('heap');
    const id = store.getState().timeline.at(-1)!.panels[0].id;
    store.getState().importPanel(id, '[2,3,4]');
    store.getState().addPanel('array');
    const before = structuredClone(store.getState().timeline);
    store.getState().dispatch(id, { type: 'push', value: 1 });
    expect(store.getState().timeline).toHaveLength(before.length + steps.length);
    expect(store.getState().timeline.slice(0, before.length)).toEqual(before);
    expect(store.getState().timeline.at(-1)!.panels[1]).toEqual(before.at(-1)!.panels[1]);
    store.getState().goTo(before.length - 1);
    store.getState().dispatch(id, { type: 'push', value: 8 });
    expect(store.getState().timeline).toHaveLength(before.length + 2);
    const restored = createWorkspaceStore();
    restored.getState().importJSON(store.getState().exportJSON());
    expect(restored.getState().timeline).toEqual(store.getState().timeline);
  });
});
