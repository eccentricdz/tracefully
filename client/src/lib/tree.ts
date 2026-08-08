import type { RunNode, RunTreeNode, VisibleRow } from "../types";

/**
 * Siblings are ordered by comparing raw timestamp strings, not parsed Dates.
 * Every timestamp is the same fixed-width `YYYY-MM-DDTHH:MM:SS.ffffff`, so
 * lexicographic order is chronological order with all six fractional digits
 * intact. `Date` holds milliseconds only, so it discards the last three digits
 * and manufactures ties between siblings that started inside the same
 * millisecond — routine in a parallel fan-out. The id tiebreak keeps ordering
 * deterministic even if two runs ever share a timestamp — the same reason
 * production LangSmith embeds a uuid in every `dotted_order` segment.
 */
export function compareRuns(a: RunNode, b: RunNode): number {
  if (a.start_time !== b.start_time)
    return a.start_time < b.start_time ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return 0;
}

/** Derives hierarchy from `parent_run_id`. Runs arrive flat and unordered. */
export function buildTree(runs: RunNode[]): RunTreeNode[] {
  const nodes = new Map<string, RunTreeNode>();
  for (const run of runs) nodes.set(run.id, { run, children: [], depth: 0 });

  const roots: RunTreeNode[] = [];
  for (const node of nodes.values()) {
    const parentId = node.run.parent_run_id;
    const parent = parentId ? nodes.get(parentId) : undefined;
    // A run whose parent is absent is promoted to a root rather than dropped,
    // so a partial trace still renders everything it has.
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  const order = (siblings: RunTreeNode[], depth: number): void => {
    siblings.sort((a, b) => compareRuns(a.run, b.run));
    for (const node of siblings) {
      node.depth = depth;
      order(node.children, depth + 1);
    }
  };
  order(roots, 0);

  return roots;
}

/**
 * Flattens the tree to the rows actually rendered. Keeping depth, expansion and
 * filter provenance on the row means the row component needs no traversal logic
 * and ordering stays directly testable.
 */
export function flattenVisible(
  roots: RunTreeNode[],
  collapsedIds: ReadonlySet<string>,
  contextOnlyIds?: ReadonlySet<string>,
): VisibleRow[] {
  const rows: VisibleRow[] = [];

  const walk = (nodes: RunTreeNode[]): void => {
    for (const node of nodes) {
      const isCollapsed = collapsedIds.has(node.run.id);
      rows.push({
        run: node.run,
        depth: node.depth,
        hasChildren: node.children.length > 0,
        isCollapsed,
        isContextOnly: contextOnlyIds?.has(node.run.id) ?? false,
      });
      if (!isCollapsed) walk(node.children);
    }
  };
  walk(roots);

  return rows;
}

/** Every node with children — the targets of collapse-all. */
export function collapsibleIds(roots: RunTreeNode[]): string[] {
  const ids: string[] = [];
  const walk = (nodes: RunTreeNode[]): void => {
    for (const node of nodes) {
      if (node.children.length > 0) {
        ids.push(node.run.id);
        walk(node.children);
      }
    }
  };
  walk(roots);
  return ids;
}
