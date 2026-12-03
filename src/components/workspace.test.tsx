// @vitest-environment jsdom
import '../plugins/register';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createWorkspaceStore, workspaceStore } from '../core/store';
import { TimelineBar } from './TimelineBar';
import { PanelCard } from './PanelCard';
import { LogDrawer } from './LogDrawer';
beforeEach(() => {
  const initial = createWorkspaceStore().getState();
  workspaceStore().setState({
    timeline: initial.timeline,
    currentStep: 0,
    theme: 'light',
    error: null,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
function seed() {
  const store = workspaceStore();
  for (let i = 0; i < 5; i++) store.getState().addPanel('array');
  store.getState().goTo(0);
  return store;
}
describe('timeline interaction', () => {
  it.each([0.5, 1, 2])('plays at %sx, pauses and stops at the end', (speed) => {
    vi.useFakeTimers();
    const store = seed();
    render(<TimelineBar />);
    fireEvent.change(screen.getByLabelText('播放倍速'), { target: { value: String(speed) } });
    fireEvent.click(screen.getByLabelText('播放'));
    act(() => {
      vi.advanceTimersByTime(1000 / speed);
    });
    expect(store.getState().currentStep).toBe(1);
    fireEvent.click(screen.getByLabelText('暂停'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(store.getState().currentStep).toBe(1);
    fireEvent.click(screen.getByLabelText('播放'));
    act(() => {
      vi.advanceTimersByTime(6000 / speed);
    });
    expect(store.getState().currentStep).toBe(5);
    expect(screen.getByLabelText('播放')).toBeTruthy();
  });
  it('supports Ctrl/Cmd undo redo, Y and Space while preserving native input editing', () => {
    vi.useFakeTimers();
    const store = seed();
    store.getState().goTo(3);
    render(
      <>
        <input aria-label="测试输入" />
        <TimelineBar />
      </>,
    );
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    expect(store.getState().currentStep).toBe(2);
    fireEvent.keyDown(document.body, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(store.getState().currentStep).toBe(3);
    fireEvent.keyDown(document.body, { key: 'z', metaKey: true });
    expect(store.getState().currentStep).toBe(2);
    fireEvent.keyDown(document.body, { key: 'y', ctrlKey: true });
    expect(store.getState().currentStep).toBe(3);
    fireEvent.keyDown(screen.getByLabelText('测试输入'), { key: 'z', ctrlKey: true });
    expect(store.getState().currentStep).toBe(3);
    fireEvent.keyDown(screen.getByLabelText('测试输入'), { code: 'Space', key: ' ' });
    expect(screen.getByLabelText('播放')).toBeTruthy();
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(store.getState().currentStep).toBe(4);
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    expect(screen.getByLabelText('播放')).toBeTruthy();
  });
  it('jumps from the slider and branches after new operations', () => {
    const store = seed();
    render(<TimelineBar />);
    fireEvent.change(screen.getByLabelText('时间轴进度'), { target: { value: '2' } });
    expect(store.getState().currentStep).toBe(2);
    act(() => store.getState().addPanel('hashmap'));
    expect(store.getState().timeline).toHaveLength(4);
    expect(store.getState().currentStep).toBe(3);
  });
});
describe('panel and log UI', () => {
  it('shows live Chinese import errors and imports valid values', () => {
    const store = workspaceStore();
    store.getState().addPanel('array');
    const panel = store.getState().timeline[1].panels[0];
    render(<PanelCard panel={panel} />);
    fireEvent.click(screen.getByLabelText('导入样例'));
    fireEvent.change(screen.getByLabelText('LeetCode 样例'), { target: { value: 'bad' } });
    expect(screen.getByRole('alert').textContent).toContain('JSON 格式错误');
    fireEvent.change(screen.getByLabelText('LeetCode 样例'), { target: { value: '[2,7,11,15]' } });
    fireEvent.click(screen.getByText('导入样例', { selector: 'button' }));
    expect(store.getState().timeline[2].panels[0].state).toMatchObject({
      items: [{ value: 2 }, { value: 7 }, { value: 11 }, { value: 15 }],
    });
  });
  it('renames, expands, collapses and deletes through history', () => {
    const store = workspaceStore();
    store.getState().addPanel('array');
    const panel = store.getState().timeline[1].panels[0];
    render(<PanelCard panel={panel} />);
    fireEvent.doubleClick(screen.getByRole('button', { name: '数组' }));
    fireEvent.change(screen.getByLabelText('面板名称'), { target: { value: 'nums' } });
    fireEvent.keyDown(screen.getByLabelText('面板名称'), { key: 'Enter' });
    expect(store.getState().timeline.at(-1)?.panels[0].title).toBe('nums');
    fireEvent.click(screen.getByLabelText('切换全宽'));
    expect(store.getState().timeline.at(-1)?.panels[0].span).toBe(2);
    fireEvent.click(screen.getByLabelText('折叠面板'));
    expect(store.getState().timeline.at(-1)?.panels[0].collapsed).toBe(true);
    fireEvent.click(screen.getByLabelText('删除面板'));
    expect(store.getState().timeline.at(-1)?.panels).toEqual([]);
  });
  it('edits notes and jumps to selected log entries', () => {
    const store = seed();
    render(<LogDrawer onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('第 2 步备注'), { target: { value: '窗口左边界' } });
    expect(store.getState().timeline[2].note).toBe('窗口左边界');
    const entry = screen.getByText('STEP 4').closest('article')!;
    fireEvent.click(within(entry).getByRole('button'));
    expect(store.getState().currentStep).toBe(4);
  });
});
