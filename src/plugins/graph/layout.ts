import type { GraphEdge } from './model';

// Group both directions together, preserving input order and the existing lanes.
// Two linear passes; no per-edge filter/findIndex over the full edge list.
export function groupEdgeLanes(edges: readonly GraphEdge[]) {
  const groups = new Map<string, number[]>();
  for (const edge of edges) {
    const key = `${Math.min(edge.from, edge.to)}:${Math.max(edge.from, edge.to)}`;
    const group = groups.get(key);
    if (group) group.push(edge.id);
    else groups.set(key, [edge.id]);
  }
  const lanes = new Map<number, number>();
  for (const ids of groups.values()) {
    ids.forEach((id, index) => lanes.set(id, index - (ids.length - 1) / 2));
  }
  return lanes;
}
