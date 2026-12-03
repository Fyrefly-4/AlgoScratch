import type { DSPlugin } from './types';
// Type erasure is confined to this boundary; each plugin keeps typed state/operations.
const plugins = new Map<string, DSPlugin>();
export function registerPlugin<S, O>(plugin: DSPlugin<S, O>) {
  if (plugins.has(plugin.type)) throw new Error(`插件已注册：${plugin.type}`);
  plugins.set(plugin.type, plugin as unknown as DSPlugin);
}
export function getPlugin(type: string): DSPlugin {
  const plugin = plugins.get(type);
  if (!plugin) throw new Error(`不支持的数据结构：${type}`);
  return plugin;
}
export const listPlugins = () => [...plugins.values()];
