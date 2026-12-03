// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { graphPlugin } from './index';
import { parseInput } from './model';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('previews drag with live edges and commits once on release; cancellation commits nothing', () => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  const dispatch = vi.fn();
  const state = parseInput('[[0,1,4]]');
  render(<graphPlugin.Renderer state={state} dispatch={dispatch} />);
  const svg = screen.getByLabelText('图画布') as unknown as SVGSVGElement;
  Object.assign(svg, {
    createSVGPoint: () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return { x: this.x, y: this.y };
      },
    }),
    getScreenCTM: () => ({ inverse: () => ({}) }),
  });
  const node = screen.getByLabelText('图节点 0');
  Object.assign(node, { setPointerCapture: vi.fn() });
  const originalPath = svg.querySelector('.graph-line')!.getAttribute('d');
  fireEvent.pointerDown(node, { clientX: 320, clientY: 55, button: 0 });
  fireEvent.pointerMove(svg, { clientX: 200, clientY: 100 });
  expect(node.getAttribute('transform')).toBe('translate(200,100)');
  expect(svg.querySelector('.graph-line')!.getAttribute('d')).not.toBe(originalPath);
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.pointerUp(svg, { clientX: 210, clientY: 110 });
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'move', id: 0, x: 210, y: 110 });
  dispatch.mockClear();
  fireEvent.pointerDown(node, { clientX: 320, clientY: 55, button: 0 });
  fireEvent.pointerMove(svg, { clientX: 100, clientY: 100 });
  fireEvent.pointerCancel(svg);
  expect(dispatch).not.toHaveBeenCalled();
  expect(node.getAttribute('transform')).toBe('translate(320,55)');
});
