import type { PanelInstance } from './types';
export const presets: { name: string; create: () => PanelInstance[] }[] = [{ name: '空白画布', create: () => [] }];
