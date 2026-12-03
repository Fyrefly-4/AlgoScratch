// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { graphPlugin } from './index';
import { MAX_GRAPH_EDGES, parseInput } from './model';

it('disables adding an edge at capacity', () => {
  const state = parseInput(JSON.stringify(Array.from({ length: MAX_GRAPH_EDGES }, () => [0, 1])));
  render(<graphPlugin.Renderer state={state} dispatch={vi.fn()} />);
  expect((screen.getByRole('button', { name: '新增边' }) as HTMLButtonElement).disabled).toBe(true);
});

it.each([false, true])(
  'separates parallel self-loop paths, weights and selection (directed=%s)',
  (directed) => {
    const state = parseInput('[[0,0,3],[0,0,7],[0,0,9]]');
    state.directed = directed;
    state.nodes[0].x = 30;
    state.nodes[0].y = 40;
    state.edges[0].color = 'red';
    state.edges[1].color = 'green';
    const dispatch = vi.fn();
    render(<graphPlugin.Renderer state={state} dispatch={dispatch} />);
    const groups = state.edges.map((e) => screen.getByLabelText(`边 ${e.id}: 0 到 0`));
    expect(new Set(groups.map((g) => g.querySelector('.graph-line')!.getAttribute('d'))).size).toBe(
      3,
    );
    expect(new Set(groups.map((g) => g.querySelector('text')!.getAttribute('y'))).size).toBe(3);
    const [left, top, width, height] = screen
      .getByLabelText('图画布')
      .getAttribute('viewBox')!
      .split(' ')
      .map(Number);
    for (const [i, group] of groups.entries()) {
      const label = group.querySelector('text')!;
      expect(Number(label.getAttribute('x'))).toBeGreaterThan(left);
      expect(Number(label.getAttribute('x'))).toBeLessThan(left + width);
      expect(Number(label.getAttribute('y'))).toBeGreaterThan(top);
      expect(Number(label.getAttribute('y'))).toBeLessThan(top + height);
      expect(group.querySelector('.graph-line')!.hasAttribute('marker-end')).toBe(directed);
      fireEvent.click(group.querySelector('path')!);
      expect((screen.getByLabelText('边新权值') as HTMLInputElement).value).toBe(
        String(state.edges[i].weight),
      );
      expect(group.classList.contains('graph-edge-selected')).toBe(true);
    }
    expect(groups[0].classList.contains('color-red')).toBe(true);
    expect(groups[1].classList.contains('color-green')).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();
  },
);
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
