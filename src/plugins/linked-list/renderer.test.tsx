// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { linkedListPlugin } from './index';
import { createInitialState, parseInput } from './model';
afterEach(cleanup);
it('reconnects by clicking a target or null, and supports keyboard selection', () => {
  const dispatch = vi.fn();
  render(<linkedListPlugin.Renderer state={parseInput('[1,2]')} dispatch={dispatch} />);
  fireEvent.keyDown(screen.getByLabelText('节点 2 (n1)'), { key: ' ' });
  fireEvent.click(screen.getByText('改指向'));
  fireEvent.click(screen.getByLabelText('节点 1 (n0)'));
  expect(dispatch).toHaveBeenLastCalledWith({ type: 'connect', id: 'n1', target: 'n0' });
  fireEvent.click(screen.getByText('改指向'));
  fireEvent.click(screen.getByText('指向 null'));
  expect(dispatch).toHaveBeenLastCalledWith({ type: 'connect', id: 'n0', target: null });
});
it('does not resurrect rewiring mode after reset and reimport', () => {
  const dispatch = vi.fn();
  const s = parseInput('[1,2]');
  const { rerender } = render(<linkedListPlugin.Renderer state={s} dispatch={dispatch} />);
  fireEvent.click(screen.getByLabelText('节点 1 (n0)'));
  fireEvent.click(screen.getByText('改指向'));
  rerender(<linkedListPlugin.Renderer state={createInitialState()} dispatch={dispatch} />);
  rerender(<linkedListPlugin.Renderer state={s} dispatch={dispatch} />);
  fireEvent.click(screen.getByLabelText('节点 2 (n1)'));
  expect(dispatch).not.toHaveBeenCalled();
});
