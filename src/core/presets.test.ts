import '../plugins/register';
import { describe, it, expect } from 'vitest';
import { createWorkspaceStore, parseWorkspace } from './store';
import { presets } from './presets';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { getPlugin } from './registry';
describe('Phase 1 integrated scenes', () => {
  it.each(presets.map((p) => [p.name, p] as const))('loads and roundtrips %s', (_, preset) => {
    const store = createWorkspaceStore();
    const panels = preset.create();
    store.getState().replacePanels(panels, preset.name);
    const raw = store.getState().exportJSON();
    expect(parseWorkspace(raw).timeline[1].panels).toEqual(panels);
    for (const panel of panels) {
      const plugin = getPlugin(panel.type);
      expect(
        renderToStaticMarkup(
          createElement(plugin.Renderer, { state: panel.state, dispatch: () => {} }),
        ),
      ).toBeTruthy();
    }
  });
  it('records mixed panel operations, supports replay and forks from a historical scene', () => {
    const store = createWorkspaceStore();
    const [array, map] = presets[0].create();
    store.getState().replacePanels([array, map], '双指针');
    store.getState().dispatch(array.id, { type: 'move', name: 'l', index: 1 });
    store.getState().dispatch(map.id, { type: 'set', key: '7', value: 1 });
    const original = structuredClone(store.getState().timeline);
    store.getState().goTo(1);
    expect(store.getState().timeline[1].panels).toEqual(original[1].panels);
    store.getState().goTo(3);
    expect(store.getState().timeline[3].panels).toEqual(original[3].panels);
    store.getState().goTo(2);
    store.getState().dispatch(map.id, { type: 'set', key: '11', value: 2 });
    expect(store.getState().timeline).toHaveLength(4);
    expect(store.getState().timeline[3].panels[1].state).not.toEqual(original[3].panels[1].state);
    const raw = store.getState().exportJSON();
    store.getState().replacePanels([], '清空');
    store.getState().importJSON(raw);
    expect(store.getState().exportJSON()).toBe(raw);
  });
  it('roundtrips recent numerical keys and indices', () => {
    const store = createWorkspaceStore();
    store.getState().addPanel('linear');
    const panel = store.getState().timeline[1].panels[0];
    store.getState().dispatch(panel.id, { type: 'pushBack', value: 3 });
    expect(() => parseWorkspace(store.getState().exportJSON())).not.toThrow();
    store.getState().addPanel('hashmap');
    const hash = store.getState().timeline.at(-1)!.panels.at(-1)!;
    store.getState().importPanel(hash.id, '[1,2]');
    store.getState().dispatch(hash.id, { type: 'set', key: 3, value: 3 });
    expect(() => parseWorkspace(store.getState().exportJSON())).not.toThrow();
  });
  it('rejects corrupted plugin state before it reaches renderers', () => {
    for (const type of ['array', 'linear', 'hashmap', 'binary-tree']) {
      const store = createWorkspaceStore();
      store.getState().addPanel(type);
      const data = JSON.parse(store.getState().exportJSON());
      const state = data.timeline[1].panels[0].state;
      if (type === 'array') state.items = [null];
      if (type === 'linear') state.items = [{ value: {}, color: 'blue' }];
      if (type === 'hashmap') state.entries = [{ key: {}, value: 1, color: 'blue' }];
      if (type === 'binary-tree') state.root = 'missing';
      expect(() => store.getState().importJSON(JSON.stringify(data))).toThrow();
    }
  });
});
