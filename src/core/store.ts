import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { getPlugin, validatePluginState } from './registry';
import type { PanelInstance, TimelineSnapshot } from './types';

export const STORAGE_KEY = 'algoscratch.v1';
export const MAX_STEPS = 300;
export interface SavedWorkspace {
  version: 1;
  timeline: TimelineSnapshot[];
  currentStep: number;
  theme: 'light' | 'dark';
}
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
interface WorkspaceStore extends SavedWorkspace {
  error: string | null;
  addPanel: (type: string) => void;
  updatePanel: (
    id: string,
    patch: Partial<Pick<PanelInstance, 'title' | 'span' | 'collapsed'>>,
  ) => void;
  deletePanel: (id: string) => void;
  resetPanel: (id: string) => void;
  importPanel: (id: string, raw: string) => void;
  dispatch: (id: string, op: unknown) => void;
  replacePanels: (panels: PanelInstance[], log: string) => void;
  goTo: (step: number) => void;
  setNote: (id: string, note: string) => void;
  toggleTheme: () => void;
  exportJSON: () => string;
  importJSON: (raw: string) => void;
  clearError: () => void;
}
const copy = <T>(value: T): T => structuredClone(value);
const id = () => crypto.randomUUID();
const snapshot = (panels: PanelInstance[], log: string): TimelineSnapshot => ({
  id: id(),
  timestamp: Date.now(),
  log,
  panels: copy(panels),
});
export const makePanel = (type: string, title?: string, state?: unknown): PanelInstance => {
  const plugin = getPlugin(type);
  return {
    id: id(),
    type,
    title: title ?? plugin.label,
    span: 1,
    collapsed: false,
    state: state ?? plugin.createInitialState(),
  };
};
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
// Generic shape validation plus optional registry validators keep the DSPlugin
// protocol independent of persistence validation operations.
function matchesShape(value: unknown, template: unknown): boolean {
  if (Array.isArray(template)) return Array.isArray(value);
  if (object(template))
    return (
      object(value) &&
      Object.entries(template).every(
        ([key, entry]) => key in value && matchesShape(value[key], entry),
      )
    );
  return template === null
    ? value === null || typeof value === 'string' || typeof value === 'number'
    : typeof value === typeof template;
}
export function parseWorkspace(raw: string): SavedWorkspace {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('工作台文件不是有效的 JSON');
  }
  if (
    !object(data) ||
    data.version !== 1 ||
    !Array.isArray(data.timeline) ||
    !data.timeline.length ||
    data.timeline.length > MAX_STEPS ||
    !Number.isInteger(data.currentStep) ||
    Number(data.currentStep) < 0 ||
    Number(data.currentStep) >= data.timeline.length ||
    !['light', 'dark'].includes(String(data.theme))
  )
    throw new Error('工作台版本、时间轴或主题格式无效');
  const snapshotIds = new Set<string>();
  for (const step of data.timeline) {
    if (
      !object(step) ||
      typeof step.id !== 'string' ||
      snapshotIds.has(step.id) ||
      typeof step.log !== 'string' ||
      typeof step.timestamp !== 'number' ||
      !Array.isArray(step.panels) ||
      (step.note !== undefined && typeof step.note !== 'string')
    )
      throw new Error('时间轴步骤格式无效');
    snapshotIds.add(step.id);
    const panelIds = new Set<string>();
    for (const panel of step.panels) {
      if (
        !object(panel) ||
        typeof panel.id !== 'string' ||
        panelIds.has(panel.id) ||
        typeof panel.type !== 'string' ||
        typeof panel.title !== 'string' ||
        (panel.span !== 1 && panel.span !== 2) ||
        typeof panel.collapsed !== 'boolean'
      )
        throw new Error('面板格式无效');
      panelIds.add(panel.id);
      const plugin = getPlugin(panel.type);
      if (!matchesShape(panel.state, plugin.createInitialState()))
        throw new Error(`[${panel.title}] 状态格式无效`);
      try {
        validatePluginState(panel.type, copy(panel.state));
      } catch (error) {
        throw new Error(
          `[${panel.title}] 状态格式无效：${error instanceof Error ? error.message : '请检查文件内容'}`,
        );
      }
    }
  }
  return data as unknown as SavedWorkspace;
}
export function createWorkspaceStore(storage?: StoragePort) {
  const initial: SavedWorkspace = {
    version: 1,
    timeline: [snapshot([], '新建草稿纸')],
    currentStep: 0,
    theme: 'light',
  };
  let restored = initial;
  let loadError: string | null = null;
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) restored = parseWorkspace(raw);
  } catch (e) {
    loadError = `本地记录读取失败：${e instanceof Error ? e.message : String(e)}。原记录未覆盖，可导入备份。`;
  }
  const store = createStore<WorkspaceStore>((set, get) => {
    const current = () => get().timeline[get().currentStep].panels;
    const append = (entries: { panels: PanelInstance[]; log: string }[]) => {
      if (!entries.length) return;
      const timeline = [
        ...get().timeline.slice(0, get().currentStep + 1),
        ...entries.map((entry) => snapshot(entry.panels, entry.log)),
      ].slice(-MAX_STEPS);
      set({ timeline, currentStep: timeline.length - 1 });
    };
    const panel = (panelId: string) => {
      const found = current().find((p) => p.id === panelId);
      if (!found) throw new Error('面板不存在');
      return found;
    };
    const change = (panelId: string, state: unknown, log: string) =>
      append([{ panels: current().map((p) => (p.id === panelId ? { ...p, state } : p)), log }]);
    return {
      ...restored,
      error: loadError,
      addPanel: (type) =>
        append([{ panels: [...current(), makePanel(type)], log: `添加 ${getPlugin(type).label}` }]),
      updatePanel: (panelId, patch) => {
        const p = panel(panelId);
        append([
          {
            panels: current().map((item) => (item.id === panelId ? { ...item, ...patch } : item)),
            log: `[${p.title}] ${patch.title !== undefined ? `重命名为 ${patch.title}` : patch.span ? '调整面板宽度' : '切换折叠状态'}`,
          },
        ]);
      },
      deletePanel: (panelId) => {
        const p = panel(panelId);
        append([
          { panels: current().filter((item) => item.id !== panelId), log: `删除 ${p.title}` },
        ]);
      },
      resetPanel: (panelId) => {
        const p = panel(panelId);
        change(panelId, getPlugin(p.type).createInitialState(), `[${p.title}] 重置`);
      },
      importPanel: (panelId, raw) => {
        const p = panel(panelId);
        change(panelId, getPlugin(p.type).parseInput(raw), `[${p.title}] 导入 LeetCode 样例`);
      },
      dispatch: (panelId, op) => {
        const p = panel(panelId);
        const result = getPlugin(p.type).reduce(copy(p.state), op, p.title);
        const steps = 'steps' in result ? result.steps : [result];
        append(
          steps.map((step) => ({
            panels: current().map((item) =>
              item.id === panelId ? { ...item, state: step.nextState } : item,
            ),
            log: step.log,
          })),
        );
      },
      replacePanels: (panels, log) => append([{ panels, log }]),
      goTo: (step) =>
        set({ currentStep: Math.max(0, Math.min(get().timeline.length - 1, Math.round(step))) }),
      setNote: (stepId, note) =>
        set({
          timeline: get().timeline.map((step) => (step.id === stepId ? { ...step, note } : step)),
        }),
      toggleTheme: () => set({ theme: get().theme === 'light' ? 'dark' : 'light' }),
      exportJSON: () => {
        const { timeline, currentStep, theme } = get();
        return JSON.stringify({ version: 1, timeline, currentStep, theme }, null, 2);
      },
      importJSON: (raw) => set({ ...parseWorkspace(raw), error: null }),
      clearError: () => set({ error: null }),
    };
  });
  let writing = false;
  store.subscribe((state, previous) => {
    if (!storage || writing) return;
    // Notifications are transient UI state, not a request to replace saved data.
    if (
      state.timeline === previous.timeline &&
      state.currentStep === previous.currentStep &&
      state.theme === previous.theme &&
      state.version === previous.version
    )
      return;
    writing = true;
    try {
      storage.setItem(STORAGE_KEY, state.exportJSON());
    } catch {
      store.setState({ error: '本地保存失败（存储空间不足或访问受限），请导出 JSON 备份。' });
    } finally {
      writing = false;
    }
  });
  return store;
}
let singleton: ReturnType<typeof createWorkspaceStore> | undefined;
export function workspaceStore() {
  if (!singleton) {
    let storage: StoragePort | undefined;
    try {
      storage = typeof window === 'undefined' ? undefined : window.localStorage;
    } catch {
      /* private browser mode */
    }
    singleton = createWorkspaceStore(storage);
  }
  return singleton;
}
export function useWorkspace<T>(selector: (store: WorkspaceStore) => T): T {
  return useStore(workspaceStore(), selector);
}
