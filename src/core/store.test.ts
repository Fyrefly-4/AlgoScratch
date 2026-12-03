import { beforeAll, describe, expect, it } from 'vitest';
import { registerPlugin } from './registry';
import { createWorkspaceStore, MAX_STEPS, STORAGE_KEY } from './store';
beforeAll(() =>
  registerPlugin<{ count: number }, { type: string }>({
    type: 'test-counter',
    label: '计数器',
    description: '',
    inputPlaceholder: '',
    Renderer: () => null,
    createInitialState: () => ({ count: 0 }),
    parseInput: (raw) => ({ count: Number(raw) }),
    reduce: (state, op, title) =>
      op.type === 'multi'
        ? {
            steps: [1, 2].map((n) => ({
              nextState: { count: state.count + n },
              log: `${title}+${n}`,
            })),
          }
        : {
            nextState: { count: state.count + (op.type === 'validate' ? 0 : 1) },
            log: `${title}+1`,
          },
  }),
);
const setup = () => {
  const store = createWorkspaceStore();
  store.getState().addPanel('test-counter');
  const id = store.getState().timeline[1].panels[0].id;
  return { store, id };
};
describe('timeline engine', () => {
  it('branches after step 2 and preserves immutable earlier snapshots', () => {
    const { store, id } = setup();
    for (let i = 0; i < 4; i++) store.getState().dispatch(id, { type: 'increment' });
    const old = structuredClone(store.getState().timeline);
    store.getState().goTo(2);
    store.getState().dispatch(id, { type: 'increment' });
    expect(store.getState().timeline).toHaveLength(4);
    expect(store.getState().currentStep).toBe(3);
    expect(store.getState().timeline.slice(0, 3)).toEqual(old.slice(0, 3));
    expect(store.getState().timeline[3].id).not.toBe(old[3].id);
  });
  it('expands multi-step results and caps history', () => {
    const { store, id } = setup();
    store.getState().dispatch(id, { type: 'multi' });
    expect(
      store
        .getState()
        .timeline.slice(-2)
        .map((s) => s.panels[0].state),
    ).toEqual([{ count: 1 }, { count: 2 }]);
    for (let i = 0; i < 310; i++) store.getState().dispatch(id, {});
    expect(store.getState().timeline).toHaveLength(MAX_STEPS);
    expect(store.getState().currentStep).toBe(MAX_STEPS - 1);
  });
  it('roundtrips panels, timeline, cursor, notes and theme through storage and JSON', () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
    };
    const store = createWorkspaceStore(storage);
    store.getState().addPanel('test-counter');
    const id = store.getState().timeline[1].panels[0].id;
    store.getState().updatePanel(id, { title: 'nums', span: 2, collapsed: true });
    store.getState().setNote(store.getState().timeline[1].id, '边界');
    store.getState().toggleTheme();
    store.getState().goTo(1);
    const exported = store.getState().exportJSON();
    expect(createWorkspaceStore(storage).getState().exportJSON()).toBe(exported);
    store.getState().replacePanels([], '清空');
    store.getState().importJSON(exported);
    expect(store.getState().exportJSON()).toBe(exported);
    expect(memory.has(STORAGE_KEY)).toBe(true);
  });
  it('rejects malformed/unknown workspace without changing existing history', () => {
    const { store } = setup();
    const previous = store.getState().exportJSON();
    for (const raw of ['bad', '{}', previous.replace('test-counter', 'missing')])
      expect(() => store.getState().importJSON(raw)).toThrow();
    expect(store.getState().exportJSON()).toBe(previous);
  });
  it('handles broken local storage without crashing', () => {
    const store = createWorkspaceStore({
      getItem: () => 'bad',
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(store.getState().error).toContain('读取失败');
    store.getState().addPanel('test-counter');
    expect(store.getState().error).toContain('保存失败');
  });
  it.each(['broken JSON', '{"version":999}'])(
    'preserves rejected records when dismissing %s',
    (raw) => {
      const memory = new Map([[STORAGE_KEY, raw]]);
      let writes = 0;
      const store = createWorkspaceStore({
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => {
          writes++;
          memory.set(key, value);
        },
      });
      expect(store.getState().error).toContain('读取失败');
      store.getState().clearError();
      store.getState().goTo(0);
      expect(store.getState().error).toBeNull();
      expect(memory.get(STORAGE_KEY)).toBe(raw);
      expect(writes).toBe(0);
      store.getState().addPanel('test-counter');
      expect(writes).toBe(1);
      expect(memory.get(STORAGE_KEY)).toBe(store.getState().exportJSON());
    },
  );
  it('dismisses a write failure without attempting another persistence write', () => {
    let writes = 0;
    const store = createWorkspaceStore({
      getItem: () => null,
      setItem: () => {
        writes++;
        throw new Error('quota');
      },
    });
    store.getState().addPanel('test-counter');
    expect(store.getState().error).toContain('保存失败');
    store.getState().clearError();
    expect(writes).toBe(1);
    expect(store.getState().error).toBeNull();
  });
  it('records delete, reset, import, layout and rename as reversible operations', () => {
    const { store, id } = setup();
    store.getState().importPanel(id, '42');
    store.getState().resetPanel(id);
    store.getState().deletePanel(id);
    expect(store.getState().timeline.at(-1)?.panels).toEqual([]);
    store.getState().goTo(2);
    expect(store.getState().timeline[2].panels[0].state).toEqual({ count: 42 });
  });
});
