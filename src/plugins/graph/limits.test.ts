import { expect, it, vi } from 'vitest';
import '../register';
import { createWorkspaceStore, STORAGE_KEY } from '../../core/store';
import { MAX_GRAPH_EDGES, parseInput, reduce, validateGraph, type GraphEdge } from './model';
import { groupEdgeLanes } from './layout';

const input = (length: number) => JSON.stringify(Array.from({ length }, () => [0, 1, 3]));
it('accepts the limit and rejects excess edges in both sample formats and reducer operations', () => {
  const state = parseInput(input(MAX_GRAPH_EDGES));
  expect(state.edges).toHaveLength(MAX_GRAPH_EDGES);
  expect(() => validateGraph(state)).not.toThrow();
  expect(() => parseInput(input(MAX_GRAPH_EDGES + 1))).toThrow('最多 500 条边');
  expect(() =>
    parseInput(JSON.stringify({ n: 2, edges: JSON.parse(input(MAX_GRAPH_EDGES + 1)) })),
  ).toThrow('最多 500 条边');
  expect(() => reduce(state, { type: 'addEdge', from: 0, to: 1, weight: 7 }, '')).toThrow(
    '最多 500 条边',
  );
  expect(state.edges).toHaveLength(MAX_GRAPH_EDGES);
  const smaller = reduce(state, { type: 'deleteEdge', id: 0 }, '').nextState;
  expect(
    reduce(smaller, { type: 'addEdge', from: 0, to: 1, weight: 7 }, '').nextState.edges,
  ).toHaveLength(MAX_GRAPH_EDGES);
});
it('rejects oversized workspace imports before persistence, and rejects them on reload without overwriting the file', () => {
  const storage = { getItem: vi.fn(() => null as string | null), setItem: vi.fn() };
  const store = createWorkspaceStore(storage);
  store.getState().addPanel('graph');
  const id = store.getState().timeline.at(-1)!.panels[0].id;
  store.getState().importPanel(id, input(MAX_GRAPH_EDGES));
  const before = store.getState().exportJSON();
  const data = JSON.parse(before),
    state = data.timeline.at(-1).panels[0].state;
  state.edges = Array.from({ length: 16000 }, (_, id) => ({
    id,
    from: 0,
    to: 1,
    weight: 3,
    color: 'none',
  }));
  state.nextEdge = 16000;
  const oversized = JSON.stringify(data);
  storage.setItem.mockClear();
  expect(() => store.getState().importJSON(oversized)).toThrow('最多 500 条边');
  expect(store.getState().exportJSON()).toBe(before);
  expect(storage.setItem).not.toHaveBeenCalled();
  storage.getItem.mockReturnValue(oversized);
  const restored = createWorkspaceStore(storage);
  expect(storage.getItem).toHaveBeenLastCalledWith(STORAGE_KEY);
  expect(restored.getState().error).toContain('最多 500 条边');
  expect(restored.getState().timeline[0].panels).toEqual([]);
  expect(storage.setItem).not.toHaveBeenCalled();
});
it('groups reversed edges, parallel edges and loops without changing lane order', () => {
  const state = parseInput('[[0,1],[1,0],[2,2],[0,1],[2,2],[1,2]]');
  expect([...groupEdgeLanes(state.edges).entries()]).toEqual([
    [0, -1],
    [1, 0],
    [3, 1],
    [2, -0.5],
    [4, 0.5],
    [5, 0],
  ]);
});
it('reads endpoints a linear number of times, including a large parallel group', () => {
  let reads = 0;
  const edges: GraphEdge[] = Array.from({ length: 16000 }, (_, id) => ({
    id,
    get from() {
      reads++;
      return 0;
    },
    get to() {
      reads++;
      return 1;
    },
    weight: null,
    color: 'none',
  }));
  const lanes = groupEdgeLanes(edges);
  expect(lanes.size).toBe(edges.length);
  expect(reads).toBeLessThanOrEqual(edges.length * 4);
});
