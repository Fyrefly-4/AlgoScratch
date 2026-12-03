// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { arrayPlugin } from './index';
import { createInitialState, parseInput, reduce } from './model';

afterEach(cleanup);

it.each(['undo', 'reset', 'import'])('clears stale jump mode after %s', (action) => {
  const original = parseInput('[2,7]');
  const withPointer = reduce(
    original,
    { type: 'pointer', name: 'l', index: 0, color: 'blue' },
    'nums',
  ).nextState;
  const dispatch = vi.fn();
  const { rerender } = render(<arrayPlugin.Renderer state={withPointer} dispatch={dispatch} />);
  fireEvent.click(screen.getByRole('button', { name: '点格跳转' }));

  const withoutPointer =
    action === 'reset'
      ? createInitialState()
      : action === 'import'
        ? parseInput('[3,9]')
        : original;
  rerender(<arrayPlugin.Renderer state={withoutPointer} dispatch={dispatch} />);
  const editable = action === 'reset' ? parseInput('[3,9]') : withoutPointer;
  rerender(<arrayPlugin.Renderer state={editable} dispatch={dispatch} />);
  fireEvent.click(screen.getByRole('button', { name: `元素 0：${editable.items[0].value}` }));
  expect(screen.getByLabelText('编辑元素值')).toBeTruthy();
  expect(dispatch).not.toHaveBeenCalled();

  // Restoring history must not silently reactivate the old interaction mode.
  rerender(<arrayPlugin.Renderer state={withPointer} dispatch={dispatch} />);
  expect(screen.getByRole('button', { name: '点格跳转' })).toBeTruthy();
});

it('still moves an existing pointer when jump mode is active', () => {
  const state = reduce(
    parseInput('[2,7]'),
    { type: 'pointer', name: 'l', index: 0, color: 'blue' },
    'nums',
  ).nextState;
  const dispatch = vi.fn();
  render(<arrayPlugin.Renderer state={state} dispatch={dispatch} />);
  fireEvent.click(screen.getByRole('button', { name: '点格跳转' }));
  fireEvent.click(screen.getByRole('button', { name: '元素 1：7' }));
  expect(dispatch).toHaveBeenCalledWith({ type: 'move', name: 'l', index: 1 });
});
