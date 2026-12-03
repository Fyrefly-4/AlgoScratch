import type React from 'react';
export type HighlightColor = 'none' | 'blue' | 'green' | 'amber' | 'red' | 'purple';
export interface ReduceResult<TState> {
  nextState: TState;
  log: string;
}
export interface MultiStepReduceResult<TState> {
  steps: ReduceResult<TState>[];
}
export interface PluginRenderProps<TState, TOp> {
  state: TState;
  dispatch: (op: TOp) => void;
}
export type PluginToolbarProps<TState, TOp> = PluginRenderProps<TState, TOp>;
export interface DSPlugin<TState = unknown, TOp = unknown> {
  type: string;
  label: string;
  description: string;
  inputPlaceholder: string;
  createInitialState: () => TState;
  parseInput: (raw: string) => TState;
  reduce: (
    state: TState,
    op: TOp,
    panelTitle: string,
  ) => ReduceResult<TState> | MultiStepReduceResult<TState>;
  Renderer: React.FC<PluginRenderProps<TState, TOp>>;
  Toolbar?: React.FC<PluginToolbarProps<TState, TOp>>;
}
export interface PanelInstance {
  id: string;
  type: string;
  title: string;
  span: 1 | 2;
  collapsed: boolean;
  state: unknown;
}
export interface TimelineSnapshot {
  id: string;
  timestamp: number;
  log: string;
  note?: string;
  panels: PanelInstance[];
}
