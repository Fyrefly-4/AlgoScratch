import '../plugins/register';
import { expect, it } from 'vitest';
import { createWorkspaceStore } from './store';
it('round-trips mixed Phase 2 snapshots, including cycles, Infinity, dependencies and positions', () => {
  const store = createWorkspaceStore();
  const fixtures = [
    ['linked-list', '[1,2,3]'],
    ['heap', '[3,2,1,5,6,4]'],
    ['matrix', '[[0,0],[0,0]]'],
    ['graph', '{"n":4,"edges":[[0,1,4],[1,2,2]]}'],
  ];
  const ids: string[] = [];
  for (const [type, input] of fixtures) {
    store.getState().addPanel(type);
    const id = store.getState().timeline.at(-1)!.panels.at(-1)!.id;
    ids.push(id);
    store.getState().importPanel(id, input);
  }
  store.getState().dispatch(ids[0], { type: 'connect', id: 'n2', target: 'n0' });
  store.getState().dispatch(ids[1], { type: 'push', value: -1 });
  store.getState().dispatch(ids[2], { type: 'edit', at: [1, 1], value: 'Infinity' });
  store.getState().dispatch(ids[2], { type: 'arrow', from: [0, 1], to: [1, 1] });
  store.getState().dispatch(ids[3], { type: 'move', id: 0, x: 150, y: 200 });
  const saved = store.getState().exportJSON(),
    restored = createWorkspaceStore();
  restored.getState().importJSON(saved);
  expect(restored.getState().timeline).toEqual(store.getState().timeline);
  restored.getState().goTo(0);
  expect(restored.getState().timeline[0].panels).toEqual([]);
  for (let i = 0; i < 4; i++) {
    const corrupt = JSON.parse(saved);
    const state = corrupt.timeline.at(-1).panels[i].state;
    if (i === 0) state.nodes[0].next = 'missing';
    if (i === 1) state.active = [999];
    if (i === 2) state.arrows[0].from = [99, 99];
    if (i === 3) state.edges[0].to = 999;
    expect(() => restored.getState().importJSON(JSON.stringify(corrupt))).toThrow('状态格式无效');
  }
  expect(restored.getState().timeline).toEqual(store.getState().timeline);
});
