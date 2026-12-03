// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { matrixPlugin } from './index';
import { createInitialState, parseInput, reduce } from './model';
afterEach(cleanup);
it('keeps the selected target while toggling multiple source arrows and clearing them', () => {
  function Harness() {
    const [state, setState] = useState(parseInput('[[1,2],[3,4]]'));
    return (
      <matrixPlugin.Renderer
        state={state}
        dispatch={(op) => setState((s) => reduce(s, op, 'dp').nextState)}
      />
    );
  }
  render(<Harness />);
  fireEvent.click(screen.getByLabelText('单元格 (1,1)'));
  fireEvent.click(screen.getByText('点选来源格'));
  fireEvent.click(screen.getByLabelText('单元格 (0,1)'));
  fireEvent.click(screen.getByLabelText('单元格 (1,0)'));
  expect(screen.getByLabelText('状态转移箭头').querySelectorAll('line')).toHaveLength(2);
  fireEvent.click(screen.getByLabelText('单元格 (0,1)'));
  expect(screen.getByLabelText('状态转移箭头').querySelectorAll('line')).toHaveLength(1);
  fireEvent.click(screen.getByText('清除来源箭头'));
  expect(screen.getByLabelText('状态转移箭头').querySelectorAll('line')).toHaveLength(0);
});
it('clears source selection after a reset, avoiding accidental dependency edits on reimport', () => {
  const dispatch = vi.fn(),
    s = parseInput('[[1,2]]');
  const { rerender } = render(<matrixPlugin.Renderer state={s} dispatch={dispatch} />);
  fireEvent.click(screen.getByLabelText('单元格 (0,0)'));
  fireEvent.click(screen.getByText('点选来源格'));
  rerender(<matrixPlugin.Renderer state={createInitialState()} dispatch={dispatch} />);
  rerender(<matrixPlugin.Renderer state={s} dispatch={dispatch} />);
  fireEvent.click(screen.getByLabelText('单元格 (0,1)'));
  expect(dispatch).not.toHaveBeenCalled();
  expect(screen.getByText('点选来源格')).toBeTruthy();
});
