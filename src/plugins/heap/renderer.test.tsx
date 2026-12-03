// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { heapPlugin } from './index';
import { parseInput } from './model';
afterEach(cleanup);
it('synchronizes hover and keyboard focus between array and tree without creating snapshots', () => {
  const dispatch = vi.fn();
  render(
    <heapPlugin.Renderer state={{ ...parseInput('[1,2,3]'), active: [] }} dispatch={dispatch} />,
  );
  const tree = screen.getByLabelText('堆节点 1: 2'),
    cell = screen.getByLabelText('堆数组 1: 2');
  fireEvent.mouseEnter(tree);
  expect(cell.classList.contains('chosen')).toBe(true);
  fireEvent.mouseLeave(tree);
  expect(cell.classList.contains('chosen')).toBe(false);
  fireEvent.focus(cell);
  expect(tree.classList.contains('tree-selected')).toBe(true);
  fireEvent.blur(cell);
  expect(tree.classList.contains('tree-selected')).toBe(false);
  expect(dispatch).not.toHaveBeenCalled();
});
