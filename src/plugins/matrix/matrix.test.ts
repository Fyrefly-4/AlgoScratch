import { describe, expect, it } from 'vitest';
import { parseInput, parseCell, reduce, validateMatrix } from './model';
describe('matrix', () => {
  it('parses rectangular matrices and rejects ragged/invalid JSON', () => {
    expect(parseInput(' [[1,3,1],[1,5,1],[4,2,1]] ').columns).toBe(3);
    expect(parseInput('[]').cells).toEqual([]);
    expect(parseInput('[[]]').columns).toBe(0);
    expect(parseInput('[[-1,false,null,"Infinity"]]').cells[0].map((c) => c.value)).toEqual([
      -1,
      false,
      null,
      'Infinity',
    ]);
    for (const raw of ['', 'bad', '[1]', '[[1],[2,3]]', '[[{}]]'])
      expect(() => parseInput(raw)).toThrow();
  });
  it.each(['0', 'Infinity', 'false'])(
    'creates independent cells with JSON-safe %s values',
    (raw) => {
      const s = reduce(
        parseInput('[]'),
        { type: 'create', rows: 2, columns: 3, value: parseCell(raw) },
        '',
      ).nextState;
      expect(s.cells[0][0].value).toEqual(parseCell(raw));
      expect(JSON.parse(JSON.stringify(s))).toEqual(s);
      const next = reduce(s, { type: 'edit', at: [0, 0], value: 9 }, '').nextState;
      expect(next.cells[1][0].value).toEqual(parseCell(raw));
      expect(s.cells[0][0].value).toEqual(parseCell(raw));
    },
  );
  it('edits, colors, moves/removes pointers and toggles/clears incoming dependencies', () => {
    const original = parseInput('[[1,2],[3,4]]');
    let s = original;
    s = reduce(s, { type: 'color', at: [1, 1], color: 'green' }, '').nextState;
    s = reduce(s, { type: 'pointer', name: 'i', axis: 'row', index: 0 }, '').nextState;
    s = reduce(s, { type: 'pointer', name: 'i', axis: 'row', index: 1 }, '').nextState;
    s = reduce(s, { type: 'pointer', name: 'j', axis: 'column', index: 1 }, '').nextState;
    expect(s.pointers).toHaveLength(2);
    expect(s.pointers[0].index).toBe(1);
    for (const from of [
      [0, 1],
      [1, 0],
      [0, 0],
    ] as [number, number][])
      s = reduce(s, { type: 'arrow', from, to: [1, 1] }, '').nextState;
    expect(s.arrows).toHaveLength(3);
    s = reduce(s, { type: 'arrow', from: [0, 0], to: [1, 1] }, '').nextState;
    expect(s.arrows).toHaveLength(2);
    s = reduce(s, { type: 'clearArrows', to: [1, 1] }, '').nextState;
    expect(s.arrows).toEqual([]);
    s = reduce(s, { type: 'removePointer', name: 'i' }, '').nextState;
    expect(s.pointers).toHaveLength(1);
    expect(original).toEqual(parseInput('[[1,2],[3,4]]'));
    expect(() => reduce(s, { type: 'arrow', from: [2, 0], to: [1, 1] }, '')).toThrow();
    expect(() => reduce(s, { type: 'create', rows: 101, columns: 1, value: 0 }, '')).toThrow();
    expect(() => validateMatrix({ ...s, columns: 3 })).toThrow();
  });
});
