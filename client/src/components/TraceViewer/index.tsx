import { useMemo, useState } from "react";
import { useRunContent } from "../../hooks/useRunContent";
import { useTraceTree } from "../../hooks/useTraceTree";
import { useUrlState } from "../../hooks/useUrlState";
import {
  EMPTY_FILTERS,
  filterWithAncestors,
  isFilterActive,
} from "../../lib/filter";
import { buildTree, collapsibleIds, flattenVisible } from "../../lib/tree";
import { timeEnvelope } from "../../lib/metrics";
import type { FilterState, RunNode } from "../../types";
import { FilterBar } from "../FilterBar";
import { RunDetailsPanel } from "../RunDetailsPanel";
import { TraceSummary } from "../TraceSummary";
import { TraceTree } from "../TraceTree";

const NO_RUNS: RunNode[] = [];

export function TraceViewer() {
  const { state, reload } = useTraceTree();
  const { selectedId, setSelectedId } = useUrlState();
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const runs = state.status === "success" ? state.data : NO_RUNS;
  const roots = useMemo(() => buildTree(runs), [runs]);
  const envelope = useMemo(() => timeEnvelope(runs), [runs]);
  const filtered = useMemo(
    () => filterWithAncestors(roots, filters),
    [roots, filters],
  );
  const active = isFilterActive(filters);
  const rows = useMemo(
    () =>
      flattenVisible(
        filtered.roots,
        active ? new Set<string>() : collapsedIds,
        filtered.contextOnlyIds,
      ),
    [filtered, active, collapsedIds],
  );

  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedId) ?? null,
    [runs, selectedId],
  );
  const content = useRunContent(selectedRun ? selectedRun.id : null);
  const clearFilters = () => setFilters(EMPTY_FILTERS);

  const toggle = (id: string) =>
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (state.status === "loading") {
    return <SkeletonRows />;
  }

  if (state.status === "error" || state.status === "empty") {
    return (
      <div className="border border-rule p-6 text-sm">
        <p className="mb-3">
          Could not load the trace
          {state.status === "error" ? `: ${state.message}` : "."}
        </p>
        <button
          type="button"
          className="underline"
          onClick={() => void reload()}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TraceSummary runs={runs} />
      <div className="flex min-h-0 flex-1">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pt-4">
          <FilterBar
            runs={runs}
            filters={filters}
            onChange={setFilters}
            onClear={clearFilters}
            matchCount={filtered.matchedIds.size}
            isActive={active}
            onExpandAll={() => setCollapsedIds(new Set())}
            onCollapseAll={() =>
              setCollapsedIds(new Set(collapsibleIds(roots)))
            }
          />

          {rows.length === 0 ? (
            <div className="mr-4 border border-rule p-6 font-sans text-sm">
              <p className="mb-3 text-ink-muted">
                No runs match these filters.
              </p>
              <button
                type="button"
                className="underline"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <TraceTree
              rows={rows}
              envelope={envelope}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onToggle={toggle}
            />
          )}
        </section>

        <aside className="flex w-[26rem] shrink-0 flex-col overflow-hidden border-l border-rule bg-tint-weak px-6 pt-4 pb-6">
          <p className="tv-section-label shrink-0">details</p>
          <div className="min-h-0 flex-1 overflow-hidden">
            <RunDetailsPanel
              run={selectedRun}
              content={content.state}
              onRetry={content.retry}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="space-y-1 pt-5" aria-busy="true" aria-label="Loading trace">
      {Array.from({ length: 12 }, (_, row) => (
        <div
          key={row}
          className="h-[var(--row-height)] animate-pulse border-b border-rule bg-tint"
          style={{ width: `${92 - row * 3}%` }}
        />
      ))}
    </div>
  );
}
