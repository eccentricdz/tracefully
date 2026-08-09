import { effectiveStatus } from "./metrics";
import type { FilterState, RunNode, RunTreeNode } from "../types";

export const EMPTY_FILTERS: FilterState = {
  query: "",
  runTypes: [],
  statuses: [],
};

/** Constraints compose conjunctively; an empty list means no constraint. */
export function matchRun(run: RunNode, filters: FilterState): boolean {
  const query = filters.query.trim().toLowerCase();
  if (query && !run.name.toLowerCase().includes(query)) return false;
  if (filters.runTypes.length && !filters.runTypes.includes(run.run_type))
    return false;
  if (
    filters.statuses.length &&
    !filters.statuses.includes(effectiveStatus(run))
  )
    return false;
  return true;
}

export function isFilterActive(filters: FilterState): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.runTypes.length > 0 ||
    filters.statuses.length > 0
  );
}

export interface FilterResult {
  roots: RunTreeNode[];
  matchedIds: Set<string>;
  /** Kept only to give a match its lineage; de-emphasized in the UI. */
  contextOnlyIds: Set<string>;
}

/** Keep matches plus ancestor lineage; rebuild nodes so the source tree stays intact. */
export function filterWithAncestors(
  roots: RunTreeNode[],
  filters: FilterState,
): FilterResult {
  const matchedIds = new Set<string>();
  const contextOnlyIds = new Set<string>();

  if (!isFilterActive(filters)) return { roots, matchedIds, contextOnlyIds };

  const prune = (nodes: RunTreeNode[]): RunTreeNode[] => {
    const kept: RunTreeNode[] = [];

    for (const node of nodes) {
      const children = prune(node.children);
      const selfMatches = matchRun(node.run, filters);
      if (!selfMatches && children.length === 0) continue;

      if (selfMatches) matchedIds.add(node.run.id);
      else contextOnlyIds.add(node.run.id);

      kept.push({ ...node, children });
    }

    return kept;
  };

  return { roots: prune(roots), matchedIds, contextOnlyIds };
}
