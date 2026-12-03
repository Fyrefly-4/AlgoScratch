import { describe, expect, it } from 'vitest';
import { parseInput, reduce, validateGraph } from './model';
describe('graph', () => {
  it('parses unweighted/weighted edges, isolated nodes and empty graphs', () => {
    expect(parseInput(' [[0,1],[1,2],[2,0]] ').nodes).toHaveLength(3);
    expect(parseInput('[[0,1,4],[1,2,-2]]').edges.map((e) => e.weight)).toEqual([4, -2]);
    expect(parseInput('{"n":5,"edges":[[0,1]],"directed":true}')).toMatchObject({
      directed: true,
      nextNode: 5,
    });
    expect(parseInput('[]').nodes).toEqual([]);
    for (const raw of [
      '',
      'bad',
      '[[-1,0]]',
      '[[0,1,null]]',
      '[[0,1,1e400]]',
      '{"n":1,"edges":[[0,1]]}',
      '{"n":101,"edges":[]}',
    ])
      expect(() => parseInput(raw)).toThrow();
  });
  it('supports self-loops and parallel edges with distinct ids', () => {
    const s = parseInput('[[0,0],[0,1],[1,0],[0,1]]');
    expect(() => validateGraph(s)).not.toThrow();
    expect(new Set(s.edges.map((e) => e.id)).size).toBe(4);
  });
  it('edits topology, annotations and weights without mutating historical state', () => {
    const original = parseInput('[[0,1,4],[1,2,2]]');
    let s = original;
    s = reduce(s, { type: 'addNode' }, '').nextState;
    s = reduce(s, { type: 'addEdge', from: 2, to: 3, weight: 5 }, '').nextState;
    s = reduce(s, { type: 'weight', id: 2, weight: -3 }, '').nextState;
    s = reduce(s, { type: 'edgeColor', id: 2, color: 'red' }, '').nextState;
    s = reduce(s, { type: 'nodeColor', id: 3, color: 'green' }, '').nextState;
    s = reduce(s, { type: 'badge', id: 3, text: 'dist=3' }, '').nextState;
    s = reduce(s, { type: 'directed', value: true }, '').nextState;
    expect(s.edges[2]).toMatchObject({ weight: -3, color: 'red' });
    expect(s.nodes[3]).toMatchObject({ badge: 'dist=3', color: 'green' });
    s = reduce(s, { type: 'move', id: 3, x: 150, y: 180 }, '').nextState;
    expect(s.nodes[3]).toMatchObject({ x: 150, y: 180 });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    s = reduce(s, { type: 'deleteNode', id: 1 }, '').nextState;
    expect(s.edges.map((e) => e.id)).toEqual([2]);
    s = reduce(s, { type: 'deleteEdge', id: 2 }, '').nextState;
    expect(s.edges).toEqual([]);
    expect(original).toEqual(parseInput('[[0,1,4],[1,2,2]]'));
    expect(() => reduce(s, { type: 'addEdge', from: 1, to: 2, weight: 0 }, '')).toThrow();
    expect(() => validateGraph({ ...s, nextNode: 0 })).toThrow();
  });
});
